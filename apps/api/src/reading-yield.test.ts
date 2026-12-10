import test from 'node:test';
import assert from 'node:assert/strict';
import {readingYield,type YieldSession,type YieldDecision} from './reading-yield';
const date=(n:number)=>new Date(Date.UTC(2026,11,9,n));
const session=(id:string,start:number,extra:Partial<YieldSession>={}):YieldSession=>({id,passageId:'p',passageDigest:'v1',title:'fixture',level:'A2',strategy:'full',startedAt:date(start),finishedAt:date(start+1),tokenCount:5,exactKnown:2,readingSeconds:60,correct:1,total:2,lookups:['gain','other'],...extra});
const decision=(wordId:string,normalized:string,hour:number,extra:Partial<YieldDecision>={}):YieldDecision=>({wordId,normalized,mastery:'PASSIVE',action:'known',before:'NEW',after:'PASSIVE',createdAt:date(hour),...extra});
const tokens=new Map([['p',['gain','gain','other','other','last']]]);
test('compares same version and strategy, matches promotions strictly between sessions and deduplicates',()=>{
 const first=session('a',0),last=session('b',5,{exactKnown:4,readingSeconds:30,correct:2,lookups:['other']});
 const events=[decision('1','gain',2),decision('1','gain',3),decision('2','absent',3),decision('3','other',1),decision('4','last',5),decision('5','other',4,{action:'later'}),decision('6','other',4,{before:'PASSIVE'})];
 const rows=readingYield([last,first,session('c',7,{strategy:'scan'}),session('d',8,{passageDigest:'v2'})],events,tokens);
 assert.equal(rows.length,1);const row=rows[0];
 assert.deepEqual([row.promoted,row.matched,row.positions,row.positionShare,row.currentlyKnown,row.lookupNoLongerObserved],[2,1,2,40,1,1]);
 assert.deepEqual(row.delta,{coverage:40,wpm:5,accuracy:50,lookups:-20});
 assert.equal(row.words[0].token,'gain');
});
test('does not invent comparisons for overlaps, wrong token counts or invalid sessions',()=>{
 assert.deepEqual(readingYield([session('a',0),session('b',1)],[],tokens),[]);
 assert.deepEqual(readingYield([session('a',0),session('b',3,{readingSeconds:0})],[],tokens),[]);
 assert.deepEqual(readingYield([session('a',0),session('b',3)],[],new Map([['p',['gain']]])),[]);
 const row=readingYield([session('a',0),session('b',3)],[],tokens)[0];
 assert.equal(row.promoted,0);assert.equal(row.positions,0);assert.deepEqual(row.words,[]);
});
test('currently known is independent of historical promotion and observed lookup change',()=>{
 const row=readingYield([session('a',0),session('b',4,{lookups:['gain','other']})],[decision('a','gain',2,{mastery:'NEW'})],tokens)[0];
 assert.equal(row.matched,1);assert.equal(row.currentlyKnown,0);assert.equal(row.lookupNoLongerObserved,0);
});

test('separates timed scans from whole-reading scans and excludes speed',()=>{const rows=readingYield([session('a',0,{strategy:'scan'}),session('b',3,{strategy:'scan',scanMillis:[5000]}),session('c',5,{strategy:'scan',scanMillis:[3000]})],[],tokens);assert.equal(rows.length,1);assert.equal(rows[0].attempts,2);assert.equal(rows[0].delta.wpm,null)});
