import test from 'node:test';
import assert from 'node:assert/strict';
import { compareSpeech, speechTokens } from '../src/shared/lib/speech-comparison.ts';

test('ignore capitalization, punctuation and apostrophe typography',()=>{
  assert.deepEqual(speechTokens("I’M looking, for a place!"),["i'm","looking","for","a","place"]);
  const r=compareSpeech("I'm looking for a place.","I’M LOOKING FOR A PLACE");
  assert.equal(r.matches,5);assert.equal(r.wordErrorRate,0);
});
test('align omissions without cascading mismatches',()=>{
  const r=compareSpeech('I was about to leave when you called','I was about leave when you called');
  assert.equal(r.missing,1);assert.equal(r.matches,7);
  assert.deepEqual(r.alignment.find(x=>x.kind==='missing'),{kind:'missing',expected:'to'});
});
test('detect extra and substituted tokens',()=>{
  const r=compareSpeech('take the bus to work','please take the train to work');
  assert.equal(r.extra,1);assert.equal(r.substitutions,1);assert.equal(r.missing,0);
  assert.equal(r.wordErrorRate,0.4);
});
test('repeated words keep alignment coherent and WER can exceed 100 percent',()=>{
  const r=compareSpeech('go go now','go now');
  assert.equal(r.matches,2);assert.equal(r.missing,1);
  assert.equal(compareSpeech('go','go now now').wordErrorRate,2);
});
test('unavailable transcript and oversized input are not scored',()=>{
  assert.equal(compareSpeech('hello',''),null);
  assert.equal(compareSpeech('','hello'),null);
  assert.equal(compareSpeech('hello','word '.repeat(201)),null);
});
