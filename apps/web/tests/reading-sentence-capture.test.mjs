import test from 'node:test';
import assert from 'node:assert/strict';
import {captureCandidates,isCapturableSentence,paragraphNumberAt} from '../src/features/reading/model/reading-sentence-capture.ts';
test('captures exact original punctuation, contractions and internal whitespace',()=>{
 const text='  Dr. Smith said, “I can’t go.”  The report is  ready.\nAnother sentence.';
 const result=captureCandidates(text);
 assert.ok(result.items.length>=2);
 for(const item of result.items)assert.equal(text.slice(item.start,item.end),item.text);
 assert.ok(result.items.some(x=>x.text==='The report is  ready.'));
});
test('sentence crossing the visible page boundary is restored from surrounding context',()=>{
 const text='First sentence. The train left earlier than expected. Last sentence.';
 const from=text.indexOf('left'),to=text.indexOf('expected')+3;
 const result=captureCandidates(text,from,to);
 assert.deepEqual(result.items.map(x=>x.text),['The train left earlier than expected.']);
});
test('invalid, oversized and clipped context never becomes a capture candidate',()=>{
 assert.equal(isCapturableSentence('中文'),false);
 assert.equal(isCapturableSentence('a '.repeat(181).trim()),false);
 assert.equal(isCapturableSentence('A'.repeat(2001)),false);
 const text='A'.repeat(10000)+'. End.';
 assert.equal(captureCandidates(text,5000,5010).items.length,0);
 assert.equal(captureCandidates('One sentence.',0,0).items.length,0);
});
test('candidate list is bounded but reports total, and preserves repeated source locations',()=>{
 const text='Same sentence. '.repeat(200);
 const result=captureCandidates(text);
 assert.equal(result.total,200);assert.equal(result.items.length,150);
 assert.notEqual(result.items[0].start,result.items[1].start);
});
test('paragraph numbering follows blank-line boundaries and clamps offsets',()=>{
 const text='First.\n\nSecond.\n\nThird.';
 assert.equal(paragraphNumberAt(text,0),1);
 assert.equal(paragraphNumberAt(text,text.indexOf('Second')),2);
 assert.equal(paragraphNumberAt(text,text.indexOf('Third')),3);
 assert.equal(paragraphNumberAt(text,text.length+10),3);
});
