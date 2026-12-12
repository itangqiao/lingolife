import test from 'node:test';
import assert from 'node:assert/strict';
import {dailyVocabularyBatch,learningTaskLocation} from '../src/features/learning/model/learning-task.ts';
test('shared batch clamps counts to remaining budget with due priority',()=>{
 assert.deepEqual(dailyVocabularyBatch({left:8,reviewTarget:5,newTarget:10}),{kind:'batch',count:8,due:5,fresh:3});
 assert.deepEqual(dailyVocabularyBatch({left:2,reviewTarget:5,newTarget:10}),{kind:'batch',count:2,due:2,fresh:0});
 assert.equal(dailyVocabularyBatch({left:0,reviewTarget:5,newTarget:10}),null);
 assert.equal(dailyVocabularyBatch({left:5,reviewTarget:NaN,newTarget:-1}),null);
});
test('learning actions open existing route scopes without starting or writing',()=>{
 assert.deepEqual(learningTaskLocation({kind:'batch'}),{name:'sprint',query:{minutes:'10'},hash:'#breadth-time'});
 assert.deepEqual(learningTaskLocation({kind:'reinforcement'}),{name:'sprint',hash:'#breadth-reinforcement'});
 assert.deepEqual(learningTaskLocation({kind:'import'}),{name:'banks',hash:'#bank-management'});
 assert.equal(learningTaskLocation({kind:'pause'}),null);
});

test('recurrence suggestion opens the scoped reading lab without changing generic reading entry',()=>{
 const query={targets:'acquire',level:'B1',unopened:'1'};
 assert.deepEqual(learningTaskLocation({kind:'reading',query}),{name:'reading-lab',query});
 assert.deepEqual(learningTaskLocation({kind:'reading'}),{name:'reading'});
});
