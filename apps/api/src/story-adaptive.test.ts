import { test } from 'node:test';
import assert from 'node:assert/strict';
import { adaptivePlan, readAdaptivePlan, type CompletionSignal, type TargetSignal } from './story-adaptive';
import type { PrismaClient } from '@prisma/client';
const completed=(n:number,difficulty='right',correct=true):CompletionSignal[]=>Array.from({length:n},(_,i)=>({chapterIndex:i,revisionId:'a2-'+i,correct,difficulty}));
const feedback=(count:number,recall:string):TargetSignal[]=>Array.from({length:count},(_,i)=>({revisionId:'a2-0',target:'word'+i,lookedUp:false,understood:false,recall}));
test('cold start and missing feedback remain unknown',()=>{
 const p=adaptivePlan('A2',completed(1),[]);
 assert.equal(p.mode,'insufficient');assert.equal(p.recallRate,null);
 assert.deepEqual(p.wordRange,[250,450]);
});
test('difficult chapters reduce workload within the same level',()=>{
 const p=adaptivePlan('B2',completed(3,'hard',false),[]);
 assert.equal(p.mode,'consolidate');assert.equal(p.level,'B2');
 assert.deepEqual(p.wordRange,[750,975]);assert.deepEqual(p.targetRange,[10,12]);
 assert.equal(p.focusLimit,7);
});
test('stretch requires multiple successes and sufficient actual recall feedback',()=>{
 assert.equal(adaptivePlan('A2',completed(3,'easy'),[]).mode,'steady');
 const p=adaptivePlan('A2',completed(3,'easy'),feedback(4,'known'));
 assert.equal(p.mode,'stretch');assert.equal(p.recallRate,100);
 assert.deepEqual(p.wordRange,[350,450]);
 assert.equal(adaptivePlan('A2',completed(3,'easy'),feedback(4,'missed')).mode,'consolidate');
});
test('lookup alone is not interpreted as failure; unrelated revisions are ignored',()=>{
 const f=feedback(4,'missed').map(x=>({...x,revisionId:'other-level'}));
 assert.equal(adaptivePlan('A2',completed(3),f).recallCount,0);
 const lookedUp=['a2-0','a2-1'].flatMap(revisionId=>Array.from({length:3},(_,i)=>({revisionId,target:'word'+i,lookedUp:true,understood:false,recall:null})));
 assert.equal(adaptivePlan('A2',completed(3),lookedUp).mode,'steady');
 const rows=completed(3);rows[0].correct=false;
 assert.equal(adaptivePlan('A2',rows,lookedUp).mode,'consolidate');
});
test('database plan queries same level and excludes later chapters',async()=>{
 let where:unknown;
 const db={storyChapterCompletion:{findMany:async(args:{where:unknown;take:number})=>{where=args.where;assert.equal(args.take,5);return completed(2).reverse()}},storyTargetFeedback:{findMany:async()=>[{revisionId:'a2-1',target:'rent',recall:'known',lookedUp:false,understood:false},{revisionId:'a2-0',target:'rent',recall:'missed',lookedUp:true,understood:false}]}} as unknown as PrismaClient;
 const result=await readAdaptivePlan(db,'A2',2);
 assert.deepEqual(where,{level:'A2',chapterIndex:{lt:2}});
 assert.deepEqual(result.missedTerms,[]);
});
