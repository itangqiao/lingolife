import test from 'node:test';
import assert from 'node:assert/strict';
import {parsePlanCreate,parsePlanChange,parsePlanReport,parseHistoryPage,matchesPlanReplay} from './reading-plan-rules';
const now=new Date('2026-12-10T02:00:00Z'),createdAt='2026-12-10T00:00:00.000Z',id='b7371f4b-8820-4c8c-9ca8-0195e4c49e07';
const row={kind:'document',id:'a',title:'Example',level:null,tokens:120,coverage:96,added:4,selfReportedAt:null};
const base={expected:null,legacy:false,queue:{version:1,id,createdAt,budget:200,minutes:10,rows:[row]}};
test('new plan uses server time; explicit legacy import preserves old time and self report',()=>{
 assert.equal(parsePlanCreate(base,now).queue.createdAt,now.toISOString());
 const legacy=parsePlanCreate({...base,legacy:true,queue:{...base.queue,rows:[{...row,selfReportedAt:createdAt}]}},now);
 assert.equal(legacy.queue.createdAt,createdAt);assert.equal(legacy.queue.rows[0].selfReportedAt,createdAt);
});
test('reject invalid snapshots, duplicate rows, excess budget and forged self reports',()=>{
 for(const queue of [{...base.queue,budget:100},{...base.queue,rows:[row,row]},{...base.queue,rows:[{...row,coverage:101}]},{...base.queue,rows:[{...row,selfReportedAt:createdAt}]},{...base.queue,id:'bad'}])assert.throws(()=>parsePlanCreate({...base,queue},now));
 assert.throws(()=>parsePlanCreate({...base,legacy:true,queue:{...base.queue,rows:[{...row,kind:'lab',selfReportedAt:createdAt}]}},now));
});
test('revision and self report are bounded and lab is server-evidence only',()=>{
 assert.equal(parsePlanChange({revision:1}),1);assert.deepEqual(parsePlanReport({revision:2,kind:'story',id:'x',done:false}),{revision:2,kind:'story',id:'x',done:false});
 assert.throws(()=>parsePlanChange({revision:-1}));assert.throws(()=>parsePlanReport({revision:0,kind:'lab',id:'x',done:true}));
 assert.equal(parseHistoryPage(undefined),1);assert.equal(parseHistoryPage('10'),10);assert.throws(()=>parseHistoryPage('0'));assert.throws(()=>parseHistoryPage(['1']));
});

test('same plan ID replay rejects changed legacy snapshot',()=>{
 const original=parsePlanCreate({...base,legacy:true},now).queue;
 const changed={...original,rows:original.rows.map(r=>({...r,selfReportedAt:now.toISOString()}))};
 assert.equal(matchesPlanReplay(original,original,true),true);
 assert.equal(matchesPlanReplay(changed,original,true),false);
 assert.equal(matchesPlanReplay(changed,{...original,createdAt:now.toISOString()},false),true);
 assert.equal(matchesPlanReplay(original,{...original,budget:300},false),false);
});
