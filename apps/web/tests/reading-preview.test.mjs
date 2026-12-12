import test from 'node:test';
import assert from 'node:assert/strict';
import {analyzeReadingPreview,previewProjection,previewPassage,MAX_PREVIEW_CHARS} from '../src/features/reading/model/reading-preview.ts';
const words=[{id:'1',text:'work',meaning:'工作',mastery:'PASSIVE'},{id:'2',text:'challenge',meaning:'挑战',mastery:'NEW'},{id:'3',text:"don't",meaning:'不要',mastery:'ACTIVE'}];
test('counts exact normalized word occurrences and keeps unassessed separate',()=>{
 const result=analyzeReadingPreview("Work, work! Challenge challenges. Don’t give up.",words);
 assert.equal(result.tokens,7);
 assert.deepEqual(result.counts,{known:3,recorded:1,unassessed:3});
 assert.equal(result.unique,6);
 assert.equal(result.exactPercent,42.9);
 assert.equal(result.candidates.find(r=>r.token==='challenges').state,'unassessed');
});
test('orders repeated unknown words and projects selected occurrences',()=>{
 const r=analyzeReadingPreview('Work challenge challenge zebra zebra zebra.',words);
 assert.deepEqual(r.candidates.map(x=>[x.token,x.count]),[['zebra',3],['challenge',2]]);
 assert.equal(previewProjection(r.tokens,r.counts.known,r.candidates.slice(0,1)),66.7);
 assert.equal(previewProjection(0,0,[]),0);
});
test('does not infer mastery from ambiguous duplicate records or phrases',()=>{
 const r=analyzeReadingPreview('work go home', [...words,{id:'4',text:'WORK',meaning:'工作',mastery:'NEW'},{id:'5',text:'go home',meaning:'回家',mastery:'ACTIVE'}]);
 assert.deepEqual(r.counts,{known:0,recorded:1,unassessed:2});
 assert.equal(r.candidates.find(x=>x.token==='work').word,null);
});
test('empty and oversized input',()=>{
 assert.equal(analyzeReadingPreview('123 中文!',words).tokens,0);
 assert.throws(()=>analyzeReadingPreview('x'.repeat(MAX_PREVIEW_CHARS+1),words),/30,000/);
});
test('passage preserves every character and aligns repeated gap offsets and states',()=>{
 const text='😀 Work, CHALLENGE!\n\nDon’t stop. challenge — co‑operate.';
 const r=analyzeReadingPreview(text,words);
 const parts=previewPassage(text,r.gaps);
 assert.equal(parts.map(p=>p.text).join(''),text);
 assert.deepEqual(r.gaps.map(g=>[g.token,g.state,text.slice(g.start,g.end)]),[
  ['challenge','recorded','CHALLENGE'],['stop','unassessed','stop'],['challenge','recorded','challenge'],['co-operate','unassessed','co‑operate']
 ]);
 assert.equal(r.gaps.length,r.counts.recorded+r.counts.unassessed);
 assert.equal(parts.filter(p=>p.gap?.token==='challenge').length,2);
 assert.equal(r.gaps[0].start,text.indexOf('CHALLENGE'));
});
test('no gap and no text produce intact plain passage or empty parts',()=>{
 assert.deepEqual(previewPassage('Work!',analyzeReadingPreview('Work!',words).gaps),[{text:'Work!',start:0,gap:null}]);
 assert.deepEqual(previewPassage('',[]),[]);
});
