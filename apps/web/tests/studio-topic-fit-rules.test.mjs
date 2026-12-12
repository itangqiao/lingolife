import test from 'node:test';
import assert from 'node:assert/strict';
import {topicCues,matchTopic,orderTopicPool} from '../src/features/studio/production/model/studio-topic-fit-rules.ts';
const word=(id,text,meaning,extra={})=>({id,text,meaning,part:'n.',...extra});
test('explicit bilingual cues and exact English tokens, strongest source wins',()=>{
 const topic=topicCues('租房预算');
 assert.deepEqual(matchTopic(word('a','tenant','租客',{example:'Rent is due.'}),topic),{source:'headword',cue:'tenant',score:4});
 assert.equal(matchTopic(word('b','current','当前'),topic),null);
 assert.equal(matchTopic(word('c','charge','费用'),topic)?.source,'meaning');
 assert.equal(matchTopic(word('d','agreement','协议',{contexts:[{source:'collocation',text:'lease agreement'}]}),topic)?.source,'collocation');
 assert.equal(matchTopic(word('e','pay','支付',{example:'Pay the rent.'}),topic)?.source,'example');
 assert.equal(matchTopic(word('f','cart','手推车'),topicCues('art history')),null);
});
test('unknown topic does not create invented matches',()=>{
 assert.equal(matchTopic(word('a','tenant','租客'),topicCues('量子纠缠')),null);
 assert.equal(matchTopic(word('b','the','这'),topicCues('the and of')),null);
});
test('coverage tier outranks topical clues and equal ranks preserve original order',()=>{
 const p=[{id:'a'},{id:'b'},{id:'c'},{id:'d'}],h=new Map([['b',{source:'meaning',cue:'租客',score:3}],['c',{source:'headword',cue:'rent',score:4}]]);
 assert.deepEqual(orderTopicPool(p,h,new Map([['c',1]])).map(w=>w.id),['b','a','d','c']);
 assert.deepEqual(orderTopicPool(p,new Map()).map(w=>w.id),['a','b','c','d']);
});

test('allocation preserves gap priority and recomputes hints on repeated words',async()=>{
 const {allocateReadingTargets}=await import('../src/features/studio/reading/model/studio-reading-sequence.ts');
 const p=Array.from({length:10},(_,i)=>({id:'w'+i,text:'word'+String.fromCharCode(97+i),meaning:'释义',part:'n.',role:'new',level:'B1',score:20-i}));
 const tasks=[{ordinal:0,level:'B1',prompt:'rent'},{ordinal:1,level:'B1',prompt:'travel'}];
 const hints=new Map([[0,new Map([['w4',{source:'meaning',cue:'rent',score:3}],['w9',{source:'headword',cue:'rent',score:4}]])],[1,new Map([['w5',{source:'meaning',cue:'travel',score:3}]])]]);
 const r=allocateReadingTargets(tasks,{B1:p},4,[],{},hints,new Map([['w9',1]]));
 assert.equal(r[0].targets[0].id,'w4');assert.equal(r[0].targets[0].topicHint.cue,'rent');assert.ok(!r[0].targets.some(w=>w.id==='w9'));
 assert.ok(r[1].targets.some(w=>w.role==='repeat'&&w.topicHint===null));assert.ok(r[1].targets.some(w=>w.id==='w5'&&w.topicHint?.cue==='travel'));
 assert.ok(!r[1].prompt.includes('topicHint'));
});
