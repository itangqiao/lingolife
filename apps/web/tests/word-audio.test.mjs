import test from 'node:test';
import assert from 'node:assert/strict';
import { preferredVoice, normalizeListeningAnswer, listeningChoices, eligibleListeningTargets } from '../src/shared/lib/word-audio.ts';

test('prefer local exact accent without silently selecting a different locale',()=>{
  const online={lang:'en-US',name:'online',localService:false};
  const local={lang:'en_US',name:'local',localService:true};
  const british={lang:'en-GB',name:'british',localService:true};
  assert.equal(preferredVoice([online,local,british],'en-US'),local);
  assert.equal(preferredVoice([online,local,british],'en-GB'),british);
  assert.equal(preferredVoice([british],'en-US'),undefined);
});
test('normalize punctuation case and whitespace in listening answers',()=>{
  assert.equal(normalizeListeningAnswer('  DON’T   GO '),"don't go");
});
test('recognition choices include target once and distinct spellings from same pool',()=>{
  const target={text:'Book'};
  const pool=[target,{text:'book'},{text:'apple'},{text:'Apple'},{text:'cat'},{text:'desk'},{text:'back'}];
  const choices=listeningChoices(target,pool,()=>0.5);
  assert.equal(choices.length,4);
  assert.ok(choices.includes('Book'));
  assert.equal(new Set(choices.map(normalizeListeningAnswer)).size,4);
  assert.ok(!choices.includes('back'));
  assert.deepEqual(listeningChoices(target,[target,{text:'apple'}]),[]);
});

test('eligible listening targets count unique alternative spellings without quadratic scanning',()=>{
  const pool=['book','back','apple','Apple','cat'].map(text=>({text}));
  assert.equal(eligibleListeningTargets(pool).length,5);
  assert.deepEqual(eligibleListeningTargets([{text:'book'},{text:'back'},{text:'apple'}]).map(x=>x.text),['apple']);
});
