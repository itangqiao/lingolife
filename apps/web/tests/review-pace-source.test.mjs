import test from 'node:test';
import assert from 'node:assert/strict';
import {selectReviewPace} from '../src/shared/learning/timing/review-timing.ts';
const base={seconds:30,measured:false,samples:2,minutes:1,accuracy:100};
const local={...base,seconds:48,measured:true,samples:10,minutes:5};
const server={...local,seconds:36,samples:15};
test('select measured server pace first, then local, then initial fallback',()=>{
 assert.deepEqual(selectReviewPace(server,local),{...server,source:'server'});
 assert.deepEqual(selectReviewPace(base,local),{...local,source:'local'});
 assert.deepEqual(selectReviewPace(undefined,base),{...base,source:'baseline'});
 assert.deepEqual(selectReviewPace(base,base),{...base,source:'baseline'});
});
