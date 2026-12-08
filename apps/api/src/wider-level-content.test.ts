import {test} from 'node:test';
import assert from 'node:assert/strict';
import {widerLevelUnits} from './wider-level-content';
import {isTopicLevel,topicLevels} from './topic-vocabulary-content';
import {topicLesson,gradeTopic} from './topic-vocabulary';
import {isPublishedLevel} from './story-seasons';
import {readingContexts} from './core-reading-signals';
import {resolveCapture} from './core-reading-capture';
import {planReadingRecurrence} from './reading-capture-recurrence';
test('topic levels extend independently of the published main story seasons',()=>{
 assert.deepEqual(topicLevels,['A1','A2','B1','B2','C1','C2']);
 assert.equal(isTopicLevel('C3'),false);
 for(const level of ['A1','C1','C2'] as const){
  assert.ok(isTopicLevel(level));assert.equal(isPublishedLevel(level),false);
  const units=widerLevelUnits.filter(u=>u.level===level);
  assert.equal(units.length,2);assert.deepEqual(units.map(u=>u.series!.episode),[1,2]);
  for(const u of units){
   const words=u.series!.reading.map(p=>p.en).join(' ').split(/\s+/).length;
   assert.ok(level==='A1'?words>=40&&words<=100:words>=180);
   assert.equal(gradeTopic(u,u.items.map(i=>i.correct)).correct,4);
   const publicUnit=topicLesson(level,u.id);
   assert.ok(publicUnit.items.every(i=>!i.core&&!('correct' in i)));
   assert.throws(()=>topicLesson('A2',u.id));
   for(const item of u.items){
    const contexts=readingContexts(u.id,item.id,level);
    assert.ok(contexts.length>0,item.phrase);
    assert.deepEqual(readingContexts(u.id,item.id,'A2'),[]);
    const p=Number(contexts[0].slice(1));
    assert.equal(resolveCapture(u.id,level,{surface:item.phrase,paragraph:p,meaning:item.meaning}).level,level);
   }
  }
 }
});
test('new levels keep independent capture recurrence and real paragraph references',()=>{
 const u=widerLevelUnits[0],i=u.items[0],c=resolveCapture(u.id,'A1',{surface:i.phrase,paragraph:1,meaning:i.meaning});
 const capture={id:c.id,wordId:'test',unitId:c.unitId,level:c.level,paragraph:c.paragraph,surface:c.surface,meaning:c.meaning,context:c.context,createdAt:new Date('2026-12-09'),word:{text:i.phrase,meaning:i.meaning,mastery:'NEW',reviewSchedule:null}};
 assert.equal(planReadingRecurrence('A1',[capture]).summary.total,1);
 assert.equal(planReadingRecurrence('C1',[capture]).summary.total,0);
});
