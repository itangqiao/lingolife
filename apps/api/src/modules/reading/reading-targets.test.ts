import test from 'node:test';
import assert from 'node:assert/strict';
import {parseReadingTargets,targetHits} from './reading-targets';
test('target input is normalized, deduplicated and bounded',()=>{
 assert.deepEqual(parseReadingTargets("Acquire, acquire；  take   part\nDON’T"),['acquire','take part',"don't"]);
 assert.deepEqual(parseReadingTargets(''),[]);
 assert.throws(()=>parseReadingTargets(['test']));
 assert.throws(()=>parseReadingTargets('a,b,c,d,e,f,g,h,i'));
 assert.throws(()=>parseReadingTargets('a.*'));
});
test('exact terms count actual repeated occurrences without substring or inflection matches',()=>{
 assert.deepEqual(targetHits(['Acquire skills; acquire knowledge. acquired acquisition reacquire.'],['acquire']),[{term:'acquire',count:2}]);
});
test('phrases preserve whitespace, punctuation boundaries and paragraph boundaries',()=>{
 assert.deepEqual(targetHits(['We take   part. Take, part. take','part.'],['take part']),[{term:'take part',count:1}]);
});
test('apostrophes and hyphenated words use exact form boundaries',()=>{
 assert.deepEqual(targetHits(["Don’t go. don’t. don'ts. co-operate; operate"],["don't","operate","co-operate"]),[{term:"don't",count:2},{term:"operate",count:1},{term:"co-operate",count:1}]);
});
