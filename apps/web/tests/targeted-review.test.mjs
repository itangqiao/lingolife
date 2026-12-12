import test from 'node:test';
import assert from 'node:assert/strict';
import {parseTargetedReview,targetedReviewWords} from '../src/features/learning/model/targeted-review.ts';
test('bounded explicit query preserves priority order and deduplicates',()=>{
 assert.equal(parseTargetedReview(undefined),null);assert.deepEqual(parseTargetedReview('a'),['a']);assert.deepEqual(parseTargetedReview(['b','a','b']),['b','a']);
 for(const raw of [null,[],['a',null],[' a'],Array(11).fill('a')])assert.deepEqual(parseTargetedReview(raw),[]);
});
test('only requested live words with meanings enter review',()=>{
 const words=[{id:'a',meaning:'甲'},{id:'b',meaning:'乙'},{id:'c',meaning:' '},{id:'unrelated',meaning:'其他'}];
 const r=targetedReviewWords(['b','a','c','deleted','b'],words);
 assert.deepEqual(r.selected.map(w=>w.id),['b','a']);assert.equal(r.missing,1);assert.equal(r.needsMeaning,1);
 assert.deepEqual(targetedReviewWords([],words).selected,[]);
});
