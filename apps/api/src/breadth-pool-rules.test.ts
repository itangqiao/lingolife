import test from 'node:test';
import assert from 'node:assert/strict';
import {poolCandidates,readingPoolBatch,type PoolWord} from './breadth-pool-rules';
const now=new Date('2026-12-09T02:00:00Z');
const word=(id:string,extra:Partial<PoolWord>={}):PoolWord=>({id,text:id,mastery:'NEW',meaning:'义',dueAt:null,rank:null,lookups:0,pendingSenses:0,pendingCollocations:0,...extra});
test('pool deduplicated inputs prioritize due, then reading and rank; known and incomplete stay separate',()=>{
 const rows=poolCandidates([word('rank',{rank:1}),word('read',{lookups:5}),word('due',{dueAt:now}),word('cool',{rank:2,dueAt:new Date(now.getTime()+1)}),word('missing',{lookups:2,meaning:' '}),word('handled',{rank:3}),word('depth',{mastery:'ACTIVE',pendingCollocations:1}),word('known',{mastery:'PASSIVE',lookups:3}),word('unrelated')],new Set(['handled']),now);
 assert.deepEqual(rows.map(r=>[r.id,r.state]),[['due','due'],['read','ready'],['rank','ready'],['depth','depth'],['missing','missing'],['cool','cooling'],['handled','handled'],['known','known']]);
});

test('return-to-new and repeated defer evidence prioritize only within eligible state',()=>{
 const flags={deferDays:0,promotions:1,returnedNew:true,repeatDefer:false,repeatLookup:false,lookupAfterPromotion:false,flagged:true};
 const rows=poolCandidates([word('fresh',{rank:1}),word('returned',{retention:flags}),word('due',{dueAt:now}),word('cooling',{retention:flags,dueAt:new Date(now.getTime()+1)}),word('known',{mastery:'PASSIVE',retention:{...flags,returnedNew:false,repeatDefer:true}})],new Set(),now);
 assert.deepEqual(rows.map(r=>[r.id,r.state]),[['due','due'],['returned','ready'],['fresh','ready'],['cooling','cooling'],['known','known']]);
});

test('document breadth and frequency break ties after lookup evidence without bypassing due or cooling',()=>{
 const rows=poolCandidates([word('rank',{rank:1}),word('one',{reading:{documents:1,positions:20}}),word('two',{reading:{documents:2,positions:3}}),word('due',{dueAt:now}),word('lookup',{lookups:1}),word('cool',{reading:{documents:8,positions:90},dueAt:new Date(now.getTime()+1)}),word('missing',{meaning:'',reading:{documents:3,positions:10}})],new Set(),now);
 assert.deepEqual(rows.map(r=>[r.id,r.state]),[['due','due'],['lookup','ready'],['two','ready'],['one','ready'],['rank','ready'],['missing','missing'],['cool','cooling']]);
});

test('reading batch preserves eligible order and budget, with no unrelated fallback',()=>{
 const rows=poolCandidates([word('rank',{rank:1}),word('lookup',{lookups:2}),word('corpus',{reading:{documents:2,positions:5}}),word('due',{dueAt:now,lookups:1}),word('unrelated-due',{dueAt:now}),word('missing',{meaning:'',lookups:10}),word('cool',{lookups:20,dueAt:new Date(now.getTime()+1)}),word('handled',{lookups:30}),word('known',{mastery:'PASSIVE',lookups:5})],new Set(['handled']),now);
 const batch=readingPoolBatch(rows,2);assert.equal(batch.eligible,3);assert.deepEqual(batch.rows.map(w=>w.id),['due','lookup']);
 assert.deepEqual(readingPoolBatch(rows,10).rows.map(w=>w.id),['due','lookup','corpus']);assert.equal(readingPoolBatch(rows,0).rows.length,0);assert.equal(readingPoolBatch(rows.filter(w=>w.id==='rank'),10).rows.length,0);
});

test('recall evidence makes otherwise unrelated known words visible without putting them in a new-word batch',()=>{
 const recall={days:2,missedDays:2,latestCorrect:false,latestAt:now.toISOString(),delayedSuccesses:0,latestGapDays:1,repeatMiss:true,flagged:true};
 const rows=poolCandidates([word('fresh',{rank:1}),word('missed',{recall}),word('known-recall',{mastery:'ACTIVE',recall}),word('cooling',{dueAt:new Date(now.getTime()+1),recall}),word('due',{dueAt:now})],new Set(),now);
 assert.deepEqual(rows.map(r=>[r.id,r.state]),[['due','due'],['missed','ready'],['fresh','ready'],['cooling','cooling'],['known-recall','known']]);
});
