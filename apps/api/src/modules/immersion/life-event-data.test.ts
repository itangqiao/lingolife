import { test } from 'node:test';
import assert from 'node:assert/strict';
import { lifeEvents, lifeLevels, recommendEvent, eventOutcome, publicEvent } from './life-event-data';
test('each level has two unique events and complete branching followups',()=>{
 assert.equal(new Set(lifeEvents.map(e=>e.id)).size,8);
 for(const level of lifeLevels)assert.equal(lifeEvents.filter(e=>e.level===level).length,2);
 for(const e of lifeEvents){
  assert.equal(e.options.length,3);
  assert.equal(e.options.filter((_,i)=>eventOutcome(e,i).correct).length,1);
  for(let i=0;i<3;i++){const result=eventOutcome(e,i);assert.ok(result.prompt&&result.reference&&result.outcome);}
  assert.equal('correct' in publicEvent(e),false);
 }
});
test('recommends unplayed events and then least recently completed events, independently by level',()=>{
 const first=recommendEvent('A2',[])!;
 const second=recommendEvent('A2',[{eventId:first.id,createdAt:new Date('2026-12-01')}])!;
 assert.notEqual(first.id,second.id);
 assert.equal(recommendEvent('A2',[{eventId:first.id,createdAt:new Date('2026-12-01')},{eventId:second.id,createdAt:new Date('2026-12-02')}])?.id,first.id);
 assert.equal(recommendEvent('B1',[{eventId:first.id,createdAt:new Date()}])?.level,'B1');
});
