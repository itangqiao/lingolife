import {test} from 'node:test';
import assert from 'node:assert/strict';
import {gradedReadingLabs} from './graded-reading-questions';
import {topicUnits} from '../../immersion/topic-vocabulary-content';
import {gradeTopicArgument,topicLesson} from '../../immersion/topic-vocabulary';
import {buildArgumentRoute} from '../argument-reading-route';
test('eight graded reading labs use exact versioned passages and level-appropriate skills',()=>{
 assert.equal(Object.keys(gradedReadingLabs).length,8);
 const ids=new Set<string>();
 for(const level of ['A1','A2','B1','B2'] as const){
  const units=topicUnits.filter(u=>u.level===level&&gradedReadingLabs[u.id]);
  assert.equal(units.length,2);
  const expected=level==='A1'?['detail','detail','main-idea','sequence']:level==='A2'?['detail','main-idea','purpose','sequence']:level==='B1'?['cause','inference','main-idea','purpose']:['evidence','implication','inference','thesis'];
  for(const u of units){
   const lab=u.argument!;
   assert.equal(lab.questions.length,4);
   assert.deepEqual(lab.questions.map(q=>q.focus).sort(),expected);
   const passage=u.series!.reading.map(p=>p.en).join(' ');
   for(const q of lab.questions){
    assert.ok(passage.includes(q.quote),q.id);
    assert.ok(!ids.has(q.id));ids.add(q.id);
    assert.ok(q.id.startsWith(u.id+':reading:'));
    assert.equal(new Set(q.options).size,3);
    assert.ok(q.explanation&&q.prompt);
   }
   assert.deepEqual(gradeTopicArgument(u,lab.questions.map(q=>q.correct)),{correct:4,total:4});
   assert.ok(topicLesson(level,u.id).argument!.questions.every(q=>!('correct' in q)&&!('explanation' in q)));
   assert.ok(topicLesson(level,u.id).items.every(i=>level==='A1'?i.tags.includes('主题扩展'):!!i.core&&i.core.sources.length>0));
  }
  const first=units[0],second=units[1],qs=first.argument!.questions;
  const answers=qs.map((q,i)=>i===0?(q.correct+1)%3:q.correct);
  const route=buildArgumentRoute(level,topicUnits,[{id:'attempt-'+level,unitId:first.id,level,analysisAnswers:answers,analysisCorrect:3,analysisTotal:4,createdAt:new Date('2026-12-01')}])!;
  assert.equal(route.recommended.unitId,second.id);
  assert.equal(route.recommended.reason,'transfer');
  assert.deepEqual(route.recommended.focuses,[qs[0].focus]);
 }
 assert.equal(ids.size,32);
});
