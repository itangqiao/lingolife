import test from 'node:test';
import assert from 'node:assert/strict';
import {occurrenceGroups,recallQuestion,matchedRule,transferRules,transferQuestion,publicDrill,type Evidence} from './error-drill';
const evidence:Evidence={id:'issue1',kind:'collocation',quote:'depend of',replacement:'depend on',reason:'固定搭配',start:3,end:12,status:'accepted',diagnostic:{attemptId:'a1',attempt:{response:'We depend of the weather.',title:'天气'}}};
test('recall uses exactly accepted source excerpt and hides key from question',()=>{
 const q=recallQuestion(evidence)!;assert.ok(q);assert.equal(q.prompt,'We ____ the weather.');assert.equal(q.options[q.answer],'depend on');assert.equal(q.example,'We depend on the weather.');
 assert.equal(recallQuestion({...evidence,status:'pending'}),null);assert.equal(recallQuestion({...evidence,start:1}),null);
 const p=publicDrill({...q,id:'id',issueId:evidence.id,mode:'recall',kind:evidence.kind});assert.ok(!('answer' in p));assert.ok(!('explanation' in p));
});
test('repeated corrections count distinct rewrite attempts rather than drill attempts',()=>{
 const rows=[evidence,{...evidence,id:'duplicate'}, {...evidence,id:'issue2',quote:'Depend of',diagnostic:{...evidence.diagnostic,attemptId:'a2'}},{...evidence,id:'ignored',status:'dismissed'}];
 const result=occurrenceGroups(rows);assert.equal(result.length,1);assert.equal(result[0].attemptCount,2);assert.equal(result[0].suggestionCount,3);
});
test('transfer content matches explicit pairs and valid unique option sets',()=>{
 assert.equal(matchedRule(evidence)?.id,'depend-on');assert.equal(matchedRule({...evidence,quote:'depends of something'}),undefined);assert.equal(matchedRule({...evidence,kind:'grammar'}),undefined);
 assert.equal(new Set(transferRules.map(r=>r.id)).size,transferRules.length);
 for(const rule of transferRules){const q=transferQuestion(rule);assert.ok(q.answer>=0&&q.answer<q.options.length);assert.equal(new Set(q.options).size,q.options.length);assert.equal(q.prompt.split('____').length,2);assert.ok(!q.example.includes('____'))}
});
