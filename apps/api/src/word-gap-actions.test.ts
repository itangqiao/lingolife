import test from 'node:test';
import assert from 'node:assert/strict';
import {wordGapActions,type GapInput,type GapSense} from './word-gap-actions';
const now=new Date('2026-12-10T00:00:00Z'),past=new Date('2026-12-09T00:00:00Z'),future=new Date('2026-12-11T00:00:00Z');
const base:GapInput={meaning:'义',mastery:'PASSIVE',reviewDueAt:null,recallFlagged:false,recallDays:3,transferStage:null,senses:[]};
const sense=(id:string,extra:Partial<GapSense>={}):GapSense=>({id,fingerprint:'current',meaning:'义',example:'An example.',reviewDueAt:null,collocations:[],...extra});
test('missing headword meaning prevents recall recommendation',()=>{
 const tasks=wordGapActions({...base,meaning:' ',recallFlagged:true},now);
 assert.equal(tasks[0].kind,'meaning');assert.equal(tasks.some(t=>t.kind==='recall'),false);
});
test('recall evidence and due sense precede new sense; future cards excluded',()=>{
 const tasks=wordGapActions({...base,recallFlagged:true,senses:[sense('fresh'),sense('due',{reviewDueAt:past}),sense('future',{reviewDueAt:future})]},now);
 assert.deepEqual(tasks.slice(0,2),[{kind:'recall',reason:'risk'},{kind:'senseReview',senseId:'due',count:2,reason:'due'}]);
});
test('collocations exclude stale, blank and future cards and retain sense scope',()=>{
 const chunk={senseFingerprint:'current',phrase:'a test',meaning:'测试',reviewDueAt:past};
 const tasks=wordGapActions({...base,senses:[sense('x',{example:'',collocations:[chunk,{...chunk,senseFingerprint:'old'},{...chunk,phrase:''},{...chunk,reviewDueAt:future}]})]},now);
 assert.deepEqual(tasks,[{kind:'collocation',senseId:'x',count:1,reason:'due'},{kind:'example',senseId:'x',count:1}]);
});
test('unobserved recall is a diagnostic suggestion, separate from context and output',()=>{
 assert.deepEqual(wordGapActions({...base,recallDays:0,transferStage:'needsContext'},now).map(t=>t.kind),['senses','recall','context']);
 assert.deepEqual(wordGapActions({...base,senses:[sense('future',{reviewDueAt:future})],transferStage:'needsOutput'},now),[{kind:'output'}]);
 assert.deepEqual(wordGapActions({...base,senses:[sense('future',{reviewDueAt:future})]},now),[]);
});
