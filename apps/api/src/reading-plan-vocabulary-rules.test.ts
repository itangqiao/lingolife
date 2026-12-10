import test from 'node:test';
import assert from 'node:assert/strict';
import {lookupScope,linkPlanLookups,nextWordEvents,summarizePlanVocabulary} from './reading-plan-vocabulary-rules';
const at=(m:number)=>new Date(Date.UTC(2026,11,10,0,m));
const word={id:'w',normalized:'every',text:'every'};
const session=(id:string,start:number,end:number)=>({id,lookups:['every','every'],startedAt:at(start),finishedAt:at(end)});
const key=(s:string,w:string)=>s+':'+w;
test('exact session-linked encounter and earliest verified lookup deduplicate across articles',()=>{
 const sessions=[session('a',1,5),session('b',6,10),session('c',11,15)];
 const encounters=[{id:'a:w',wordId:'w',kind:'reading_lookup',createdAt:at(2)},{id:'b:w',wordId:'w',kind:'reading_lookup',createdAt:at(7)},{id:'c:w',wordId:'w',kind:'reading_lookup',createdAt:at(16)},{id:'unrelated',wordId:'w',kind:'reading_lookup',createdAt:at(1)}];
 const links=linkPlanLookups(sessions,[word],encounters,key,at(0),at(20));
 assert.deepEqual(links,[{wordId:'w',text:'every',at:at(2)}]);
 assert.equal(linkPlanLookups([sessions[2]],[word],encounters,key,at(0),at(20)).length,0);
 assert.equal(linkPlanLookups(sessions,[word],encounters.slice(3),key,at(0),at(20)).length,0);
});
test('lookup forms cap is deterministic and reports omitted forms',()=>{
 const s={...session('a',1,5),lookups:Array.from({length:205},(_,i)=>'word'+String(i).padStart(3,'0'))};
 const scope=lookupScope([s,s]);assert.equal(scope.total,205);assert.equal(scope.forms.length,200);assert.equal(scope.forms[199],'word199');
});
test('require strict observed lookup → promotion → recall → expression before cutoff',()=>{
 const links=[{wordId:'w',text:'every',at:at(2)},{wordId:'v',text:'value',at:at(3)}];
 const e=(wordId:string,m:number)=>({wordId,at:at(m)});
 const r=summarizePlanVocabulary({total:3,checked:3,sessions:2},links,[e('w',1),e('w',4),e('w',6),e('v',3)],[e('w',4),e('w',8),e('v',9)],[e('w',7),e('w',12),e('w',30)],at(20));
 assert.equal(r.linked,2);assert.equal(r.promoted,1);assert.equal(r.recalled,1);assert.equal(r.expressed,1);assert.equal(r.items[0].promotionAt,at(4).toISOString());assert.equal(r.items[0].outputAt,at(12).toISOString());
 assert.deepEqual(nextWordEvents(links,[e('w',21),e('v',3)],at(20)),[]);
});
test('absence of linked evidence is an explicit zero within checked scope',()=>{
 const r=summarizePlanVocabulary({total:1,checked:1,sessions:1},[],[],[],[],at(20));assert.equal(r.linked,0);assert.equal(r.promoted,0);assert.deepEqual(r.items,[]);
});

test('archive cohort includes promotions beyond the 20-row preview',()=>{
 const links=Array.from({length:30},(_,i)=>({wordId:'w'+i,text:'w'+i,at:at(1)}));
 const r=summarizePlanVocabulary({total:30,checked:30,sessions:1},links,links.map(w=>({wordId:w.wordId,at:at(2)})),[],[],at(20));
 assert.equal(r.cohort.length,30);assert.equal(r.items.length,20);
});
