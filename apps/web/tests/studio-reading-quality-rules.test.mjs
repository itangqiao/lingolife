import test from 'node:test';
import assert from 'node:assert/strict';
import {readingQuality,learnerFit,readingBands} from '../src/features/studio/reading/model/studio-reading-quality-rules.ts';
const paragraph=(word,n)=>Array(n).fill(word).join(' ')+'.';
test('quality uses explicit bounded metrics, independent of learner records',()=>{
 const good=readingQuality('A2',[paragraph('work',90),paragraph('travel',90)],[{text:'work',count:90},{text:'travel',count:90}],3);
 assert.equal(good.score,100);assert.equal(good.wordCount,180);assert.equal(good.sentenceCount,2);
 const bad=readingQuality('B1',['work.','work.'],[{text:'work',count:2},{text:'work',count:2},{text:'travel',count:0}],2);
 assert.ok(bad.score<50);assert.ok(bad.warnings.length>=4);
 assert.deepEqual(readingBands.C2,[700,1100]);
 const empty=readingQuality('A1',[],[],0);assert.equal(empty.score,0);assert.equal(empty.averageSentenceWords,null);
});
test('unrecorded, inferred and conflicting tokens stay separate from confirmed new words',()=>{
 const base={total:100,recognized:85,newTokens:5,inferredRecognized:0,inferredNew:0,unassessed:0,unrecorded:10,conflicting:0};
 assert.equal(learnerFit(base).status,'try-reading');
 const uncertain=learnerFit({...base,recognized:70,unrecorded:20,inferredNew:5});
 assert.equal(uncertain.status,'insufficient');assert.equal(uncertain.exactNewPercent,5);assert.equal(uncertain.uncertainPercent,25);
 assert.equal(learnerFit({...base,recognized:89,newTokens:11,unrecorded:0}).status,'preview');
 assert.equal(learnerFit({...base,total:0,recognized:0,newTokens:0,unrecorded:0}).exactNewPercent,null);
});
