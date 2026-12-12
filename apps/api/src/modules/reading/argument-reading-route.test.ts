import {test} from 'node:test';
import assert from 'node:assert/strict';
import {topicUnits} from '../immersion/topic-vocabulary-content';
import {buildArgumentRoute,type ArgumentAttempt} from './argument-reading-route';
const [a,b]=topicUnits.filter(u=>u.level==='C1'&&u.argument);
function attempt(unit:typeof a,id:string,wrong:string[]=[],date='2026-12-01'):ArgumentAttempt{
 const questions=unit.argument!.questions;
 const answers=questions.map(q=>wrong.includes(q.focus)?(q.correct+1)%3:q.correct);
 return {id,unitId:unit.id,level:unit.level,analysisAnswers:answers,analysisCorrect:questions.filter((q,i)=>q.correct===answers[i]).length,analysisTotal:questions.length,createdAt:new Date(date)};
}
test('cold start recommends first same-level lesson and leaves skills unassessed',()=>{
 const route=buildArgumentRoute('C1',topicUnits,[])!;
 assert.equal(route.totalUnits,2);assert.equal(route.assessedUnits,0);
 assert.equal(route.recommended.unitId,a.id);assert.equal(route.recommended.reason,'new');
 assert.ok(route.skills.every(s=>s.assessed===0&&s.missed===0));
 assert.equal(buildArgumentRoute('A1',topicUnits,[])!.assessedUnits,0);
});
test('a missed shared focus recommends new context before repetition',()=>{
 const missed=attempt(a,'miss',['thesis']);
 const route=buildArgumentRoute('C1',topicUnits,[missed,missed])!;
 assert.equal(route.assessedUnits,1);assert.equal(route.recommended.unitId,b.id);
 assert.equal(route.recommended.reason,'transfer');assert.deepEqual(route.recommended.focuses,['thesis']);
 assert.equal(route.alternatives[0].attempts,1);assert.equal(route.alternatives[0].reason,'retry');
 assert.deepEqual(route.skills.find(s=>s.focus==='thesis'),{focus:'thesis',total:2,assessed:1,correct:0,missed:1});
 assert.equal(buildArgumentRoute('C2',topicUnits,[missed])!.assessedUnits,0);
});
test('latest valid argument evidence survives a legacy submission and invalid records',()=>{
 const missed=attempt(a,'miss',['thesis']);
 const good=attempt(a,'good',[],'2026-12-02');
 const legacy={...missed,id:'legacy',analysisAnswers:null,analysisCorrect:null,analysisTotal:null,createdAt:new Date('2026-12-03')};
 const bad={...missed,id:'bad',analysisCorrect:99,createdAt:new Date('2026-12-04')};
 const invalid={...missed,id:'bad-choice',analysisAnswers:[0,0,0,9],createdAt:new Date('2026-12-05')};
 const route=buildArgumentRoute('C1',topicUnits,[missed,good,legacy,bad,invalid,{...missed,id:'cross',level:'C2'}])!;
 assert.equal(route.recommended.reason,'new');
 assert.equal(route.alternatives[0].attempts,2);
 assert.equal(route.alternatives[0].latest?.correct,4);
 assert.equal(route.skills.find(s=>s.focus==='thesis')?.missed,0);
 const mixed=buildArgumentRoute('C1',topicUnits,[missed,attempt(b,'second')])!;
 assert.equal(mixed.recommended.unitId,a.id);assert.equal(mixed.recommended.reason,'retry');
 assert.equal(mixed.skills.find(s=>s.focus==='thesis')?.correct,1);
 const allGood=buildArgumentRoute('C1',topicUnits,[good,attempt(b,'b-good',[],'2026-12-03')])!;
 assert.equal(allGood.recommended.reason,'review');assert.equal(allGood.recommended.unitId,a.id);
});
