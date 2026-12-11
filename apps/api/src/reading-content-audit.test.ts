import assert from 'node:assert/strict';
import test from 'node:test';
import {readingPassages} from './reading-lab-content';
import {passageDigest,gradeReading} from './reading-lab';
import {readingContentInventory} from './reading-content-audit';

test('every fixed passage preserves the exact serialized identity and grading',()=>{
 const inventory=readingContentInventory(readingPassages);
 assert.ok(inventory.entries.length>0);
 assert.deepEqual(inventory.report.duplicatePassageIds,[]);
 assert.equal(inventory.report.passages,readingPassages.length);
 for(const [i,entry] of inventory.entries.entries()){
  const original=readingPassages[i],restored=JSON.parse(entry.serialized);
  assert.equal(entry.id,original.id);
  assert.equal(entry.digest,passageDigest(restored));
  assert.equal(entry.serialized,JSON.stringify(original));
  assert.deepEqual(entry.questionIds,original.questions.map(q=>q.id));
  const answers=original.questions.map(q=>q.correct);
  assert.deepEqual(gradeReading(restored,answers),gradeReading(original,answers));
 }
});
test('reports stale and missing historical identities without modifying source content',()=>{
 const p=readingPassages[0],digest=passageDigest(p);
 const {report}=readingContentInventory([p],[
  {passageId:p.id,passageDigest:digest,level:p.level,count:2},
  {passageId:p.id,passageDigest:'old',level:p.level,count:3},
  {passageId:'missing',passageDigest:digest,level:p.level,count:1},
  {passageId:p.id,passageDigest:digest,level:'invalid',count:1},
 ]);
 assert.equal(report.sessions,7);
 assert.equal(report.unresolvedSessions,5);
 assert.deepEqual(report.unresolved.map(s=>s.reason),['digest-mismatch','missing-passage','level-mismatch']);
});
test('reports equivalent bodies and question identity conflicts rather than silently deduplicating',()=>{
 const p=readingPassages[0],copy={...p,id:p.id+':copy'};
 const {report}=readingContentInventory([p,copy]);
 assert.equal(report.equivalentBodies.length,1);
 assert.equal(report.duplicateQuestionIds.length,p.questions.length);
 assert.deepEqual(report.duplicatePassageIds,[]);
 assert.equal(readingContentInventory([p,p]).report.duplicatePassageIds[0],p.id);
});
