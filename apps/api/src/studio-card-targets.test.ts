import test from 'node:test';
import assert from 'node:assert/strict';
import {allocateCardTargets,cardTargetCoverage,cardSenseKey,historicalCardKeys} from './studio-card-targets';
const word=(id:string,text:string,part='n.',meaning='计划',role:'new'|'review'='new',score=10)=>({id,text,part,meaning,role,score,level:'A2'});
test('card allocation prioritizes new words and preserves distinct senses across levels',()=>{
 const a=word('a','plan'),duplicate=word('b','PLAN','Ｎ．'),verb=word('c','plan','v.'),review=word('d','book','n.','书','review',99);
 const tasks=[{ordinal:0,level:'A2',prompt:'first'},{ordinal:1,level:'B1',prompt:'second'}];
 const other=word('e','travel','v.','旅行');
 const result=allocateCardTargets(tasks,{A2:[review,a,duplicate,verb],B1:[a,duplicate,verb,other]},4);
 assert.deepEqual(result.map(r=>r.targets.map(t=>t.id)),[['a','c','d'],['e']]);
 assert.match(result[0].prompt,/TSV/);
 assert.throws(()=>allocateCardTargets(tasks,{A2:[a],B1:[a]},4),/缺少/);
});
test('invalid fields and oversized prompts are rejected before generation',()=>{
 const task={ordinal:0,level:'A2',prompt:'x'.repeat(2999)};
 assert.throws(()=>allocateCardTargets([task],{A2:[word('a','plan')]},4));
 assert.throws(()=>allocateCardTargets([{...task,prompt:'x'}],{A2:[word('a','plan','')]},4));
});

test('card coverage detects missing, extra, duplicate and malformed rows',()=>{
 const tasks=[{ordinal:0,level:'A2',prompt:'first'}];
 const targets=allocateCardTargets(tasks,{A2:[word('a','plan'),word('b','book','n.','书')]},4)[0].targets;
 const good='plan\tＮ．\t计划\tWe need a plan.\nbook\tn.\t书\tI read a book.';
 assert.equal(cardTargetCoverage(good,targets).valid,true);
 const bad=cardTargetCoverage('plan\tn.\t计划\tWe need a plan.\nPLAN\tN.\t计划\tA plan helps.\ntravel\tv.\t旅行\tWe travel.\nbook\tn.\t书',targets);
 assert.deepEqual([bad.present,bad.extra,bad.duplicates,bad.invalid,bad.valid],[1,1,1,1,false]);
});

test('allocation excludes saved and historically generated exact senses without discarding other meanings',()=>{
 const a=word('a','plan'),b=word('b','plan','v.'),c=word('c','book','n.','书'),d=word('d','travel','v.','旅行');
 const task={ordinal:0,level:'A2',prompt:'first'};
 const targets=allocateCardTargets([task],{A2:[a,b,c,d]},4)[0].targets;
 const old=historicalCardKeys([{targets,result:'book\tn.\t书\tI read a book.\ntravel\tv.\t旅行\tWe travel.\ntravel\tv.\t旅行\tThey travel.'},{targets:null,result:'plan\tn.\t计划\tA plan helps.'}]);
 assert.deepEqual([...old],[cardSenseKey(c)]);
 const blocked=new Set([...old,cardSenseKey({...a,part:'Ｎ．'})]);
 assert.deepEqual(allocateCardTargets([task],{A2:[a,b,c,d]},4,blocked)[0].targets.map(w=>w.id),['b','d']);
});
