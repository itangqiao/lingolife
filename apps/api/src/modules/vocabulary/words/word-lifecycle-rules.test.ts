import test from 'node:test';
import assert from 'node:assert/strict';
import {wordLifecycle,type LifeEvent} from './word-lifecycle-rules';
const now=new Date('2026-12-10T00:00:00Z'),at=(s:string)=>new Date(s);
test('first evidence can predate recorded collection and is independent of other milestones',()=>{
 const r=wordLifecycle([{kind:'output',at:at('2026-01-01')},{kind:'collected',at:at('2026-02-01')},{kind:'context',at:at('2026-03-01')},{kind:'context',at:at('2026-04-01')}],[],now);
 assert.equal(r.milestones.find(m=>m.kind==='output')?.at,'2026-01-01T00:00:00.000Z');assert.equal(r.milestones.find(m=>m.kind==='context')?.at,'2026-03-01T00:00:00.000Z');assert.equal(r.milestones.find(m=>m.kind==='promotion')?.at,null);
});
test('future and invalid times are excluded',()=>{
 const r=wordLifecycle([{kind:'promotion',at:at('2026-12-11')},{kind:'recall',at:at('invalid')}],[{id:'x',kind:'review',at:at('2026-12-11')}],now);
 assert.ok(r.milestones.every(m=>m.at===null));assert.equal(r.recent.length,0);
});
test('recent events are globally ordered and bounded after deduplication',()=>{
 const events:LifeEvent[]=Array.from({length:23},(_,i)=>({id:String(i),kind:'review',at:new Date(now.getTime()-i*60000),correct:i%2===0}));
 const r=wordLifecycle([], [...events,events[0],{...events[0],kind:'encounter'}],now);
 assert.equal(r.recent.length,20);assert.equal(r.hasMore,true);assert.equal(r.recent[0].kind,'encounter');assert.equal(r.recent[1].id,'0');assert.equal(r.recent[1].correct,true);
});
test('import and breadth transitions are preserved separately',()=>{
 const events:LifeEvent[]=[{id:'same',kind:'import',at:at('2026-12-01'),before:null,after:'PASSIVE',source:'熟词文件'},{id:'same',kind:'breadth',at:at('2026-12-02'),before:'NEW',after:'PASSIVE'}];
 const r=wordLifecycle([],events,now);assert.equal(r.recent.length,2);assert.equal(r.recent[0].kind,'breadth');assert.equal(r.recent[1].before,null);assert.equal(r.recent[1].source,'熟词文件');assert.equal(r.hasMore,false);
});
