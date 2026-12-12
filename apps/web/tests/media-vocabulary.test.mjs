import test from 'node:test';
import assert from 'node:assert/strict';
import { mediaTokens, containsMediaTerm,validMediaTerm,mediaIndex,mediaCoverage } from '../src/features/training/model/media-vocabulary.ts';
test('token boundaries, contractions, capitalization and phrases',()=>{
 assert.deepEqual(mediaTokens("Don't TAKE off—it's a well-known place."),["don't","take","off","it's","a","well-known","place"]);
 assert.ok(containsMediaTerm("We’re about to leave.","about to"));
 assert.ok(containsMediaTerm("DON’T go.","don't"));
 assert.equal(containsMediaTerm('theater','he'),false);
 assert.equal(containsMediaTerm('take the bus','take bus'),false);
 assert.equal(validMediaTerm('a '.repeat(9)),false);
 assert.equal(validMediaTerm('hi!'),false);
});
test('overlapping matches count independently and repeated occurrences stay in one cue',()=>{
 const words=[{id:'a',text:'take'},{id:'b',text:'take off'},{id:'c',text:'he'}];
 const scan=mediaIndex(words);
 assert.deepEqual([...scan('Take off and take off in the theater.')],[['a',2],['b',2]]);
 const r=mediaCoverage([{text:'take off and take off'},{text:'he left'},{text:'nothing'}],words);
 assert.equal(r.matchedCues,2);assert.equal(r.totalCues,3);
 assert.deepEqual(r.hits.get('b'),{occurrences:2,cues:1});
});
