import test from 'node:test';
import assert from 'node:assert/strict';
import {storyDestinations,storyNavigationGroups,storyNavigationGroup,storyGroupDestinations,nextReadyStep} from '../src/features/story/model/story-dashboard.ts';

test('every story destination belongs to exactly one group',()=>{
 const ids=storyNavigationGroups.flatMap(group=>group.items);
 assert.equal(new Set(ids).size,ids.length);
 assert.deepEqual([...ids].sort(),storyDestinations.map(item=>item.id).sort());
 for(const group of storyNavigationGroups){
  assert.deepEqual(storyGroupDestinations(group).map(item=>item.id),[...group.items]);
  for(const id of group.items) assert.equal(storyNavigationGroup(id).id,group.id);
 }
});
test('language training follows recall, listening, topic and active-use progression',()=>{
 const group=storyNavigationGroup('review');
 assert.equal(group.id,'training');
 assert.deepEqual(storyGroupDestinations(group).map(item=>item.id),['review','listening','topics','usage']);
 for(const id of ['review','listening','topics','usage']) assert.equal(storyNavigationGroup(id).id,'training');
});
test('next step must exist and be ready',()=>{
 const ready={id:'reading',status:'ready'};
 const waiting={id:'review',status:'waiting'};
 const done={id:'listening',status:'done'};
 const board=next=>({route:{next,steps:[ready,waiting,done]}});
 assert.equal(nextReadyStep(board('reading')),ready);
 for(const id of ['review','listening','missing',null]) assert.equal(nextReadyStep(board(id)),undefined);
 assert.equal(nextReadyStep(null),undefined);
});
