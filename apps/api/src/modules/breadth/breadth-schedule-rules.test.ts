import test from 'node:test';
import assert from 'node:assert/strict';
import {specialtyDailyProgress,specialtyProgress,specialtyTarget} from './breadth-schedule-rules';
test('daily specialty counts unique successful operations per kind; separate goals',()=>{
 const rows=[{kind:'sense',entityId:'a',action:'known'},{kind:'sense',entityId:'a',action:'later'},{kind:'sense',entityId:'b',action:'later'},{kind:'collocation',entityId:'a',action:'known'}];
 assert.deepEqual(specialtyProgress('sense',rows),{goal:20,processed:2,confirmed:1,deferred:2,left:18});
 assert.deepEqual(specialtyProgress('collocation',rows),{goal:10,processed:1,confirmed:1,deferred:0,left:9});
 assert.equal(specialtyTarget(18,3),3);assert.equal(specialtyTarget(0,50),0);
});

test('adaptive specialty budgets use distinct entity-days in seven complete UTC+8 days',()=>{
 const now=new Date('2026-12-10T02:00:00Z');
 const make=(kind:string,entityId:string,createdAt:string,action='known')=>({kind,entityId,action,createdAt:new Date(createdAt)});
 const days=['2026-12-06T16:00:00Z','2026-12-07T16:00:00Z','2026-12-08T16:00:00Z'];
 const past=days.flatMap(d=>Array.from({length:33},(_,i)=>make('sense',String(i),d)));
 const events=[...past,past[0],make('sense','old','2026-12-02T15:59:59Z'),make('sense','today','2026-12-09T16:00:00Z','later'),make('sense','today','2026-12-10T00:00:00Z'),make('sense','future','2026-12-10T03:00:00Z'),make('collocation','other',days[0])];
 const s=specialtyDailyProgress('sense',events,now);
 assert.deepEqual([s.goal,s.adaptive,s.activeDays,s.priorItems,s.processed,s.left],[35,true,3,99,1,34]);
 assert.deepEqual(s.handledIds,['today']);
 const c=specialtyDailyProgress('collocation',events,now);assert.deepEqual([c.goal,c.adaptive,c.activeDays],[10,false,1]);
});
test('specialty budget bounds, no history, two-day sample and zero remaining',()=>{
 const now=new Date('2026-12-10T02:00:00Z');
 const rows=(kind:string,count:number,days:number)=>Array.from({length:days},(_,i)=>Array.from({length:count},(_,j)=>({kind,entityId:String(j),action:'later',createdAt:new Date(Date.parse('2026-12-09T00:00:00Z')-i*86400000)}))).flat();
 assert.equal(specialtyDailyProgress('sense',rows('sense',1,3),now).goal,5);
 assert.equal(specialtyDailyProgress('sense',rows('sense',100,3),now).goal,60);
 assert.equal(specialtyDailyProgress('collocation',rows('collocation',100,3),now).goal,40);
 assert.equal(specialtyDailyProgress('sense',rows('sense',100,2),now).goal,20);
 assert.equal(specialtyDailyProgress('collocation',[],now).goal,10);
 const today=Array.from({length:25},(_,i)=>({kind:'sense',entityId:String(i),action:'known',createdAt:now}));
 assert.equal(specialtyDailyProgress('sense',today,now).left,0);
});
