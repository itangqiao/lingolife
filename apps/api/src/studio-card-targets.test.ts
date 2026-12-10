import test from 'node:test';
import assert from 'node:assert/strict';
import {allocateCardTargets} from './studio-card-targets';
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
