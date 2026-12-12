import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { validateBundle } from './story-import';
import { applyRewrite, parseRewriteInput, compareRewrite, rewriteStoryChapter } from './story-rewrite';
import { profileText } from '../vocabulary/words/vocabulary-profile';
import { learnerDifficulty } from '../../shared/learner-difficulty';
import { storyText, wordCount } from './story-content';
import type { PrismaClient } from '@prisma/client';
const bundle=validateBundle(JSON.parse(readFileSync(resolve(__dirname,'../../../../../packages/db/content/story-v1.json'),'utf8')));
const original=bundle.chapters[0];
const edited=()=>({scenes:original.scenes.map((s,i)=>({paragraphs:i===0?[...s.paragraphs,'I look at the sky and think about the day.']:s.paragraphs}))});
const request={chapter:original,provider:'api',personalize:false,expectedLatest:'a2-01:v1',direction:''};
test('only rewritten paragraphs are accepted, keeping all protected fields',()=>{
 const modelOutput={...edited(),title:'wrong',level:'B2',targets:[],correct:2,choices:[]};
 const result=applyRewrite(JSON.stringify(modelOutput),original);
 assert.equal(result.title,original.title);
 assert.equal(result.level,original.level);
 assert.deepEqual(result.targets,original.targets);
 assert.equal(result.correct,original.correct);
 assert.deepEqual(result.choices,original.choices);
 assert.deepEqual(result.scenes.map(s=>[s.art,s.caption]),original.scenes.map(s=>[s.art,s.caption]));
 assert.notEqual(storyText(result),storyText(original));
});
test('invalid output, missing protected terms, unchanged and wrong scene counts reject',()=>{
 assert.throws(()=>applyRewrite('{bad',original));
 assert.throws(()=>applyRewrite(JSON.stringify({scenes:[]}),original));
 assert.throws(()=>applyRewrite(JSON.stringify({scenes:original.scenes}),original));
 assert.throws(()=>applyRewrite(JSON.stringify({scenes:original.scenes.map(()=>({paragraphs:['I see a tree.']}))}),original));
 assert.throws(()=>parseRewriteInput({...request,personalize:undefined}));
});
test('comparison reports higher-only and exact new rates, not inferred comprehension',()=>{
 const before={words:3,profile:{...profileText('cat abstract abstract',[
 {lexemeKey:'cat',cefr:'A1',pos:'noun',sourceId:'test'},
 {lexemeKey:'abstract',cefr:'B2',pos:'adjective',sourceId:'test'}
 ],'A2'),available:true,sources:[]},learner:learnerDifficulty('cat abstract abstract',[{text:'abstract',mastery:'NEW'}])};
 const after={words:3,profile:{...profileText('cat cat abstract',[
 {lexemeKey:'cat',cefr:'A1',pos:'noun',sourceId:'test'},
 {lexemeKey:'abstract',cefr:'B2',pos:'adjective',sourceId:'test'}
 ],'A2'),available:true,sources:[]},learner:learnerDifficulty('cat cat abstract',[{text:'abstract',mastery:'NEW'}])};
 assert.equal(compareRewrite(before,after).assessment,'improved-indicators');
 assert.equal(compareRewrite(after,before).assessment,'review-worsened');
 assert.equal(compareRewrite(before,before).assessment,'no-demonstrated-improvement');
});
test('rewrite preview is read-only, explicitly checks revision and does not query personal records without opt-in',async()=>{
 const db={storyChapter:{findUnique:async()=>({level:original.level,chapterIndex:original.index,volumeNumber:original.volume,revisions:[{id:'a2-01:v1'}]})},storyAsset:{findMany:async()=>original.scenes.map(s=>({key:s.art}))},vocabularyProfileSource:{findMany:async()=>[]},lexemeProfile:{findMany:async()=>[]}} as unknown as PrismaClient;
 let called=0;
 const result=await rewriteStoryChapter(db,request,async(_provider,system,prompt)=>{
  called++;assert.ok(system.includes('paragraphs'));
  const p=JSON.parse(prompt);assert.deepEqual(p.learner,[]);
  assert.equal(p.original.correct,original.correct);
  return JSON.stringify(edited());
 });
 assert.equal(called,1);assert.equal(result.before.words,wordCount(storyText(original)));assert.equal(result.after.learner,null);
 await assert.rejects(()=>rewriteStoryChapter(db,{...request,expectedLatest:'old'},async()=>{called++;return ''}));
 assert.equal(called,1);
});
