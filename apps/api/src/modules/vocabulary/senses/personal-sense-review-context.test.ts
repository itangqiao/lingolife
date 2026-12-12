import test from 'node:test';
import assert from 'node:assert/strict';
import { selectReviewContext, validateReviewSnapshot } from './personal-sense-srs';
const primary='Read a book.';
const examples=[
 {id:'a',text:' read  a book. ',senseFingerprint:'f',archivedAt:null},
 {id:'b',text:'Buy a book.',senseFingerprint:'f',archivedAt:null},
 {id:'c',text:'Open a book.',senseFingerprint:'f',archivedAt:null},
 {id:'d',text:'Book a room.',senseFingerprint:'old',archivedAt:null},
 {id:'e',text:'Close a book.',senseFingerprint:'f',archivedAt:new Date()}
];
test('rotation selects unseen then least recent contexts, omitting stale and archived examples',()=>{
 assert.deepEqual(selectReviewContext(primary,'f',examples,[]),{example:primary,exampleId:null});
 assert.equal(selectReviewContext(primary,'f',examples,[{example:primary}]).exampleId,'b');
 assert.equal(selectReviewContext(primary,'f',examples,[{example:'Buy a book.'},{example:primary}]).exampleId,'c');
 assert.equal(selectReviewContext(primary,'f',examples,[{example:'Buy a book.'},{example:'Open a book.'},{example:primary}]).exampleId,null);
 assert.equal(selectReviewContext(primary,'f',examples,[{example:primary},{example:'Open a book.'},{example:'Buy a book.'}]).exampleId,'b');
});
test('snapshot validation rejects stale contexts and preserves legacy primary requests',()=>{
 const input={id:'r',version:0,rating:3};
 assert.doesNotThrow(()=>validateReviewSnapshot(input,primary));
 assert.doesNotThrow(()=>validateReviewSnapshot({...input,example:primary},primary));
 assert.throws(()=>validateReviewSnapshot({...input,example:'Buy a book.'},primary));
 assert.throws(()=>validateReviewSnapshot({...input,exampleId:'b'},primary));
});
