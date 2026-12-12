import assert from 'node:assert/strict';
import test from 'node:test';
import { analyzeCoverage, wordEvidence } from '../vocabulary/words/vocabulary-milestones';
import { normalizeRadarTargets, rankRadar, radarProjection, radarContexts, radarDigest } from './reading-radar';
test('radar ranks repeated article words first and breaks ties by exact corpus rank',()=>{
 const rows=[{token:'trade',count:4},{token:'cost',count:2},{token:'price',count:2},{token:'other',count:2}];
 assert.deepEqual(rankRadar(rows,new Map([['price',50],['cost',100]])).map(r=>r.token),['trade','price','cost','other']);
 assert.deepEqual(normalizeRadarTargets([' Trade ','trade','cost']),['cost','trade']);
 assert.throws(()=>normalizeRadarTargets(['two words']));
});
test('projection counts exact unknown occurrences once; mapped known and exact known are separate',()=>{
 const evidence=wordEvidence([{normalized:'go',mastery:'PASSIVE',meaning:'去'},{normalized:'work',mastery:'NEW',meaning:'工作'}]);
 const coverage=analyzeCoverage('go went work work cost',evidence,new Map([['went','go']]),100);
 assert.equal(coverage.exactKnown,1);assert.equal(coverage.mappedKnown,1);
 const selected=coverage.unknown.filter(x=>x.token==='work');
 assert.deepEqual(radarProjection(coverage,selected),{gain:2,baselinePercent:40,projectedPercent:80,exactProjectedPercent:60});
 assert.throws(()=>radarProjection(coverage,[{count:4}]));
});
test('source context preserves original text and offsets without matching substrings',()=>{
 const text='Trade trading. TRADE and cost. Trade.';
 const rows=radarContexts(text,new Set(['trade','cost']));
 assert.equal(rows.get('trade')?.count,3);assert.equal(rows.get('trade')?.offset,0);
 assert.equal(rows.get('cost')?.offset,text.indexOf('cost'));
 assert.ok(rows.get('trade')?.context.includes('Trade trading.'));
 assert.equal(radarDigest(text),radarDigest(text));assert.notEqual(radarDigest(text),radarDigest(text+'!'));
});
