import test from 'node:test';
import assert from 'node:assert/strict';
import {decodeReadingDraft,restoreDraftAnswers,draftElapsed,pauseReadingClock,readingTargetFeedback} from '../src/features/reading/model/reading-lab-draft.ts';
const base={version:1,id:'b7371f4b-8820-4c8c-9ca8-0195e4c49e07',passageId:'b1:long-repair:v1',strategy:'full',phase:'questions',elapsedMs:123456,answers:{q1:1,q2:3,old:0},savedAt:'2026-12-10T00:00:00.000Z'};
test('restore typed reading draft and keep only actual valid question answers',()=>{
 const d=decodeReadingDraft(JSON.stringify(base));assert.deepEqual(d,base);
 assert.deepEqual(restoreDraftAnswers(d,[{id:'q1',options:['a','b']},{id:'q2',options:['a','b']}]),{q1:1});
 assert.equal(decodeReadingDraft(null),null);
});
test('reject corrupted drafts and invalid start phase or elapsed time',()=>{
 for(const d of [{...base,version:2},{...base,id:'invalid'},{...base,elapsedMs:3600001},{...base,phase:'starting'},{...base,answers:{q1:-1}},{...base,answers:[]}])assert.throws(()=>decodeReadingDraft(JSON.stringify(d)));
 assert.throws(()=>decodeReadingDraft('{'));
 assert.ok(decodeReadingDraft(JSON.stringify({...base,phase:'starting',elapsedMs:0,answers:{}})));
});
test('elapsed time remains bounded to ordinary training limit',()=>{
 assert.equal(draftElapsed(1234.6),1235);assert.equal(draftElapsed(-1),0);assert.equal(draftElapsed(4000000),3600000);assert.equal(draftElapsed(NaN),0);
});

test('pausing a reading clock accrues only active time and keeps the display capped',()=>{
 assert.deepEqual(pauseReadingClock(900,100,500,'reading',0),{elapsedMs:1300,seconds:1});
 assert.deepEqual(pauseReadingClock(1300,null,5000,'reading',1),{elapsedMs:1300,seconds:1});
 assert.equal(pauseReadingClock(3600001,null,5000,'reading',3600).seconds,3600);
});
test('page hide or tab switch preserves finalized answer and result timing',()=>{
 assert.deepEqual(pauseReadingClock(400,null,5000,'questions',1),{elapsedMs:400,seconds:1});
 assert.deepEqual(pauseReadingClock(1501,null,5000,'questions',2),{elapsedMs:1501,seconds:2});
 assert.deepEqual(pauseReadingClock(0,null,5000,'result',80),{elapsedMs:0,seconds:80});
});

test('optional target terms survive draft recovery and legacy drafts remain valid',()=>{
 const targeted={...base,targetTerms:['action','take part']};
 assert.deepEqual(decodeReadingDraft(JSON.stringify(targeted)),targeted);
 for(const targetTerms of [['action','action'],['A'],['a.'],[''],Array(9).fill('a'),null])assert.throws(()=>decodeReadingDraft(JSON.stringify({...base,targetTerms})));
 assert.equal(decodeReadingDraft(JSON.stringify(base)).targetTerms,undefined);
});
test('target feedback uses actual text, exact boundaries, and persisted single-word lookup evidence',()=>{
 const rows=readingTargetFeedback(['action','take part',"don't",'part','missing'],["Action! Actions take part. Don't act. action-plan; action."],['action','part','don’t']);
 assert.deepEqual(rows,[{term:'action',count:2,status:'queried',paragraphNumbers:[1],allParagraphNumbers:[1]},{term:'take part',count:1,status:'phrase',paragraphNumbers:[1],allParagraphNumbers:[1]},{term:"don't",count:1,status:'queried',paragraphNumbers:[1],allParagraphNumbers:[1]},{term:'part',count:1,status:'queried',paragraphNumbers:[1],allParagraphNumbers:[1]}]);
 assert.deepEqual(readingTargetFeedback(['action'],['action'],[]),[{term:'action',count:1,status:'not-recorded',paragraphNumbers:[1],allParagraphNumbers:[1]}]);
 assert.deepEqual(readingTargetFeedback(['action'],['reaction, action-plan'],[]),[]);
 assert.deepEqual(readingTargetFeedback(['a.*'],['abc'],[]),[]);
});

test('target contexts identify at most three actual paragraphs while retaining every occurrence',()=>{
 const rows=readingTargetFeedback(['depend on'],['Depend on facts.','Depend, on.','We depend on records.','They depend on evidence; depend on facts.','I depend on data.'],[]);
 assert.deepEqual(rows,[{term:'depend on',count:5,status:'phrase',paragraphNumbers:[1,3,4],allParagraphNumbers:[1,3,4,5]}]);
 assert.deepEqual(readingTargetFeedback(['depend on'],['depend','on facts'],[]),[]);
});

test('recognition selector receives all matching single-word paragraphs, beyond the preview cap',()=>{
 const rows=readingTargetFeedback(['bus'],['Bus stop.','A busy road.','The bus is late.','Take the bus.','A bus and another bus.','Wait for the bus.'],[]);
 assert.deepEqual(rows,[{term:'bus',count:6,status:'not-recorded',paragraphNumbers:[1,3,4],allParagraphNumbers:[1,3,4,5,6]}]);
});
