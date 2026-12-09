import {test} from 'node:test';
import assert from 'node:assert/strict';
import {scenes,loadNight,chooseNight,relationship,ending,nightContext,availableNightChoices} from '../src/exploration-night.ts';
test('choices persist and produce distinct endings without right or wrong scoring',()=>{
 for(let last=0;last<3;last++){
  let state=loadNight(null);
  state=chooseNight(state,0);state=chooseNight(state,1);
  assert.equal(ending(state),null);
  state=chooseNight(state,last);
  assert.equal(state.choices.length,3);
  assert.ok(ending(state));
  assert.deepEqual(loadNight(JSON.stringify(state)),state);
  assert.equal(chooseNight(state,0),state);
 }
 assert.notEqual(ending({choices:[0,1,0]}),ending({choices:[0,1,2]}));
});
test('invalid choices do not change progress and corrupt saves retain valid prefix',()=>{
 const state=loadNight(null);
 assert.equal(chooseNight(state,-1),state);
 assert.equal(chooseNight(state,3),state);
 assert.deepEqual(loadNight('{"choices":[1,99,0]}'),{choices:[1]});
 assert.deepEqual(loadNight('bad'),{choices:[]});
 assert.deepEqual(relationship({choices:[0,0,0]}),{vesper:4,silas:2,resolve:1});
 assert.ok(scenes.every(s=>s.age>=18));
});

test('Ink runtime exposes the authored options and replays all 27 legacy save paths',()=>{
 for(let a=0;a<3;a++)for(let b=0;b<3;b++)for(let c=0;c<3;c++){
  const picks=[a,b,c];let state=loadNight(null);
  for(let i=0;i<picks.length;i++){
   assert.deepEqual(availableNightChoices(state),scenes[i].choices.map(x=>x.line));
   state=chooseNight(state,picks[i]);
  }
  const expected={vesper:scenes[0].choices[a].trust+scenes[2].choices[c].trust,silas:scenes[1].choices[b].trust,resolve:picks.reduce((sum,x,i)=>sum+scenes[i].choices[x].resolve,0)};
  assert.deepEqual(relationship(loadNight(JSON.stringify(state))),expected);
  assert.ok(ending(state));assert.equal(availableNightChoices(state).length,0);
  assert.ok(nightContext(state).length>20);
 }
 assert.notEqual(nightContext({choices:[0]}),nightContext({choices:[1]}));
 assert.notEqual(nightContext({choices:[0,0]}),nightContext({choices:[0,2]}));
});
