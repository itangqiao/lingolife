import test from 'node:test';
import assert from 'node:assert/strict';
import {formationLessons} from '../vocabulary/words/word-formation';
import {transferItems,eligibleTransfer,transferAnswer,firstTransferId} from './formation-transfer';
test('all transfer examples use distinct new derived words and reconstruct the complete sentence',()=>{
 assert.equal(transferItems.length,15);assert.equal(new Set(transferItems.map(x=>x.questionId)).size,15);
 const taught=new Set(formationLessons.map(l=>l.derived));
 for(const item of transferItems){
  assert.ok(!taught.has(item.expected));assert.equal(item.prompt.split('____').length,2);
  assert.equal(item.prompt.replace('____',item.expected),item.example);
  assert.ok(formationLessons.some(l=>l.id===item.lessonId&&l.kind===item.kind));
 }
});
test('only rules with recorded correct answers unlock unissued transfer items',()=>{
 const first=transferItems[0],second=transferItems[1];
 const passed=new Set([first.lessonId,second.lessonId]);
 assert.deepEqual(eligibleTransfer(transferItems,passed,new Set([first.questionId])).map(x=>x.questionId),[second.questionId]);
 assert.equal(firstTransferId(first.questionId),firstTransferId(first.questionId));
 assert.deepEqual(eligibleTransfer(transferItems,new Set(),new Set()),[]);
});
test('normalizes case, spacing, fullwidth input; keeps spelling differences',()=>{
 assert.equal(transferAnswer('  Ａrrangement  '),'arrangement');
 assert.notEqual(transferAnswer('arrangment'),'arrangement');
 assert.equal(transferAnswer('   '),'');
});
