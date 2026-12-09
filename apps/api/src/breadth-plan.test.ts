import test from 'node:test';
import assert from 'node:assert/strict';
import {planBreadth} from './breadth-plan';
const now=new Date('2026-12-09T01:00:00Z');
const word=(id:string,root:string|null,mastery='NEW',meaning='义',dueAt:Date|null=null)=>({id,root,mastery,meaning,dueAt});
const event=(wordId:string,date:string,action='known',before='NEW',after='PASSIVE')=>({wordId,action,before,after,createdAt:new Date(date)});
test('daily plan uses distinct processed items, due first, and excludes cooling and blanks',()=>{
 const rows=[word('a','a','NEW','义',new Date('2026-12-09T00:00Z')),word('b','b'),word('c','c','NEW','义',new Date('2026-12-10T00:00Z')),word('d','d','NEW',' '),word('e','e'),word('f',null),word('g','b')];
 const p=planBreadth([event('e','2026-12-09T00:00Z','later','NEW','NEW')],rows,new Set(),now);
 assert.deepEqual([p.budget,p.processed,p.reviewTarget,p.newTarget,p.cooling,p.missing,p.availableRoots,p.unallocated],[50,1,1,3,1,1,4,45]);
 assert.equal(p.goals[0].days,null);
});
test('adaptive budget and root forecast avoid aliases, phrases and repeated promotions',()=>{
 const roots=new Set(Array.from({length:1999},(_,i)=>'r'+i));
 const rows=[...Array.from({length:20},(_,i)=>word('w'+i,'r'+i,'PASSIVE')),word('alias','r0','PASSIVE'),word('phrase',null,'PASSIVE'),word('next','next'),word('same','next'),word('knownAlias','r0')];
 const dates=['2026-12-06T00:00Z','2026-12-07T00:00Z','2026-12-08T00:00Z'];
 const events=[...Array.from({length:20},(_,i)=>event('w'+i,dates[i%3])),event('alias',dates[0]),event('w0',dates[1]),event('phrase',dates[0])];
 const p=planBreadth(events,rows,roots,now);
 assert.equal(p.adaptive,true);assert.equal(p.budget,30);assert.equal(p.observed.roots,20);assert.equal(p.availableRoots,1);assert.equal(p.goals[0].days,2);assert.equal(p.goals[1].days,null);assert.equal(p.goals[1].shortfall,1000);
});
