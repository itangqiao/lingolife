import { test } from 'node:test';
import assert from 'node:assert/strict';
import { chapters, chapterOpening, storyText, wordCount } from './story-content';
import { matchVocabulary } from './recurrence';
test('A2 opening volume has substantial chapters, images and real vocabulary occurrences',()=>{
 assert.equal(chapters.length,4);
 for(const chapter of chapters){
  assert.ok(wordCount(storyText(chapter))>=250&&wordCount(storyText(chapter))<=450,chapter.id);
  assert.ok(chapter.scenes.length>=2);
  assert.ok(chapter.targets.length>=5&&chapter.targets.length<=8);
  for(const target of chapter.targets)assert.ok(matchVocabulary(storyText(chapter),target.text),chapter.id+': '+target.text);
  assert.ok(chapter.options[chapter.correct]);
 }
});
test('review vocabulary occurs in an earlier chapter and choices carry into the next',()=>{
 const previous=new Set<string>();
 chapters.forEach((chapter,index)=>{
  for(const target of chapter.targets){if(target.kind==='review')assert.ok(previous.has(target.text),target.text);previous.add(target.text)}
  if(index>0){assert.ok(chapterOpening(index,0));assert.ok(chapterOpening(index,1));assert.notEqual(chapterOpening(index,0),chapterOpening(index,1))}
 });
});
