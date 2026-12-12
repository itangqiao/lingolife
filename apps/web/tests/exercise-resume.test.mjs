import test from 'node:test';
import assert from 'node:assert/strict';
import { discoverExercises } from '../src/features/training/model/exercise-resume.ts';
import { practiceKey, usePracticeDraft } from '../src/features/studio/interactive/composables/usePracticeDraft.ts';

function fixture() {
  const data = new Map();
  const store = {
    get length(){return data.size}, key: i => [...data.keys()][i] ?? null,
    getItem: key => data.get(key) ?? null, setItem: (k,v) => data.set(k,v),
    removeItem: k => data.delete(k),
  };
  const exercise = { id:'bus', version:2, level:'A2', kind:'exercise', title:'The bus',
    questions:[{options:['a','b']},{options:['c','d']}] };
  const draft = usePracticeDraft(() => store);
  draft.restore(exercise);
  const find = (read = async () => exercise) => discoverExercises(store, async () => [exercise], read);
  return { exercise, draft, store, data, find };
}
test('no exercise drafts: never request catalog or read unrelated records', async () => {
  const {store,data} = fixture();
  data.set('lingolife.practice.v1:reading:some:1','invalid');
  assert.deepEqual(await discoverExercises({...store,getItem:assert.fail},assert.fail,assert.fail), {items:[], warnings:[]});
});
test('untimed draft and locked attempt keep identity, answers and original storage', async () => {
  const {store,data,draft,exercise,find} = fixture();
  draft.choose(1,1);
  assert.deepEqual((await find()).items,[{id:'bus', version:2, level:'A2', title:'The bus', answered:1,total:2,locked:false}]);
  draft.choose(0,0);
  const request = draft.prepare();
  const before = [...data];
  assert.equal((await find()).items[0].locked,true);
  assert.deepEqual([...data],before);
  const restored = usePracticeDraft(() => store);
  restored.restore(exercise);
  assert.deepEqual(restored.pending.value,request);
});
test('unreadable, obsolete and invalid exercises are not presented as resumable',async () => {
  const {exercise,data,find,draft} = fixture();
  draft.choose(0,1);
  for(const read of [async()=>({...exercise,version:3}),async()=>{throw Error('offline')}]) {
    const result = await find(read);
    assert.equal(result.items.length,0);
    assert.ok(result.warnings.length);
  }
  data.set(practiceKey(exercise),'broken');
  data.set(practiceKey({...exercise,version:1}),'obsolete');
  const result = await find();
  assert.equal(result.items.length,0);
  assert.equal(result.warnings.length,2);
  assert.equal(data.size,2);
  await assert.rejects(discoverExercises({get length(){throw Error('disabled')}},assert.fail,assert.fail),/disabled/);
});
