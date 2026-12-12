import {test} from 'node:test';
import assert from 'node:assert/strict';
import {grammarFor,spiralGrammar} from './spiral-grammar';
import {spiralCafeUnits} from './spiral-cafe-content';
import {grammarEvidence} from './spiral-grammar-evidence';
test('grammar lessons follow six stages and cite actual sentences',()=>{
 assert.deepEqual(spiralGrammar.map(x=>x.level),['A1','A2','B1','B2','C1','C2']);
 assert.equal(new Set(spiralGrammar.map(x=>x.unitId)).size,6);
 for(const u of spiralCafeUnits){
  const g=grammarFor(u.id)!;
  assert.ok(g);assert.equal(g.level,u.level);
  assert.ok(u.series!.reading.some(p=>p.en.includes(g.quote)),g.title);
  assert.equal(g.questions.length,2);
  for(const q of g.questions){assert.equal(new Set(q.options).size,3);assert.ok(q.options[q.correct]&&q.explanation)}
 }
 assert.equal(grammarFor('unknown'),undefined);
});
test('grammar evidence redacts answers, counts unique attempts and keeps latest results level-scoped',()=>{
 const lesson=spiralGrammar[0],q=lesson.questions[0];
 const bad={id:'a',unitId:lesson.unitId,level:lesson.level,question:0,selected:(q.correct+1)%3,correct:false,createdAt:new Date('2026-12-01')};
 const good={...bad,id:'b',selected:q.correct,correct:true,createdAt:new Date('2026-12-02')};
 assert.deepEqual(grammarEvidence(lesson,[]).summary,{total:2,assessed:0,missed:0,correct:0});
 const r=grammarEvidence(lesson,[bad,bad,{...bad,id:'wrong-level',level:'A2'},{...good,id:'invalid',selected:99},{...good,id:'wrong-score',correct:false}]);
 assert.deepEqual(r.summary,{total:2,assessed:1,missed:1,correct:0});
 assert.equal(r.questions[0].attempts,1);
 assert.equal(r.questions[1].latest,null);
 assert.ok(r.questions.every(x=>!('correct' in x)&&!('explanation' in x)));
 const next=grammarEvidence(lesson,[bad,good]);
 assert.deepEqual(next.summary,{total:2,assessed:1,missed:0,correct:1});
 assert.equal(next.questions[0].attempts,2);
});
