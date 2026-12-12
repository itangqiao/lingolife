import test from 'node:test';
import assert from 'node:assert/strict';
import {ref} from 'vue';
import {useWorldEventReceipt} from '../src/features/studio/interactive/composables/useWorldEventReceipt.ts';

for(const failed of ['detail','index']){
 test('retain committed version and retry only reads when '+failed+' fails',async()=>{
  const notice=ref(''),error=ref(''),reads=[];
  let online=false;
  const read=async (part,id)=>{
   reads.push([part,id]);
   if(part===failed&&!online)throw Error('offline');
  };
  const {receipt,committed,syncReceipt}=useWorldEventReceipt(id=>read('detail',id),()=>read('index'),notice,error);
  await committed('event-7','草稿 V4 已保存');
  assert.deepEqual(receipt.value,{id:'event-7',message:'草稿 V4 已保存'});
  assert.match(error.value,/无需重复提交/);
  notice.value='';
  await syncReceipt();
  assert.equal(notice.value,'草稿 V4 已保存');
  assert.ok(receipt.value);
  online=true;
  await syncReceipt();
  assert.equal(receipt.value,null);
  assert.equal(error.value,'');
  assert.equal(notice.value,'草稿 V4 已保存');
  assert.deepEqual(reads.slice(-2),[['detail','event-7'],['index',undefined]]);
  const count=reads.length;
  await syncReceipt();
  assert.equal(reads.length,count);
 });
}
