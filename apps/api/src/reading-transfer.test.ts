import test from 'node:test';
import assert from 'node:assert/strict';
import {readingTransfer} from './reading-transfer';
import type {YieldSession,YieldDecision} from './reading-yield';
const time=(hour:number)=>new Date(Date.UTC(2026,11,9,hour));
const s=(id:string,passageId:string,hour:number,lookups:string[]=[]):YieldSession=>({id,passageId,passageDigest:'v1',title:passageId,level:'A2',strategy:'full',startedAt:time(hour),finishedAt:time(hour+1),tokenCount:3,exactKnown:2,readingSeconds:60,correct:1,total:2,lookups});
const d=(normalized:string,hour:number,action='known'):YieldDecision=>({wordId:normalized,normalized,mastery:'PASSIVE',action,before:'NEW',after:'PASSIVE',createdAt:time(hour)});
const tokens=new Map([['p',['gain','other','late']],['q',['gain','gain','late']],['duplicate',['gain','gain','late']]]);
const bodies=new Map([['p','p'],['q','q'],['duplicate','q']]);
test('prior different-body lookup and intervening actual promotion precede first recorded exposure',()=>{
 const a=s('a','p',0,['gain','late']),b=s('b','q',5,['late']),c=s('c','duplicate',7);
 const rows=readingTransfer([a,b,c],[a,b,c],[d('gain',2),d('late',6)],tokens,bodies);
 assert.equal(rows.length,2);const row=rows.find(r=>r.id==='b')!;
 assert.deepEqual([row.matched,row.positions,row.positionShare,row.lookedUp,row.notLookedUp],[1,2,66.7,0,1]);
 assert.equal(row.words[0].token,'gain');
});
test('an earlier unfinished start excludes later completion and exact duplicate body',()=>{
 const a=s('a','p',0,['gain']),b=s('b','q',5),prior=s('unfinished','duplicate',3);
 const rows=readingTransfer([a,b],[a,b,prior],[d('gain',2)],tokens,bodies);
 assert.deepEqual(rows.map(r=>r.id),['a']);
});
test('lookup boundaries and non-promotion actions cannot produce transfer evidence',()=>{
 const a=s('a','p',0,['gain','late']),b=s('b','q',5,['gain']);
 const rows=readingTransfer([a,b],[a,b],[d('gain',1),d('gain',5),d('late',3,'later')],tokens,bodies);
 assert.equal(rows[0].matched,0);
 const matched=readingTransfer([a,b],[a,b],[d('gain',3)],tokens,bodies)[0];
 assert.equal(matched.lookedUp,1);assert.equal(matched.notLookedUp,0);
});

test('timed location tasks retain transfer evidence without whole-passage speed',()=>{const a=s('a','p',0,['gain']),b={...s('b','q',5),strategy:'scan',scanMillis:[1000]};const row=readingTransfer([a,b],[a,b],[d('gain',2)],tokens,bodies)[0];assert.equal(row.matched,1);assert.equal(row.wpm,null)});
