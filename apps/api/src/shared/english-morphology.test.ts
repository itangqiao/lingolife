import { test } from 'node:test';
import assert from 'node:assert/strict';
import { analyzeMorphology, morphologyKeys, type MorphToken } from './english-morphology';
import { learnerDifficulty, auditLearnerDifficulty } from './learner-difficulty';
import type { PrismaClient } from '@prisma/client';

test('pinned Compromise library infers common plural and past-tense forms in context',()=>{
 const text='The dogs walked home. The children played outside.';
 const result=analyzeMorphology(text);
 assert.deepEqual(result.map(t=>t.text),['the','dogs','walked','home','the','children','played','outside']);
 assert.equal(result.find(t=>t.text==='dogs')?.lemma,'dog');
 assert.equal(result.find(t=>t.text==='walked')?.lemma,'walk');
 assert.equal(result.find(t=>t.text==='children')?.lemma,'child');
 assert.equal(result.find(t=>t.text==='played')?.lemma,'play');
 assert.ok(morphologyKeys(result).includes('child'));
});
test('contractions and punctuation preserve the original token denominator',()=>{
 const text="I can't go. Mia’s well-known café is open!";
 const tokens=analyzeMorphology(text);
 assert.equal(tokens.length,(text.match(/[A-Za-z]+(?:['’-][A-Za-z]+)*/g)||[]).length);
 assert.equal(tokens[1].text,"can't");
});
test('learner report separates exact, inferred, unknown and conflicting statuses',()=>{
 const words=[{text:'cat',mastery:'PASSIVE'},{text:'walk',mastery:'NEW'},{text:'home',mastery:'ACTIVE'},{text:'new',mastery:'NEW'},{text:'don’t',mastery:'NEW'},{text:"don't",mastery:'ACTIVE'}];
 const tokens:MorphToken[]=[{text:'cats',lemma:'cat',pos:'noun',tags:[]},{text:'walked',lemma:'walk',pos:'verb',tags:[]},{text:'home',lemma:null,pos:null,tags:[]},{text:'new',lemma:null,pos:null,tags:[]},{text:"don't",lemma:null,pos:null,tags:[]},{text:'unknown',lemma:null,pos:null,tags:[]}];
 const r=learnerDifficulty('',words,tokens);
 assert.equal(r.total,6);
 assert.equal(r.recognized,1);assert.equal(r.newTokens,1);assert.equal(r.inferredRecognized,1);assert.equal(r.inferredNew,1);assert.equal(r.conflicting,1);assert.equal(r.unassessed,1);
 assert.equal(r.recordedPercent,33.3);assert.equal(r.estimatedRecordedPercent,66.7);assert.ok(r.recommendations.length);
});
test('difficulty query has no recent-word cap and searches shared and original vocabulary keys',async()=>{
 let where:unknown;
 const db={word:{findMany:async(args:{where:unknown;take?:number})=>{where=args.where;assert.equal(args.take,undefined);return [{text:'dog',lexemeKey:'dog',mastery:'ACTIVE'}]}}} as unknown as PrismaClient;
 const report=await auditLearnerDifficulty(db,'The dogs walked.');
 assert.ok(JSON.stringify(where).includes('dog'));
 assert.equal(report.inferredRecognized,1);
});
