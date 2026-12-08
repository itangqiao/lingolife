import { test } from 'node:test';
import assert from 'node:assert/strict';
import { chapters, chapterOpening, chapterRecall, storyText, wordCount } from './story-content';
import { matchVocabulary } from './recurrence';
import { lexicalEvidence, textAudit } from './story-difficulty';
test('A2 three volumes have substantial chapters, images and real vocabulary occurrences',()=>{
 assert.equal(chapters.length,12);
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

import { publishedLevels, storySeasons, levelRules, findStoryChapter, seasonOpening, seasonRecall, chapterVolume, isPublishedLevel } from './story-seasons';
import { targetSenseEvidence } from './story-difficulty';
test('each published level has an independent continuous arc and follows its own editorial limits',()=>{
 const ids=new Set<string>();
 const rank={A1:0,A2:1,B1:2,B2:3};
 for(const level of publishedLevels){
  const seen=new Set<string>(),rule=levelRules[level];
  for(const [index,chapter] of storySeasons[level].chapters.entries()){
   assert.equal(ids.has(chapter.id),false);ids.add(chapter.id);
   assert.equal(findStoryChapter(chapter.id)?.level,level);
   assert.equal(findStoryChapter(chapter.id)?.index,index);
   const audit=textAudit(storyText(chapter),chapter.targets,matchVocabulary,level);
   assert.ok(audit.lengthPass,chapter.id);assert.ok(audit.targetCountPass,chapter.id);assert.deepEqual(audit.missing,[]);
   assert.equal(audit.minWords,rule.minWords);assert.equal(audit.reviewStatus,'editorial-draft');
   for(const t of chapter.targets){if(t.kind==='review')assert.ok(seen.has(t.text),chapter.id+': '+t.text);seen.add(t.text);const e=targetSenseEvidence[t.text];if(e)assert.ok(rank[e.level]<=rank[level],chapter.id+': '+t.text)}
   if(index>0){assert.ok(seasonOpening(level,index,0));assert.notEqual(seasonOpening(level,index,0),seasonOpening(level,index,1))}
  }
 }
 assert.equal(findStoryChapter('b1-01')?.index,0);
 assert.equal(findStoryChapter('b2-01')?.index,0);
 assert.equal(isPublishedLevel('C1'),false);
});
test('reviewed above-level terms are absent from new chapter bodies',()=>{
 const rejected={B1:['volunteer','volunteers','resident','residents','community','helper','helpers','demonstration','feedback'],B2:['allocate','revenue','uncertainty','limitations','assumptions','volunteer','volunteers']};
 for(const level of ['B1','B2'] as const)for(const c of storySeasons[level].chapters)for(const word of rejected[level])assert.equal(matchVocabulary(storyText(c),word),false,c.id+': '+word);
});

test('B1 and B2 first volumes reach their fourth chapter and retain earlier decisions',()=>{
 for(const level of ['B1','B2'] as const){
  assert.equal(storySeasons[level].chapters.length,6);
  const index=level==='B1'?1:0;
  assert.notEqual(seasonRecall(level,3,[{chapterIndex:index,choice:0}]),seasonRecall(level,3,[{chapterIndex:index,choice:1}]));
  assert.equal(seasonRecall(level,3,[]),'');
  assert.equal(seasonRecall(level,2,[{chapterIndex:index,choice:0}]),'');
  const final=storySeasons[level].chapters[3];
  assert.ok(final.choices.every(c=>c.effect&&c.nextOpening));
 }
});

import { storyForms, storyBankCandidates, storyTermMatch } from './story-forms';
test('curated inflections preserve boundaries and support reverse bank matching',()=>{
 assert.ok(storyForms('improve').includes('improved'));
 assert.ok(storyBankCandidates('mistake').includes('mistakes'));
 assert.ok(storyBankCandidates('includes').includes('include'));
 assert.ok(storyTermMatch('She improved her English.','improve',matchVocabulary));
 assert.equal(storyTermMatch('The important word is improvement.','improve',matchVocabulary),false);
 assert.equal(storyTermMatch('We are looking forward to it.','looking for',matchVocabulary),false);
 assert.deepEqual(storyForms('constructor'),['constructor']);
});
test('third A2 volume retains earlier choices and index compatibility',()=>{
 assert.equal(storySeasons.A2.chapters[8].id,'a2-09');
 assert.equal(storySeasons.A2.chapters[11].id,'a2-12');
 assert.notEqual(chapterRecall(11,[{chapterIndex:7,choice:0}]),chapterRecall(11,[{chapterIndex:7,choice:1}]));
 assert.equal(chapterRecall(11,[]),'');
});

test('A2 third volume excludes reviewed B1 senses in body text',()=>{
 for(const c of chapters.slice(8))for(const term of ['aloud','route','continue'])assert.equal(matchVocabulary(storyText(c),term),false,c.id+': '+term);
});

test('second B1 and B2 volumes preserve indices and first volume decisions',()=>{
 for(const level of ['B1','B2'] as const){
  assert.equal(storySeasons[level].volumes.length,2);
  assert.equal(chapterVolume(level,3),1);
  assert.equal(chapterVolume(level,4),2);
  assert.equal(findStoryChapter(level.toLowerCase()+'-05')?.index,4);
  assert.notEqual(seasonOpening(level,4,0),seasonOpening(level,4,1));
  assert.notEqual(seasonRecall(level,5,[{chapterIndex:3,choice:0}]),seasonRecall(level,5,[{chapterIndex:3,choice:1}]));
 }
});
