import test from 'node:test';
import assert from 'node:assert/strict';
import {recallEvidence,type RecallAttempt} from './recall-evidence';
const now=new Date('2026-12-10T02:00:00Z');
const a=(id:string,wordId:string,at:string,correct:boolean,kind='review'):RecallAttempt=>({id,wordId,kind,correct,createdAt:new Date(at)});
test('first daily recall survives immediate retries and separates Beijing dates',()=>{
 const read=recallEvidence([a('2','w','2026-12-08T15:59:59Z',true),a('1','w','2026-12-08T15:00:00Z',false),a('3','w','2026-12-08T16:00:00Z',false)],now);
 assert.deepEqual(read('w'),{days:2,missedDays:2,latestCorrect:false,latestAt:'2026-12-08T16:00:00.000Z',delayedSuccesses:0,latestGapDays:0,repeatMiss:true,flagged:true});
});
test('only actual review records in rolling 90-day window are included',()=>{
 const read=recallEvidence([a('a','x','2026-08-01T00:00:00Z',false),a('b','x','2026-12-11T00:00:00Z',false),a('c','x','2026-12-01T00:00:00Z',false,'choice')],now);
 assert.equal(read('x').days,0);assert.equal(read('x').latestCorrect,null);assert.equal(read('x').flagged,false);
});
test('delayed success requires at least seven elapsed days between recorded recall days',()=>{
 const read=recallEvidence([a('1','x','2026-11-01T00:00:00Z',false),a('2','x','2026-11-08T00:00:00Z',true),a('3','x','2026-11-09T00:00:00Z',true),a('4','x','2026-11-15T23:59:59Z',true)],now);
 assert.equal(read('x').delayedSuccesses,1);assert.equal(read('x').latestGapDays,6.9);assert.equal(read('x').flagged,false);
});
test('latest miss remains a warning even after prior delayed success',()=>{
 const read=recallEvidence([a('1','x','2026-11-01T00:00:00Z',true),a('2','x','2026-11-09T00:00:00Z',true),a('3','x','2026-12-01T00:00:00Z',false)],now);
 assert.equal(read('x').delayedSuccesses,1);assert.equal(read('x').latestCorrect,false);assert.equal(read('x').flagged,true);
});
