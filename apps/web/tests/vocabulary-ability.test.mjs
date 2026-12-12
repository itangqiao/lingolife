import test from 'node:test';
import assert from 'node:assert/strict';
import {frequencyGaps,nextFrequencyGap,themeGaps,coveragePercent} from '../src/features/vocabulary/model/vocabulary-ability.ts';
import {posMasteryMatrix,filterPos} from '../src/features/wordbooks/model/bank-overview.ts';
const band=(n,extra={})=>({band:n,start:(n-1)*1000+1,end:n*1000,total:1000,known:100,ready:0,due:0,cooling:0,missingMeaning:0,unrecorded:0,unranked:0,...extra});
test('frequency gap: due first, then high-frequency ready, then material gaps',()=>{
 const a=band(1,{ready:20}),b=band(2,{due:5});
 assert.equal(nextFrequencyGap([b,a]).band.band,2);
 assert.equal(nextFrequencyGap([band(3,{ready:100}),a]).band.band,1);
 assert.equal(nextFrequencyGap([band(1,{unrecorded:10})]).reason,'fill');
 assert.equal(nextFrequencyGap([band(1,{cooling:3})]),null);
 assert.deepEqual(frequencyGaps([band(2),band(1),band(3,{total:0,unranked:1000})]).map(b=>b.band),[1,2]);
});
test('theme gaps filter by CEFR and sort by remaining headwords',()=>{
 const themes=[{title:'A',levels:['A2','B1'],headwords:10,knownHeadwords:9,expressions:8,knownExpressions:2},{title:'B',levels:['B1'],headwords:10,knownHeadwords:2,expressions:4,knownExpressions:1}];
 assert.deepEqual(themeGaps(themes,'B1').map(t=>[t.title,t.headwordGap]),[['B',8],['A',1]]);
 assert.equal(themeGaps(themes,'A2')[0].expressionGap,6);
 assert.equal(themeGaps(themes,'C2').length,0);
 assert.equal(coveragePercent(1,3),33.3);
 assert.equal(coveragePercent(0,0),null);
});
test('POS matrix deduplicates word IDs and preserves multi-POS and missing labels',()=>{
 const words=[{id:'1',part:'n.; v.',mastery:'NEW'},{id:'2',part:'noun',mastery:'ACTIVE'},{id:'3',part:'',mastery:'PASSIVE'},{id:'4',part:'unrecognized',mastery:'LEARNING'},{id:'5',part:'v.',mastery:'UNKNOWN'}];
 const matrix=posMasteryMatrix([...words,words[0]]);
 const noun=matrix.find(r=>r.id==='noun'),verb=matrix.find(r=>r.id==='verb');
 assert.deepEqual([noun.NEW,noun.ACTIVE,noun.total],[1,1,2]);
 assert.deepEqual([verb.NEW,verb.unavailable,verb.total],[1,1,2]);
 assert.equal(matrix.find(r=>r.id==='missing').PASSIVE,1);
 assert.equal(matrix.find(r=>r.id==='other').LEARNING,1);
 assert.equal(filterPos(words,'noun').filter(w=>w.mastery==='NEW').length,noun.NEW);
});
