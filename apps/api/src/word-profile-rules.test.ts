import test from 'node:test';
import assert from 'node:assert/strict';
import {profileKnowledge,profileEvidence,type ProfileSense} from './word-profile-rules';
const now=new Date('2026-12-10T00:00:00Z');
const word={id:'w',text:'test',meaning:'测试',mastery:'ACTIVE'};
const chunk={id:'c',senseFingerprint:'valid',phrase:'a test',meaning:'测试',mastery:'PASSIVE',reviewDueAt:null,breadthDueAt:null};
const sense:ProfileSense={id:'s',fingerprint:'valid',part:'n.',meaning:'测试',example:'',mastery:'NEW',reviewDueAt:null,breadthDueAt:null,collocations:[chunk,{...chunk,id:'stale',senseFingerprint:'old',mastery:'ACTIVE'}]};
test('stale collocations excluded; mastery remains independent',()=>{
 const r=profileKnowledge([sense]);assert.deepEqual([r.senseTotal,r.senseKnown,r.collocationTotal,r.collocationKnown],[1,0,1,1]);assert.equal(r.items[0].collocations[0].id,'c');
});
test('display caps do not undercount valid records',()=>{
 const r=profileKnowledge(Array.from({length:22},(_,i)=>({...sense,id:String(i),collocations:Array.from({length:12},(_,j)=>({...chunk,id:String(j)}))})));
 assert.equal(r.senseTotal,22);assert.equal(r.items.length,20);assert.equal(r.collocationTotal,264);assert.equal(r.items[0].collocationTotal,12);assert.equal(r.items[0].collocations.length,10);
});
test('no observations remain unknown',()=>{
 const r=profileEvidence(word,[],[],now);assert.equal(r.transfer,null);assert.equal(r.recall.days,0);assert.equal(r.recall.latestCorrect,null);
});
test('transfer counts and first daily recall retain distinct meanings',()=>{
 const date=new Date('2026-12-09T00:00:00Z'),later=new Date('2026-12-09T01:00:00Z');
 const r=profileEvidence(word,[{wordId:'w',kind:'recall_success',count:1,last:later},{wordId:'w',kind:'recall_miss',count:1,last:date}],[{id:'1',wordId:'w',kind:'review',correct:false,createdAt:date},{id:'2',wordId:'w',kind:'review',correct:true,createdAt:later}],now);
 assert.equal(r.transfer?.counts.recall_success,1);assert.equal(r.transfer?.recallRisk,false);assert.equal(r.recall.latestCorrect,false);assert.equal(r.recall.flagged,true);
});
