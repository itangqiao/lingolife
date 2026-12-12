import test from 'node:test';
import assert from 'node:assert/strict';
import {parseReadingAttempt,matchesReadingAttempt,estimatedWpm,emptyReadingTimer,startReadingTimer,pauseReadingTimer,clickReadingTimer,readingTimerSnapshot} from '../src/features/studio/reading/model/studio-reading-attempt-rules.ts';
const input={id:'12345678-1234-4123-8123-123456789abc',answers:[0,1],activeSeconds:120,lookupClicks:4};
test('validate optional timing pair and exact idempotent snapshot',()=>{
 assert.deepEqual(parseReadingAttempt(input),input);
 assert.deepEqual(parseReadingAttempt({...input,activeSeconds:null,lookupClicks:null}).activeSeconds,null);
 assert.throws(()=>parseReadingAttempt({...input,activeSeconds:null}));
 assert.throws(()=>parseReadingAttempt({...input,answers:[0,5]}));
 assert.throws(()=>parseReadingAttempt({...input,activeSeconds:14401}));
 assert.ok(matchesReadingAttempt({...input,documentId:'doc'},'doc',input));
 assert.equal(matchesReadingAttempt({...input,documentId:'doc'},'doc',{...input,lookupClicks:5}),false);
 assert.equal(matchesReadingAttempt({...input,documentId:'doc'},'other',input),false);
});
test('timer excludes paused periods and clicks, and never fabricates untracked data',()=>{
 let s=emptyReadingTimer();assert.deepEqual(readingTimerSnapshot(s,1000),{activeSeconds:null,lookupClicks:null});
 s=startReadingTimer(s,1000);s=clickReadingTimer(s);s=pauseReadingTimer(s,31000);s=clickReadingTimer(s);
 s=startReadingTimer(s,61000);s=clickReadingTimer(s);
 assert.deepEqual(readingTimerSnapshot(s,91000),{activeSeconds:60,lookupClicks:2});
 assert.equal(estimatedWpm(300,60),300);assert.equal(estimatedWpm(300,null),null);assert.equal(estimatedWpm(300,9),null);
});
