import test from 'node:test';
import assert from 'node:assert/strict';
import {starterSenses,starterSuggestions,starterPhraseSuggestions} from '../src/features/breadth/model/breadth-starter-senses.ts';
test('starter collection contains 440 distinct, usable original drafts for 212 words',()=>{
 assert.equal(starterSenses.length,440);
 assert.equal(new Set(starterSenses.map(s=>s.word)).size,212);
 assert.equal(new Set(starterSenses.map(s=>JSON.stringify([s.word,s.part,s.meaning]))).size,440);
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

test('410 sense drafts include paired phrase references',()=>{
 const phrases=starterSenses.filter(s=>s.phrase&&s.phraseMeaning);
 assert.equal(phrases.length,410);
 assert.equal(starterSenses.filter(s=>Boolean(s.phrase)!==Boolean(s.phraseMeaning)).length,0);
 for(const s of phrases)assert.match(s.phrase,new RegExp('\\b'+s.word+'\\b','i'));
 assert.equal(starterSuggestions('current','adj.').length,1);
 assert.equal(starterSuggestions('current','n.').length,1);
});

test('phrase suggestions require exact headword, current sense, corpus POS and whole partner token',()=>{
 const sense={part:'n.',meaning:'影响；效果'};
 const association={headword:'effect',pos:'NOUN',partner:'have'};
 assert.deepEqual(starterPhraseSuggestions(' EFFECT ',sense,association).map(s=>[s.phrase,s.phraseMeaning]),[['have an effect on','对……产生影响']]);
 assert.deepEqual(starterPhraseSuggestions('effect',{...sense,meaning:'生效；实施'},association),[]);
 assert.deepEqual(starterPhraseSuggestions('effect',sense,{...association,headword:'impact'}),[]);
 assert.deepEqual(starterPhraseSuggestions('effect',sense,{...association,pos:'VERB'}),[]);
 assert.deepEqual(starterPhraseSuggestions('effect',sense,{...association,partner:'hav'}),[]);
 assert.deepEqual(starterPhraseSuggestions('effect',sense,{...association,partner:'effect'}),[]);
 assert.deepEqual(starterPhraseSuggestions('effects',sense,association),[]);
 assert.deepEqual(starterPhraseSuggestions('effect',sense,{...association,partner:''}),[]);
});
test('separate meanings of same POS yield different phrases with matching evidence',()=>{
 assert.deepEqual(starterPhraseSuggestions('interest',{part:'n.',meaning:'利息'},{headword:'interest',pos:'NOUN',partner:'pay'}).map(s=>s.phrase),['pay interest']);
 assert.deepEqual(starterPhraseSuggestions('interest',{part:'n.',meaning:'兴趣'},{headword:'interest',pos:'NOUN',partner:'pay'}),[]);
 assert.deepEqual(starterPhraseSuggestions('interest',{part:'n.',meaning:'兴趣'},{headword:'interest',pos:'NOUN',partner:'develop'}).map(s=>s.phrase),['develop an interest in']);
});
