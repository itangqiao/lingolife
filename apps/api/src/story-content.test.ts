import { test } from 'node:test';
import assert from 'node:assert/strict';
import { chapters, chapterOpening, chapterRecall, storyText, wordCount } from './story-content';
import { matchVocabulary } from './recurrence';
import { lexicalEvidence, textAudit } from './story-difficulty';
test('A2 opening two volumes have substantial chapters, images and real vocabulary occurrences',()=>{
 assert.equal(chapters.length,8);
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

test('older decisions are recalled in later chapters',()=>{
 assert.notEqual(chapterRecall(5,[{chapterIndex:3,choice:0}]),chapterRecall(5,[{chapterIndex:3,choice:1}]));
 assert.notEqual(chapterRecall(7,[{chapterIndex:5,choice:0}]),chapterRecall(7,[{chapterIndex:5,choice:1}]));
 assert.equal(chapterRecall(5,[]),'');
});
test('lexical evidence counts exact token occurrences without treating missing words as unknown',()=>{
 const result=lexicalEvidence('I save money. I spend money. I’m ready.',[{text:'money',mastery:'PASSIVE'},{text:'save',mastery:'NEW'},{text:'I\'m',mastery:'ACTIVE'},{text:'spend money',mastery:'ACTIVE'}]);
 assert.equal(result.total,8);assert.equal(result.recognized,3);assert.equal(result.newTokens,1);assert.equal(result.unassessed,4);
 assert.equal(result.recordedPercent,50);assert.equal(result.recognizedPercent,37.5);
 assert.deepEqual(result.topNew,[{text:'save',count:1}]);
 assert.equal(lexicalEvidence('',[]).total,0);
});
test('source-checked target words do not certify whole-text CEFR',()=>{
 const audit=textAudit(storyText(chapters[5]),chapters[5].targets,matchVocabulary);
 assert.equal(audit.reviewStatus,'editorial-draft');assert.equal(audit.lengthPass,true);assert.equal(audit.missing.length,0);assert.equal(audit.sourceCheckedTargets+audit.sourceUncheckedTargets,audit.targetCount);
});
