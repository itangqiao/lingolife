import {test} from 'node:test';
import assert from 'node:assert/strict';
import {polysemyRelations} from './core-polysemy-relations';
import {relationNodes,relationQuestions} from './core-relations';
import {coreReadingUnits} from '../reading/materials/core-reading-content';
import {transferEvidence,planTransfer} from './core-transfer';
test('new contrast exercises preserve exact anchor identity and independent evidence',()=>{
 assert.equal(polysemyRelations.length,36);
 assert.equal(new Set(polysemyRelations.map(r=>r.itemId)).size,18);
 for(const r of polysemyRelations){
  const unit=coreReadingUnits.find(u=>u.items.some(i=>i.id===r.itemId))!;
  const anchor=unit.items.find(i=>i.id===r.itemId)!;
  const node=relationNodes.find(n=>n.id===r.id)!;
  const q=relationQuestions.find(q=>q.id==='relation:'+r.id+':v1')!;
  assert.equal(node.anchor,anchor.phrase);
  assert.equal(node.unitId,unit.id);
  assert.equal(q.level,unit.level);
  assert.deepEqual(node.anchorSources,anchor.core!.sources);
  assert.ok(r.example&&r.translation&&r.note&&r.question.sentence.includes('____'));
  assert.equal(new Set(q.options).size,3);assert.ok(q.options[q.correct]);
 }
 const q=relationQuestions.find(q=>q.id==='relation:capacity-production:v1')!;
 const attempt={id:'example',questionId:q.id,level:q.level,selected:q.correct,correct:true,createdAt:new Date('2026-12-01')};
 const evidence=transferEvidence([attempt],'relations');
 assert.equal(evidence.find(e=>e.questionId===q.id)?.latestCorrect,true);
 assert.equal(evidence.find(e=>e.questionId==='relation:capacity-storage:v1')?.latestCorrect,null);
 assert.ok(transferEvidence([attempt]).every(e=>e.attempts===0));
 const miss={...attempt,id:'miss',selected:(q.correct+1)%3,correct:false};
 assert.equal(planTransfer('B2',[miss],'relations').questions[0].id,q.id);
 assert.equal(planTransfer('A2',[miss],'relations').summary.attempts,0);
});
