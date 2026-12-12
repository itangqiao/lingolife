import test from 'node:test';
import assert from 'node:assert/strict';
import {readingStructureCues} from './reading-structure-cues';
import type {MorphToken} from '../../shared/english-morphology';
const token=(text:string,pos:string|null=null,tags:string[]=[]):MorphToken=>({text,lemma:null,pos,tags});
test('multiword connectors, clause entries and punctuation preserve exact source offsets',()=>{
 const text='Even though the plan changed, the team — which met yesterday — agreed.';
 const r=readingStructureCues(text,[]);
 assert.deepEqual(r.kinds,['connector','clause-entry','interruption']);
 assert.equal(r.cues.find(c=>c.kind==='connector')?.text,'Even though');
 assert.equal(r.cues.find(c=>c.kind==='clause-entry')?.text,'which');
 assert.equal(r.cues.find(c=>c.kind==='interruption')?.text,'— which met yesterday —');
 for(const cue of r.cues)assert.equal(text.slice(cue.start,cue.end),cue.text);
 assert.equal(r.morphologyAligned,false);
});
test('to-infinitive and participle cues require aligned POS evidence',()=>{
 const text='They want to learn by reading.';
 const ts=[token('they','pronoun'),token('want','verb'),token('to','preposition'),token('learn','verb',['Infinitive']),token('by','preposition'),token('reading','verb',['Gerund'])];
 const r=readingStructureCues(text,ts);
 assert.equal(r.morphologyAligned,true);
 assert.deepEqual(r.cues.map(c=>[c.kind,c.text]),[['infinitive','to learn'],['participle','reading']]);
 assert.equal(readingStructureCues(text,ts.slice(1)).cues.length,0);
 const noun='Go to school.';
 assert.equal(readingStructureCues(noun,[token('go','verb'),token('to','preposition'),token('school','noun')]).cues.length,0);
});
test('ambiguous surface forms and word boundaries are treated conservatively',()=>{
 assert.equal(readingStructureCues('That book is helpful because of its examples.',[]).cues.length,0);
 assert.equal(readingStructureCues('The what-if exercise helped.',[]).cues.length,0);
 assert.equal(readingStructureCues('I think that they left.',[]).cues[0]?.text,'that');
 assert.equal(readingStructureCues('They left — unexpectedly.',[]).cues.length,0);
});
test('returns bounded cues while preserving category counts and source order',()=>{
 const text='If it rains, if it snows, if it freezes, if it floods, we will leave (at once).';
 const r=readingStructureCues(text,[]);
 assert.equal(r.total,5);assert.equal(r.cues.length,4);assert.equal(r.limited,true);
 assert.deepEqual(r.kinds,['connector','interruption']);
 assert.deepEqual(r.cues.map(c=>c.start),r.cues.map(c=>c.start).sort((a,b)=>a-b));
});
