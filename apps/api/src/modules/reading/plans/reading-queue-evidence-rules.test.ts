import test from 'node:test';
import assert from 'node:assert/strict';
import {parseQueueEvidence} from './reading-queue-evidence-rules';
const now=new Date('2026-12-10T00:00:00Z'),createdAt='2026-12-09T00:00:00.000Z';
test('bounded typed queue preserves distinct source identity',()=>{
 const r=parseQueueEvidence({createdAt,items:[{kind:'lab',id:'same'},{kind:'story',id:'same'}]},now);
 assert.equal(r.since.toISOString(),createdAt);assert.equal(r.items.length,2);
});
test('rejects invalid or future dates, duplicates, unknown sources and excessive items',()=>{
 for(const raw of [{createdAt:'invalid',items:[{kind:'lab',id:'a'}]},{createdAt:'2026-12-11T00:00:00.000Z',items:[{kind:'lab',id:'a'}]},{createdAt,items:[{kind:'lab',id:'a'},{kind:'lab',id:'a'}]},{createdAt,items:[{kind:'other',id:'a'}]},{createdAt,items:Array.from({length:7},(_,i)=>({kind:'lab',id:String(i)}))}])assert.throws(()=>parseQueueEvidence(raw,now));
});
