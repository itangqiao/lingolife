import { strict as assert } from 'node:assert';
import { test } from 'node:test';
import { AppController, Database } from '../../routes';

test('reading position rejects offsets beyond document text', async () => {
  const db={readingDocument:{findUnique:async()=>({text:'hello'}),update:async()=>{throw Error('must not update')}}} as unknown as Database;
  await assert.rejects(()=>new AppController(db).readingPosition('doc',{position:6}),/阅读位置超出正文/);
});
test('reading import rejects empty document without writing', async () => {
  const db={readingDocument:{create:async()=>{throw Error('must not create')}}} as unknown as Database;
  await assert.rejects(()=>new AppController(db).readingCreate({name:'doc',text:'  '}),/不能为空/);
});
test('reading position updates an existing document', async () => {
  let saved=-1;
  const db={readingDocument:{findUnique:async()=>({text:'hello'}),update:async({data}:{data:{position:number}})=>{saved=data.position;return {id:'doc',position:saved}}}} as unknown as Database;
  await new AppController(db).readingPosition('doc',{position:3});
  assert.equal(saved,3);
});
