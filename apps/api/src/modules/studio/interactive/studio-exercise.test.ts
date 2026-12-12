import test from 'node:test';
import assert from 'node:assert/strict';
import {parseExerciseCandidate,parseExercisePublish,publicExercise,gradeExercise} from './studio-exercise';
const candidate={format:1,mode:'exercise',level:'B1',title:'Practice',questions:[{prompt:'First?',options:['One','Two'],answer:1,explanation:'Two.'},{prompt:'Second?',options:['Yes','No'],answer:0,explanation:'Yes.'}]};
const input={assetId:'asset-1',level:'B1',raw:JSON.stringify(candidate),expectedVersion:0};
test('exercise drafts validate canonical content, expected version and stable digest',()=>{
 const a=parseExerciseCandidate(input);
 assert.equal(a.digest,parseExerciseCandidate({...input,raw:JSON.stringify(candidate,null,2)}).digest);
 assert.equal(a.expectedVersion,0);
 assert.throws(()=>parseExerciseCandidate({...input,expectedVersion:-1}));
 assert.throws(()=>parseExerciseCandidate({...input,level:'C1'}));
 assert.throws(()=>parseExercisePublish({version:1,confirmed:false}));
 assert.equal(parseExercisePublish({version:1,confirmed:true}),1);
});
test('learner question payload omits answers and server grades bounded selections',()=>{
 const c=parseExerciseCandidate(input).candidate;
 const publicData=publicExercise(c);
 assert.deepEqual(Object.keys(publicData.questions[0]),['prompt','options']);
 assert.equal(gradeExercise(c,[1,1]).correct,1);
 assert.throws(()=>gradeExercise(c,[1]));
 assert.throws(()=>gradeExercise(c,[1,8]));
 assert.throws(()=>gradeExercise(c,[1,'0']));
});

import {parseExerciseAttempt,matchesExerciseAttempt} from './studio-exercise';
test('attempt identity and selection validation preserve exact-version retries',()=>{
 const id='12345678-1234-4123-8123-123456789abc';
 const input=parseExerciseAttempt({id,answers:[1,0]});
 assert.deepEqual(input,{id,answers:[1,0]});
 assert.throws(()=>parseExerciseAttempt({id:'invalid',answers:[1,0]}));
 assert.throws(()=>parseExerciseAttempt({id,answers:[1,'0']}));
 assert.throws(()=>parseExerciseAttempt({id,answers:[1,5]}));
 assert.equal(matchesExerciseAttempt({revisionId:'v1',answers:[1,0]},'v1',[1,0]),true);
 assert.equal(matchesExerciseAttempt({revisionId:'v1',answers:[1,0]},'v2',[1,0]),false);
 assert.equal(matchesExerciseAttempt({revisionId:'v1',answers:[1,0]},'v1',[0,1]),false);
});
