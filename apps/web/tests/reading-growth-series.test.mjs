import test from 'node:test';
import assert from 'node:assert/strict';
import {readingTimeline,metricGeometry} from '../src/features/progress/model/reading-growth-series.ts';
const sample=(id,day,extra={})=>({id,level:'B1',strategy:'full',startedAt:`2026-12-${day}T00:00:00Z`,headwordsAtStart:2000,vocabularyMethod:'lexical-v1',exactCoverage:80,wpm:100,correct:2,total:4,...extra});
test('actual dates, missing snapshots and negative changes remain visible',()=>{
 const rows=readingTimeline([sample('c','10',{headwordsAtStart:1900}),sample('a','01'),sample('b','02',{headwordsAtStart:null}),sample('d','03',{level:'B2'}),sample('e','04',{strategy:'skim'})],[],'B1','full');
 assert.deepEqual(rows.map(r=>r.id),['a','b','c']);
 const chart=metricGeometry(rows,'headwords');assert.equal(chart.delta,-100);assert.equal(chart.segments.length,0);assert.equal(chart.dots.length,2);
 const coverage=metricGeometry(rows,'coverage');assert.equal(coverage.max,100);assert.equal(coverage.segments.length,1);assert.ok(coverage.dots[1].x<100);
});
test('timed scan is isolated from legacy scan and whole-text WPM',()=>{
 const rows=[sample('a','01',{strategy:'scan'}),sample('b','02',{strategy:'scan'}),sample('c','03',{strategy:'scan'})];
 const scans=[{id:'b',level:'B1',meanSeconds:12.5,correct:0,total:2},{id:'c',level:'B2',meanSeconds:10,correct:1,total:2}];
 const timed=readingTimeline(rows,scans,'B1','scan-timed');assert.deepEqual(timed.map(r=>r.id),['b']);assert.equal(timed[0].values.wpm,null);assert.equal(timed[0].values.scanAccuracy,0);assert.equal(metricGeometry(timed,'scanSeconds').last,12.5);
 assert.deepEqual(readingTimeline(rows,scans,'B1','scan-legacy').map(r=>r.id),['a','c']);
});
test('empty and zero samples do not create fabricated lines or deltas',()=>{
 assert.equal(metricGeometry([],'headwords').last,null);
 const rows=readingTimeline([sample('a','01',{headwordsAtStart:0,correct:0}),sample('a','01'),sample('bad','xx')],[],'B1','full');
 const chart=metricGeometry(rows,'headwords');assert.equal(chart.dots[0].x,172);assert.equal(chart.last,0);assert.equal(chart.delta,null);
});
