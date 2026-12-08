import { test } from 'node:test';
import assert from 'node:assert/strict';
import { topicUnits,topicExamSources,topicVocabularyTags } from './topic-vocabulary-content';
import { gradeTopic, topicLesson, topicSourceCounts } from './topic-vocabulary';

test('topic curriculum is level-specific, versioned and fully authored',()=>{
 assert.equal(topicUnits.length,50);
 assert.equal(new Set(topicUnits.map(u=>u.id)).size,50);
 for(const level of ['A1','A2','B1','B2','C1','C2'])assert.equal(topicUnits.filter(u=>u.level===level).length,level==='A2'?11:level==='B1'?14:level==='B2'?16:3);
 for(const u of topicUnits){
  assert.equal(u.items.length,4);
  assert.equal(new Set(u.items.map(i=>i.id)).size,4);
  assert.ok(u.prompt&&u.reference);
  for(const i of u.items){assert.ok(i.example&&i.translation&&i.meaning&&i.explanation);assert.equal(i.options.length,3);assert.equal(new Set(i.options).size,3);assert.ok(i.options[i.correct]);assert.ok(i.question.includes('____'))}
 }
});
test('topic questions hide answer indices and references until actual submission',()=>{
 const u=topicUnits[0],publicUnit=topicLesson('A2',u.id);
 assert.equal(publicUnit.reference,undefined);
 assert.ok(publicUnit.items.every(i=>!('correct' in i)&&!('explanation' in i)));
 assert.throws(()=>topicLesson('B1',u.id));
});
test('choice grading rejects malformed answers and measures only objective questions',()=>{
 const u=topicUnits[0],answers=u.items.map(i=>i.correct);
 assert.deepEqual(gradeTopic(u,answers),{correct:4,total:4});
 const wrong=answers.map(a=>(a+1)%3);
 assert.deepEqual(gradeTopic(u,wrong),{correct:0,total:4});
 for(const invalid of [[],[0,0,0,3],[0,0,0,.5]])assert.throws(()=>gradeTopic(u,invalid));
});

test('core reading episodes have real target occurrences, bilingual paragraphs and source overlap',()=>{
 const units=topicUnits.filter(u=>u.series&&u.items.every(i=>i.core)&&!u.id.includes(':adaptive:')).sort((a,b)=>a.series!.episode-b.series!.episode);
 assert.equal(units.length,26);
 for(const title of new Set(units.map(u=>u.series!.title))){
  const sequence=units.filter(u=>u.series!.title===title);
  const intermediateOnly=sequence.some(u=>u.id.includes(':core-learning-at-work:')||u.id.includes(':core-mountain-trail:')||u.id.includes(':core-family-workshop:'));
  const advancedOnly=sequence.some(u=>u.id.includes(':core-community-voices:'));
  assert.deepEqual(sequence.map(u=>u.level),advancedOnly?['B2','B2']:intermediateOnly?['B1','B2']:['A2','B1','B2']);
  assert.deepEqual(sequence.map(u=>u.series!.episode),intermediateOnly||advancedOnly?[1,2]:[1,2,3]);
 }
 for(const u of units){
  const reading=u.series!.reading;
  assert.ok(reading.length>=3&&reading.every(p=>p.en&&p.zh));
  const text=reading.map(p=>p.en).join(' ').toLowerCase();
  for(const item of u.items){
   assert.ok(text.includes(item.phrase.toLowerCase()),item.phrase+' must occur in the story');
   assert.ok(item.core?.headword&&item.core.pos&&item.core.contrast);
   const sources=new Set(item.core.sources);
   assert.ok([...sources].filter(s=>s.startsWith('ielts-')).length>=2);
   assert.ok([...sources].filter(s=>!s.startsWith('ielts-')).length>=2);
  }
  const publicUnit=topicLesson(u.level,u.id);
  assert.ok(publicUnit.series?.reading.length);
  assert.ok(publicUnit.items.every(i=>!('correct' in i)&&!('explanation' in i)));
 }
});

test('every vocabulary item receives truthful exam-source, overlap and extension tags',()=>{
 const sourceIds=new Set<string>(topicExamSources.map(s=>s.id));
 assert.equal(sourceIds.size,6);
 let sourced=0,extended=0;
 for(const unit of topicUnits){
  const counts=topicSourceCounts(unit);
  assert.equal(counts.ielts,unit.items.filter(i=>topicVocabularyTags(i).includes('雅思词表收录')).length);
  assert.equal(counts.graduate,unit.items.filter(i=>topicVocabularyTags(i).includes('考研词表收录')).length);
  assert.equal(counts.overlap,unit.items.filter(i=>topicVocabularyTags(i).includes('雅思×考研交集')).length);
  assert.equal(counts.extension,unit.items.filter(i=>topicVocabularyTags(i).includes('主题扩展')).length);
  for(const item of unit.items){
   const tags=topicVocabularyTags(item);
   assert.ok(tags.includes('搭配训练'));
   if(!item.core){extended++;assert.deepEqual(tags,['搭配训练','主题扩展','考试词表待核验']);continue}
   sourced++;
   const ids=[...new Set(item.core.sources)];
   assert.ok(ids.length>0,item.id);
   assert.ok(ids.every(id=>sourceIds.has(id)),item.id+' unknown source');
   const ielts=ids.some(id=>topicExamSources.some(s=>s.id===id&&s.exam==='ielts'));
   const graduate=ids.some(id=>topicExamSources.some(s=>s.id===id&&s.exam==='graduate'));
   assert.equal(tags.includes('雅思词表收录'),ielts,item.id);
   assert.equal(tags.includes('考研词表收录'),graduate,item.id);
   assert.equal(tags.includes('雅思×考研交集'),ielts&&graduate,item.id);
   assert.ok(tags.includes(ids.length+'/6份词表'),item.id);
  }
  const publicUnit=topicLesson(unit.level,unit.id);
  assert.ok(publicUnit.items.every(i=>Array.isArray(i.tags)&&i.tags.includes('搭配训练')));
 }
 assert.ok(sourced>0);assert.ok(extended>0);
});
