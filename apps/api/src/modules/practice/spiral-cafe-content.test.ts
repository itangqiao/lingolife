import {test} from 'node:test';
import assert from 'node:assert/strict';
import {spiralCafeUnits} from './spiral-cafe-content';
import {topicLevels,topicUnits} from '../immersion/topic-vocabulary-content';
import {buildTopicPaths,topicLesson,gradeTopic} from '../immersion/topic-vocabulary';
import {readingContexts} from '../reading/materials/core-reading-signals';
import {resolveCapture} from '../reading/materials/core-reading-capture';
test('the connected cafe route uses six ordered levels with increasing text lengths and exact target occurrences',()=>{
 assert.deepEqual(spiralCafeUnits.map(u=>u.level),topicLevels);
 assert.deepEqual(spiralCafeUnits.map(u=>u.series!.episode),[1,2,3,4,5,6]);
 assert.equal(new Set(spiralCafeUnits.map(u=>u.series!.title)).size,1);
 const lengths=spiralCafeUnits.map(u=>u.series!.reading.map(p=>p.en).join(' ').split(/\s+/).length);
 assert.ok(lengths.every((n,i)=>i===0||n>lengths[i-1]));
 for(const u of spiralCafeUnits){
  assert.ok(topicUnits.some(x=>x.id===u.id));
  assert.equal(gradeTopic(u,u.items.map(i=>i.correct)).correct,4);
  assert.ok(topicLesson(u.level,u.id).items.every(i=>!i.core&&!('correct' in i)));
  for(const i of u.items){
   const contexts=readingContexts(u.id,i.id,u.level);assert.ok(contexts.length,i.phrase);
   assert.equal(resolveCapture(u.id,u.level,{surface:i.phrase,paragraph:Number(contexts[0].slice(1)),meaning:i.meaning}).level,u.level);
  }
 }
});
test('path progress counts valid exact-level submissions, with distinct stages and latest objective score',()=>{
 const u=spiralCafeUnits[0],v=spiralCafeUnits[1];
 const a={id:'a',unitId:u.id,level:u.level,answers:u.items.map(i=>i.correct),createdAt:new Date('2026-12-01')};
 const b={...a,id:'b',answers:u.items.map(i=>(i.correct+1)%3),createdAt:new Date('2026-12-02')};
 const p=buildTopicPaths([a,a,b,{...a,id:'cross-level',level:v.level},{...a,id:'bad-answer',answers:[0]}]).paths[0];
 assert.equal(p.completed,1);assert.equal(p.total,6);assert.equal(p.next,v.id);
 assert.equal(p.stages[0].attempts,2);assert.deepEqual(p.stages[0].latest,{correct:0,total:4});
 assert.equal(p.stages[1].latest,null);
 assert.equal(buildTopicPaths([]).paths[0].next,u.id);
});
