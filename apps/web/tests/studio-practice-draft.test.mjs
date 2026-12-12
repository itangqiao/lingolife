import test from 'node:test';
import assert from 'node:assert/strict';
import {usePracticeDraft,practiceKey,decodePractice} from '../src/features/studio/interactive/composables/usePracticeDraft.ts';

const questions=[{options:['a','b']},{options:['x','y','z']}];
const exercise={id:'lesson-1',kind:'exercise',version:3,questions};
const reading={id:'lesson-1',kind:'reading',candidate:{title:'First',questions},questions};
function fixture(){
 const data=new Map();
 const store={getItem:key=>data.get(key)??null,setItem:(key,value)=>data.set(key,value),removeItem:key=>data.delete(key)};
 return {data,open(m=exercise){const d=usePracticeDraft(()=>store);d.restore(m);return d}};
}
test('partial answers restore by index, without submitting; IDs, versions and material types are isolated',()=>{
 const {open}=fixture();const d=open();d.choose(1,2);assert.equal(d.prepare(),null);
 assert.deepEqual(open().answers.value,{1:2});
 for(const m of [{...exercise,id:'other'},{...exercise,version:4},reading])assert.deepEqual(open(m).answers.value,{});
 const next=open();next.choose(0,0);assert.deepEqual(next.prepare().answers,[0,2]);
 const retry=open();assert.deepEqual(retry.pending.value,next.pending.value);retry.choose(0,1);
 assert.deepEqual(retry.prepare(),next.pending.value);assert.equal(retry.discard(),false);
 retry.finish();assert.deepEqual(open().answers.value,{});
});
test('reading freezes first-answer timing across page reload and retries, changed snapshot does not inherit answers',()=>{
 const {open}=fixture();const first=open(reading);first.choose(0,1,()=>({activeSeconds:32,lookupClicks:2}));
 const second=open(reading);second.choose(1,0,()=>assert.fail('must not recalculate timing'));
 const payload=second.prepare();
 assert.deepEqual(payload,{id:payload.id,answers:[1,0],activeSeconds:32,lookupClicks:2});
 assert.deepEqual(open(reading).prepare(),payload);
 assert.deepEqual(open({...reading,candidate:{...reading.candidate,title:'Revised'}}).answers.value,{});
});
test('restoring partial and retry drafts exposes a detached timer snapshot without starting a new attempt',()=>{
 for(const stats of [{activeSeconds:150,lookupClicks:3},{activeSeconds:null,lookupClicks:null}]){
  const {open}=fixture(),first=open(reading);
  assert.equal(first.restore(reading),undefined);
  first.choose(0,1,()=>stats);
  const partial=open(reading),display=partial.restore(reading);
  assert.deepEqual(display,stats);
  display.activeSeconds=5;
  partial.choose(1,0,()=>assert.fail('do not read live clock'));
  const attempt=partial.prepare(),retry=open(reading);
  assert.deepEqual(attempt,{id:attempt.id,answers:[1,0],...stats});
  assert.deepEqual(retry.restore(reading),stats);
  assert.deepEqual(retry.prepare(),attempt);
  assert.equal(retry.restore(exercise),undefined);
 }
});
test('corrupt or incomplete retry snapshots cannot be submitted',()=>{
 const {data,open}=fixture();open().choose(0,0);
 const draft=JSON.parse(data.get(practiceKey(exercise)));
 for(const patch of [{id:'bad'},{key:'other'},{answers:{0:2}},{answers:{2:1}},{locked:true}]){
  assert.throws(()=>decodePractice(JSON.stringify({...draft,...patch}),exercise));
 }
 data.set(practiceKey(exercise),'{');assert.equal(open().prepare(),null);
});
test('stale tabs cannot overwrite, clear or submit another tab’s newer draft',()=>{
 const {open}=fixture();const a=open(),b=open();
 a.choose(0,0);a.choose(1,1);b.choose(0,1);assert.equal(b.prepare(),null);assert.equal(b.discard(),false);
 assert.deepEqual(open().answers.value,{0:0,1:1});
 const stale=open();a.prepare();stale.finish();assert.ok(open().pending.value);
});
test('discard only clears current partial draft and unavailable storage keeps memory answers',()=>{
 const {open}=fixture();const d=open();d.choose(0,1);assert.ok(d.discard());assert.deepEqual(open().answers.value,{});
 const offline=usePracticeDraft(()=>{throw Error('disabled')});offline.restore(exercise);offline.choose(1,0);
 assert.equal(offline.saved.value,false);assert.deepEqual(offline.answers.value,{1:0});
});

test('declining a storage-unavailable submission does not lock the learner out of edits',t=>{
 const before=globalThis.window;globalThis.window={confirm:()=>false};
 t.after(()=>{if(before===undefined)delete globalThis.window;else globalThis.window=before});
 const d=usePracticeDraft(()=>{throw Error('storage disabled')});d.restore(exercise);
 d.choose(0,1);d.choose(1,0);assert.equal(d.prepare(),null);assert.equal(d.pending.value,null);
 d.choose(0,0);assert.equal(d.answers.value[0],0);
});
