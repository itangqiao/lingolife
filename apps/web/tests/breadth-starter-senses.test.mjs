import test from 'node:test';
import assert from 'node:assert/strict';
import {starterSenses,starterSuggestions} from '../src/breadth-starter-senses.ts';
test('starter collection contains 100 distinct, usable original drafts for 49 words',()=>{
 assert.equal(starterSenses.length,100);
 assert.equal(new Set(starterSenses.map(s=>s.word)).size,49);
 assert.equal(new Set(starterSenses.map(s=>JSON.stringify([s.word,s.part,s.meaning]))).size,100);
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

test('70 new sense drafts include paired phrase references',()=>{
 const phrases=starterSenses.filter(s=>s.phrase&&s.phraseMeaning);
 assert.equal(phrases.length,70);
 assert.equal(starterSenses.filter(s=>Boolean(s.phrase)!==Boolean(s.phraseMeaning)).length,0);
 for(const s of phrases)assert.match(s.phrase,new RegExp('\\b'+s.word+'\\b','i'));
 assert.equal(starterSuggestions('current','adj.').length,1);
 assert.equal(starterSuggestions('current','n.').length,1);
});
