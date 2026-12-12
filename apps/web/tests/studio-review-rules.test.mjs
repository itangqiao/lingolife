import test from 'node:test';
import assert from 'node:assert/strict';
import {initialReview,parseReview,reviewUpdate,checks,sameReview} from '../src/features/studio/model/studio-review-rules.ts';
test('version review requires explicit transitions and quality evidence',()=>{
 const base=initialReview();
 assert.throws(()=>parseReview({...base,status:'approved',checks:[...checks]},base));
 const reviewing=parseReview({...base,status:'in_review',tags:[' IELTS ','ielts'],priority:'high'},base);
 assert.deepEqual(reviewing.tags,['ielts']);
 assert.throws(()=>parseReview({...reviewing,status:'approved'},reviewing));
 assert.throws(()=>parseReview({...reviewing,status:'changes_requested'},reviewing));
 const approved=parseReview({...reviewing,status:'approved',checks:[...checks]},reviewing);
 assert.throws(()=>parseReview({...approved,status:'in_review'},approved));
 assert.equal(parseReview({...approved,status:'in_review',checks:[]},approved).status,'in_review');
 assert.equal(sameReview(reviewing,{...reviewing}),true);
});
test('invalid keys, tags, versions and duplicate checklist items rejected',()=>{
 const base=initialReview();
 assert.throws(()=>reviewUpdate({key:'candidate:a',expectedVersion:0,review:base}));
 assert.throws(()=>reviewUpdate({key:'story:s',expectedVersion:-1,review:base}));
 assert.throws(()=>parseReview({...base,tags:['x'.repeat(25)]},base));
 assert.throws(()=>parseReview({...base,checks:['language','language']},base));
 assert.equal(reviewUpdate({key:'exercise:e',expectedVersion:0,review:base}).key,'exercise:e');
});
