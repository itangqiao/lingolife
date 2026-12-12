import test from 'node:test';
import assert from 'node:assert/strict';
import { compositionCandidates } from './collocation-composition';
import { topicUnits } from '../immersion/topic-vocabulary-content';
test('exam tasks reuse only matching eligible chunks and distinct authored prompts',()=>{
 const unit=topicUnits.find(u=>u.id==='a2:housing:v1')!;
 const chunks=unit.items.map((i,n)=>({id:String(n),phrase:i.phrase,meaning:i.meaning,word:i.core?.headword??'word',part:i.core?.pos??'n.',version:0,fingerprint:'f',senseFingerprint:'s'}));
 const [p1]=compositionCandidates(chunks,[unit],'A2','speaking-p1');
 assert.ok(p1);assert.equal(p1.mode,'speaking-p1');assert.ok(p1.guidance.length);assert.notEqual(p1.prompt,unit.prompt);assert.ok(p1.targets.every(t=>t.phrase!=='move in'));
 assert.equal(compositionCandidates(chunks,[unit],'B2','speaking-p1').length,0);
 assert.equal(compositionCandidates(chunks.slice(0,1),[unit],'A2','writing-t2').length,0);
 const [writing]=compositionCandidates(chunks,[unit],'A2','writing-t2');
 assert.ok(writing);assert.notEqual(writing.prompt,p1.prompt);
 const [general]=compositionCandidates(chunks,[unit]);
 assert.equal(general.mode,'general');assert.equal(general.prompt,unit.prompt);
});
