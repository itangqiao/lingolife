import test from 'node:test';
import assert from 'node:assert/strict';
import {growthViews,growthViewForHash} from '../src/growth-view.ts';
test('existing deep links reveal their corresponding growth view',()=>{
 assert.equal(growthViewForHash('#learning-roadmap'),'overview');assert.equal(growthViewForHash('#vocabulary-ability'),'map');assert.equal(growthViewForHash('#daily-learning-review'),'review');assert.equal(growthViewForHash('#weekly-learning-review'),'review');
});
test('all view anchors round trip and unknown hashes return overview',()=>{
 for(const v of growthViews)assert.equal(growthViewForHash(v.hash),v.id);
 assert.equal(growthViewForHash(''),'overview');assert.equal(growthViewForHash('#unknown'),'overview');assert.equal(new Set(growthViews.map(v=>v.hash)).size,growthViews.length);
});
