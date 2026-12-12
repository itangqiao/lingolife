import {test} from 'node:test';
import assert from 'node:assert/strict';
import {levels,clues,fresh,loadSave,answer,finish} from '../src/features/immersion/model/exploration.ts';

for(const level of levels){
 test(level+' clue completion and final unlock',()=>{
   let s=fresh();
   assert.equal(finish(s,1).finished,false);
   for(const [i,c] of clues[level].entries()){
     s=answer(s,level,i,(c.correct+1)%3);
     assert.equal(s.solved.includes(i),false);
     s=answer(s,level,i,c.correct);
     assert.equal(s.solved.includes(i),true);
     assert.equal(answer(s,level,i,c.correct),s);
   }
   assert.equal(s.attempts,6);
   assert.equal(finish(s,0).finished,false);
   s=finish(s,1);
   assert.equal(s.finished,true);
   assert.deepEqual(loadSave(JSON.stringify(s)),s);
 });
}
test('invalid progress is repaired and cannot unlock ending',()=>{
 assert.deepEqual(loadSave('broken'),fresh());
 assert.deepEqual(loadSave('{"solved":[0,0,8,"1"],"attempts":0,"finished":true}'),{solved:[0],attempts:1,finished:false});
 const s=fresh();
 assert.equal(answer(s,'A2',0,-1),s);
 assert.equal(answer(s,'A2',99,1),s);
});
