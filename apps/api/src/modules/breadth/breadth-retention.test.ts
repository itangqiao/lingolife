import test from 'node:test';
import assert from 'node:assert/strict';
import {retentionEvidence,type RetentionDecision} from './breadth-retention';
const now=new Date('2026-12-10T02:00:00Z');
const d=(wordId:string,action:string,at:string,before='NEW',after='NEW'):RetentionDecision=>({wordId,action,before,after,createdAt:new Date(at)});
test('retention uses recent actual promotions and distinct UTC+8 defer days',()=>{
 const events=[d('a','known','2026-12-07T00:00:00Z','NEW','PASSIVE'),d('a','later','2026-12-08T15:59:59Z'),d('a','later','2026-12-08T16:00:00Z'),d('a','later','2026-12-08T16:01:00Z'),d('a','later','2026-11-01T00:00:00Z'),d('a','later','2026-12-11T00:00:00Z')];
 const assess=retentionEvidence(events,[{wordId:'a',count:3,latestAt:new Date('2026-12-09T00:00:00Z')}],now);
 assert.deepEqual(assess({id:'a',mastery:'NEW'}),{deferDays:2,promotions:1,returnedNew:true,repeatDefer:true,repeatLookup:true,lookupAfterPromotion:true,flagged:true});
 assert.equal(assess({id:'a',mastery:'PASSIVE'}).returnedNew,false);
 assert.equal(assess({id:'missing',mastery:'NEW'}).flagged,false);
});
test('known words with repeated lookups stay separate from return-to-new evidence',()=>{
 const assess=retentionEvidence([d('b','known','2026-12-08T00:00:00Z','PASSIVE','PASSIVE'),d('c','known','2026-12-09T00:00:00Z','NEW','PASSIVE')],[{wordId:'b',count:4,latestAt:now},{wordId:'c',count:1,latestAt:new Date('2026-12-08T00:00:00Z')}],now);
 assert.equal(assess({id:'b',mastery:'ACTIVE'}).repeatLookup,true);
 assert.equal(assess({id:'b',mastery:'ACTIVE'}).returnedNew,false);
 assert.equal(assess({id:'c',mastery:'PASSIVE'}).lookupAfterPromotion,false);
});
