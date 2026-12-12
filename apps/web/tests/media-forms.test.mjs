import test from 'node:test';
import assert from 'node:assert/strict';
import {formLookup,resolveForm,formCandidates} from '../src/features/training/model/media-forms.ts';
import {assessMediaCues} from '../src/features/training/model/media-adaptive.ts';
const go={id:'go',text:'go',forms:['went','gone','going'],mastery:'PASSIVE',meaning:'去',bankIds:['exam']};
const see={id:'see',text:'see',forms:['saw','seen'],mastery:'PASSIVE',meaning:'看',bankIds:[]};
test('recorded variants and exact precedence; ambiguity stays explicit',()=>{
 const index=formLookup([go,see,{id:'saw',text:'saw',forms:['saws']},{id:'other',text:'other',forms:['gone']}]);
 assert.equal(resolveForm(index,'WENT').words[0].id,'go');
 assert.equal(resolveForm(index,'saw').kind,'exact');
 assert.equal(resolveForm(index,'gone').kind,'ambiguous');
 assert.equal(resolveForm(index,'goingness').kind,'unknown');
});
test('contextual predictions are advisory and separate from recorded forms',()=>{
 const rows=formCandidates(formLookup([go,see]),'went',[{surface:'went',lemma:'go'},{surface:'went',lemma:'see'}]);
 assert.deepEqual(rows.map(r=>[r.word.id,r.kind]),[['go','recorded'],['see','inferred']]);
});
test('recorded variant estimate is opt-in, no double count and exact status wins',()=>{
 const words=[go,...['we','can','meet','after','lunch'].map(text=>({id:text,text,mastery:'PASSIVE',meaning:'x',bankIds:[]}))];
 const cue=[{id:'x',start:0,end:5,text:'we can meet after lunch went'}];
 const opts={minimumCoverage:.8,maxChallenge:2,targetBankId:'exam',mediaDuration:10};
 const [exact]=assessMediaCues(cue,words,opts,new Map());
 assert.equal(exact.familiar,5);assert.equal(exact.untracked,1);
 const [recorded]=assessMediaCues(cue,words,{...opts,includeRecorded:true},new Map());
 assert.equal(recorded.familiar,6);assert.equal(recorded.recordedFamiliar,1);assert.equal(recorded.targetHits,1);
 const [overlap]=assessMediaCues(cue,[...words,{id:'went',text:'went',mastery:'NEW',meaning:'',bankIds:[]}],{...opts,includeRecorded:true},new Map());
 assert.equal(overlap.familiar,5);assert.equal(overlap.trackedChallenge,1);assert.equal(overlap.recordedFamiliar,0);
});
