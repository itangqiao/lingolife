import test from 'node:test';
import assert from 'node:assert/strict';
import {starterSenses,starterSuggestions} from '../src/breadth-starter-senses.ts';
test('starter collection contains 30 distinct, usable original drafts for 14 words',()=>{
 assert.equal(starterSenses.length,30);
 assert.equal(new Set(starterSenses.map(s=>s.word)).size,14);
 assert.equal(new Set(starterSenses.map(s=>JSON.stringify([s.word,s.part,s.meaning]))).size,30);
 for(const s of starterSenses){
  assert.ok(s.meaning.trim()&&s.example.trim()&&s.translation.trim());
  assert.equal(s.example.toLowerCase().match(new RegExp('\\b'+s.word+'\\b','g'))?.length,1,s.example);
 }
});
test('suggestions require exact word and POS and retain multiple meanings for review',()=>{
 assert.equal(starterSuggestions(' RUN ','V.').length,2);
 assert.equal(starterSuggestions('run','n.').length,1);
 assert.deepEqual(starterSuggestions('running','v.'),[]);
 assert.deepEqual(starterSuggestions('run','adj.'),[]);
});
