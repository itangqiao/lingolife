import test from 'node:test';
import assert from 'node:assert/strict';
import { parseProductionFeedback } from './collocation-production-feedback';
const original='I need make a decision.';
const valid={corrected:'I need to make a decision.',natural:'I need to make a decision soon.',issues:[{category:'grammar',excerpt:'need make',replacement:'need to make',reason:'need 后接不定式。'}],note:'目标词块已出现。'};
test('accept bounded structured feedback with verbatim evidence',()=>{
 assert.deepEqual(parseProductionFeedback(JSON.stringify(valid),original),valid);
 assert.deepEqual(parseProductionFeedback(JSON.stringify({...valid,issues:[]}),original).issues,[]);
});
test('reject fabricated excerpts, invalid categories, oversized output and invalid JSON',()=>{
 assert.throws(()=>parseProductionFeedback(JSON.stringify({...valid,issues:[{...valid.issues[0],excerpt:'made yesterday'}]}),original));
 assert.throws(()=>parseProductionFeedback(JSON.stringify({...valid,issues:[{...valid.issues[0],category:'score'}]}),original));
 assert.throws(()=>parseProductionFeedback(JSON.stringify({...valid,issues:Array(6).fill(valid.issues[0])}),original));
 assert.throws(()=>parseProductionFeedback('not json',original));
});
