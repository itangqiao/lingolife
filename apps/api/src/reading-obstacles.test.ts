import test from 'node:test';
import assert from 'node:assert/strict';
import {sentenceEvidence,prioritizeSentences,validSentenceBatch,analyzeReadingSentences} from './reading-obstacles';
import type {PrismaClient} from '@prisma/client';
const token=(text:string,lemma:string|null=null)=>({text,lemma,pos:null,tags:[]});
test('explicit new, inferred, unassessed and conflicting records are separate',()=>{
 const row=sentenceEvidence({id:'0:20',text:'known difficult forms unknown conflict'},[{text:'known',mastery:'ACTIVE'},{text:'difficult',mastery:'NEW'},{text:'form',mastery:'NEW'},{text:'conflict',mastery:'NEW'},{text:'conflict',mastery:'ACTIVE'}],[token('known'),token('difficult'),token('forms','form'),token('unknown'),token('conflict')]);
 assert.equal(row.total,5);assert.equal(row.recognized,1);assert.equal(row.newTokens,1);assert.equal(row.inferredNew,1);assert.equal(row.unassessed,1);assert.equal(row.conflicting,1);
 assert.deepEqual(row.review.map(x=>x.kind),['new','inferred-new']);
});
test('explicit evidence outranks inferred and length; unknown does not inflate difficulty',()=>{
 const a=sentenceEvidence({id:'0:1',text:'a'},[{text:'a',mastery:'NEW'}],[token('a')]),b=sentenceEvidence({id:'2:3',text:'b'},[{text:'a',mastery:'NEW'}],[token('b','a')]),c=sentenceEvidence({id:'4:5',text:'c'},[],Array.from({length:30},()=>token('c')));
 assert.equal(c.unassessed,30);assert.equal(c.long,true);assert.deepEqual(prioritizeSentences([c,b,a]).map(x=>x.id),['0:1','2:3','4:5']);
});
test('rejects oversized, duplicate, empty or invalid batches',()=>{
 const x={id:'0:2',text:'A.'};assert.ok(validSentenceBatch([x]));assert.ok(!validSentenceBatch([]));assert.ok(!validSentenceBatch([x,x]));assert.ok(!validSentenceBatch([{...x,text:'a'.repeat(2001)}]));assert.ok(!validSentenceBatch(Array.from({length:13},(_,i)=>({id:i+':'+(i+1),text:'a'.repeat(2000)}))));
});
test('batch uses one vocabulary lookup and no writes',async()=>{
 let queries=0;
 const db={word:{findMany:async()=>{queries++;return [{text:'difficult',mastery:'NEW'}]}}} as unknown as PrismaClient;
 const rows=await analyzeReadingSentences(db,[{id:'0:12',text:'Difficult words.'},{id:'13:20',text:'Another line.'}]);
 assert.equal(queries,1);assert.equal(rows[0].id,'0:12');assert.equal(rows[0].newTokens,1);
});
