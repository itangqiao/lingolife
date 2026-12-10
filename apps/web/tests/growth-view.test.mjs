import test from 'node:test';
import assert from 'node:assert/strict';
import {growthViews,growthViewForHash,visitGrowthView,needsReadingGrowth} from '../src/growth-view.ts';
test('existing deep links reveal their corresponding growth view',()=>{
 assert.equal(growthViewForHash('#learning-roadmap'),'overview');assert.equal(growthViewForHash('#vocabulary-ability'),'map');assert.equal(growthViewForHash('#daily-learning-review'),'review');assert.equal(growthViewForHash('#weekly-learning-review'),'review');
});
test('all view anchors round trip and unknown hashes return overview',()=>{
 for(const v of growthViews)assert.equal(growthViewForHash(v.hash),v.id);
 assert.equal(growthViewForHash(''),'overview');assert.equal(growthViewForHash('#unknown'),'overview');assert.equal(new Set(growthViews.map(v=>v.hash)).size,growthViews.length);
});

test('first visits mount only requested panes and revisiting retains the same state',()=>{
 const first=['map'];const next=visitGrowthView(first,'review');assert.deepEqual(next,['map','review']);assert.deepEqual(first,['map']);assert.equal(visitGrowthView(next,'map'),next);
});
test('map-only deep links defer reading, while dependent views request reading evidence',()=>{
 assert.equal(needsReadingGrowth(growthViewForHash('#vocabulary-ability')),false);
 for(const view of ['overview','review','trend','reading'])assert.equal(needsReadingGrowth(view),true);
});
