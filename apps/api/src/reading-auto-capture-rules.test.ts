import test from 'node:test';
import assert from 'node:assert/strict';
import {clickedReadingToken} from './reading-auto-capture-rules';
test('validate the exact clicked token and preserve hyphenated and apostrophe forms',()=>{
 const text="We can’t re-enter the room.";
 assert.equal(clickedReadingToken(text,3,0,'can’t'),"can't");
 assert.equal(clickedReadingToken(text,9,0,'re-enter'),'re-enter');
 assert.equal(clickedReadingToken(text,12,0,'enter'),null);
 assert.equal(clickedReadingToken(text,3,0,'can'),null);
 assert.equal(clickedReadingToken(text,3,4,'can’t'),null);
});
test('reject clipped tokens at either page edge and accept punctuation boundaries',()=>{
 const text=' '.repeat(3998)+'hello world';
 assert.equal(clickedReadingToken(text,3998,0,'he'),null);
 assert.equal(clickedReadingToken(text,4000,4000,'llo'),null);
 assert.equal(clickedReadingToken("'hello'!",1,0,'hello'),'hello');
});
