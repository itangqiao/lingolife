import test from 'node:test';
import assert from 'node:assert/strict';
import {sentenceTokens,sentenceKey,validSentence,validatePersonalAnalysis,presetAnalysis,parseSentenceAnalysis} from './personal-sentence';
import {sentenceLessons} from './sentence-structure';
const sentence='When it rains,  we stay home.';
const base={core:'We stay home.',translation:'下雨时我们待在家里。',nodes:[{id:'time',parent:null,start:0,end:3,label:'时间从句',note:''},{id:'main',parent:null,start:3,end:6,label:'主句',note:''},{id:'subject',parent:'main',start:3,end:4,label:'主语',note:''}]};
test('tokenization preserves exact text; all existing preset ranges convert losslessly',()=>{
 assert.equal(sentenceTokens(sentence).join(''),sentence);assert.notEqual(sentenceKey(sentence),sentenceKey(sentence.toUpperCase()));
 assert.ok(!validSentence('   '));assert.ok(!validSentence('a '.repeat(181).trim()));
 for(const l of sentenceLessons){const p=presetAnalysis(l.id)!;assert.equal(p.sentence,l.sentence);assert.equal(p.analysis.chunks.join(''),l.sentence);for(const n of l.nodes){const saved=p.analysis.nodes.find(x=>x.id===n.id)!;assert.equal(p.analysis.chunks.slice(saved.start,saved.end).join(''),l.chunks.slice(n.start,n.end).join(''))}}
});
test('strictly validates coverage, nested bounds, IDs and overlap; ignores supplied altered tokens',()=>{
 const parsed=validatePersonalAnalysis({...base,chunks:['tampered']},sentence);assert.deepEqual(parsed.chunks,sentenceTokens(sentence));
 assert.throws(()=>validatePersonalAnalysis({...base,nodes:[base.nodes[0]]},sentence));
 assert.throws(()=>validatePersonalAnalysis({...base,nodes:[...base.nodes,{...base.nodes[2],id:'overlap'}]},sentence));
 assert.throws(()=>validatePersonalAnalysis({...base,nodes:[...base.nodes,{...base.nodes[2],id:'outside',start:0,end:1}]},sentence));
 assert.throws(()=>validatePersonalAnalysis({...base,nodes:[...base.nodes,{...base.nodes[2],id:'subject'}]},sentence));
 assert.throws(()=>validatePersonalAnalysis({...base,nodes:[{...base.nodes[0],parent:'later'},...base.nodes.slice(1)]},sentence));
 assert.deepEqual(parseSentenceAnalysis(JSON.stringify(base),sentence),parsed);
});
