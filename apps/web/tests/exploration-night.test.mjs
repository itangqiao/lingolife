import {test} from 'node:test';
import assert from 'node:assert/strict';
import {Compiler,Story} from 'inkjs/full';
import {scenes,cast,loadNight,restoreNight,encodeNight,chooseNight,relationship,ending,nightContext,availableNightChoices,nightInkSource} from '../src/features/immersion/model/exploration-night.ts';

const inkJson=new Compiler(nightInkSource()).Compile().ToJson();
test('all 81 paths run through Ink and relationship variables determine the ending',()=>{
 for(let a=0;a<3;a++)for(let b=0;b<3;b++)for(let d=0;d<3;d++)for(let e=0;e<3;e++){
  const picks=[a,b,d,e],story=new Story(inkJson);story.ContinueMaximally();
  for(let i=0;i<picks.length;i++){
   assert.deepEqual(story.currentChoices.map(x=>x.text.trim()),scenes[i].choices.map(x=>x.line));
   story.ChooseChoiceIndex(picks[i]);story.ContinueMaximally();
  }
  const expected={vesper:scenes[0].choices[a].trust+scenes[3].choices[e].trust,silas:scenes[1].choices[b].trust,dahlia:scenes[2].choices[d].trust,resolve:picks.reduce((sum,x,i)=>sum+scenes[i].choices[x].resolve,0)};
  assert.deepEqual({vesper:Number(story.variablesState.$('vesper')),silas:Number(story.variablesState.$('silas')),dahlia:Number(story.variablesState.$('dahlia')),resolve:Number(story.variablesState.$('resolve'))},expected);
  const expectedEnding=e===0?(expected.dahlia>=2?0:1):e===1?2:3;
  assert.equal(ending({choices:picks}),[
   '坦诚后的同行：Vesper 与你决定一起离开灰港。',
   '未解的旧债：你选择靠近 Vesper，但 Dahlia 的事仍悬而未决。',
   '克制的约定：你们决定给彼此时间。',
   '各自的道路：你选择建立自己的生活。'
  ][expectedEnding]);
  assert.deepEqual(relationship({choices:picks}),expected);
 }
});
test('choice wrapper, history replay, invalid saves and vocabulary links stay stable',()=>{
 let state=loadNight(null);
 for(const pick of [1,2,0,0])state=chooseNight(state,pick);
 assert.deepEqual(loadNight(JSON.stringify(state)),state);
 assert.equal(availableNightChoices(state).length,0);
 assert.ok(nightContext(state).length>20);
 assert.notEqual(nightContext({choices:[0]}),nightContext({choices:[1]}));
 assert.notEqual(nightContext({choices:[0,0,0]}),nightContext({choices:[0,0,1]}));
 assert.equal(chooseNight(state,0),state);
 assert.equal(chooseNight(loadNight(null),-1).choices.length,0);
 assert.equal(chooseNight(loadNight(null),3).choices.length,0);
 assert.deepEqual(loadNight('{"choices":[1,99,0]}'),{choices:[1]});
 assert.deepEqual(loadNight('bad'),{choices:[]});
 assert.ok(scenes.every(s=>s.age>=18));
 assert.ok(cast.every(c=>c.age>=18));
 assert.ok(scenes.every(s=>s.dialogue.toLowerCase().includes(s.word.toLowerCase())), 'each target word appears in its actual dialogue');
 assert.equal(cast.length,3);
});

test('scene-keyed saves restore the valid prefix and preserve ambiguous legacy histories',()=>{
 const completed={choices:[0,2,1,0]};
 assert.deepEqual(restoreNight(encodeNight(completed),null),{state:completed,ambiguous:false});
 assert.deepEqual(restoreNight(null,'{"choices":[1,2,0]}'),{state:{choices:[1,2]},ambiguous:true});
 assert.deepEqual(restoreNight(null,'{"choices":[1,2,0,2]}'),{state:{choices:[1,2,0,2]},ambiguous:false});
 assert.deepEqual(restoreNight('{"version":2,"history":[{"scene":"black-kite","choice":1},{"scene":"clocktower","choice":0}]}',null),{state:{choices:[1]},ambiguous:false});
 assert.deepEqual(restoreNight(encodeNight({choices:[]}), '{"choices":[1,2,0]}'),{state:{choices:[]},ambiguous:false});
});
