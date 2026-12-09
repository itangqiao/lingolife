import test from 'node:test';
import assert from 'node:assert/strict';
import {knowledgeTopics,retentionPlan,knowledgeEvidence,publicRetention} from './error-knowledge';
import {transferRules,type Evidence} from './error-drill';
test('all original rules have two unique independent question variants',()=>{
 assert.deepEqual(knowledgeTopics.map(t=>t.id),transferRules.map(t=>t.id));
 for(const t of knowledgeTopics){assert.equal(t.questions.length,2);const old=transferRules.find(r=>r.id===t.id)!;
  assert.equal(new Set([old.prompt,...t.questions.map(q=>q.prompt)]).size,3);
  for(const q of t.questions){assert.equal(q.prompt.split('____').length,2);assert.ok(q.answer>=0&&q.answer<q.options.length);assert.equal(new Set(q.options).size,q.options.length);assert.ok(!q.example.includes('____'));assert.ok(!('answer' in publicRetention({...q,id:'x',topicId:t.id})))}
 }
});
test('retention is locked until first answered, then waits 24h, then one or seven days',()=>{
 const first={questionId:'x',correct:true,answeredAt:new Date('2026-12-09T00:00:00Z')};
 const now=new Date('2026-12-10T00:00:00Z');
 assert.equal(retentionPlan(undefined,[],now).status,'locked');
 assert.equal(retentionPlan(first,[],new Date(now.getTime()-1)).status,'scheduled');
 assert.equal(retentionPlan(first,[],now).status,'due');
 assert.equal(retentionPlan(first,[{stage:1,correct:null,answeredAt:null}],now).status,'pending');
 assert.equal(retentionPlan(first,[{stage:1,correct:true,answeredAt:now}],now).dueAt?.toISOString(),'2026-12-17T00:00:00.000Z');
 assert.equal(retentionPlan(first,[{stage:1,correct:false,answeredAt:now}],now).dueAt?.toISOString(),'2026-12-11T00:00:00.000Z');
 assert.equal(retentionPlan(first,[{stage:1,correct:true,answeredAt:now},{stage:2,correct:true,answeredAt:new Date('2026-12-17')}],new Date('2026-12-17')).status,'finished');
});
test('aggregate explicit aliases by knowledge point and dedupe original rewrite records',()=>{
 const issue:Evidence={id:'a',kind:'grammar',quote:'she go',replacement:'she goes',reason:'一致',start:0,end:6,status:'accepted',diagnostic:{attemptId:'first',attempt:{title:'t',response:'she go'}}};
 const rows=[issue,{...issue,id:'b',quote:'he go',replacement:'he goes'},{...issue,id:'c',quote:'random',replacement:'word'}, {...issue,status:'pending'}];
 const result=knowledgeEvidence(rows);assert.equal(result.groups.get('third-person-go')?.issues.length,2);assert.equal(result.groups.get('third-person-go')?.attempts.size,1);assert.equal(result.unmatched,1);
});
