import test from 'node:test';
import assert from 'node:assert/strict';
import {blankExerciseQuestion,removeExerciseOption,moveExerciseQuestion} from '../src/features/studio/interactive/model/studio-exercise-edit.ts';
test('new questions require explicit answer; removing earlier options preserves chosen answer',()=>{
 const q={...blankExerciseQuestion(),options:['A','B','C'],answer:2};
 assert.equal(blankExerciseQuestion().answer,-1);
 assert.deepEqual(removeExerciseOption(q,0),{...q,options:['B','C'],answer:1});
 assert.equal(removeExerciseOption(q,2).answer,-1);
 assert.equal(q.options.length,3);
 assert.equal(removeExerciseOption(q,-1),q);
});
test('reordering preserves the whole question and its answer',()=>{
 const a={...blankExerciseQuestion(),prompt:'A',answer:1},b={...blankExerciseQuestion(),prompt:'B',answer:0};
 assert.deepEqual(moveExerciseQuestion([a,b],0,1),[b,a]);
 assert.deepEqual(moveExerciseQuestion([a,b],0,3),[a,b]);
});
