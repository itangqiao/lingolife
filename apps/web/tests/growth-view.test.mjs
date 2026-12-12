import test from 'node:test';
import assert from 'node:assert/strict';
import {growthViews,growthViewForHash,visitGrowthView,needsReadingGrowth} from '../src/features/progress/model/growth-view.ts';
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

import {readFileSync} from 'node:fs';
test('growth and reading retries are independently guarded in the dashboard',()=>{
 const source=readFileSync(new URL('../src/features/progress/components/VocabularyMilestones.vue',import.meta.url),'utf8');
 assert.match(source,/:disabled="busy" @click="refreshBoard"/);
 assert.match(source,/:disabled="busy" @click="refreshGrowth">重试词汇统计/);
 assert.match(source,/:disabled="readingBusy" @click="refreshReading">重试阅读分析/);
 assert.match(source,/if\(busy\.value\|\|disposed\)return/);
 assert.match(source,/if\(readingBusy\.value\|\|disposed\)return/);
});

import {progressTabs,progressTabFor,growthSectionFor,embeddedGrowthView,legacyGrowthLocation} from '../src/features/progress/model/progress-view.ts';
test('unified primary navigation and old growth anchors preserve destination',()=>{
 assert.equal(progressTabs.length,6);
 for(const v of growthViews){const query=legacyGrowthLocation({},v.hash);assert.equal(embeddedGrowthView(progressTabFor(query,v.hash),growthSectionFor(query,v.hash)),v.id)}
 assert.equal(progressTabFor({},'#vocabulary-transfer'),'growth');assert.equal(growthSectionFor({},'#vocabulary-transfer'),'recurrence');
 assert.equal(progressTabFor({tab:'activity'},''),'review');assert.equal(growthSectionFor({tab:'recurrence'},''),'recurrence');assert.equal(progressTabFor({tab:'backup'},''),'backup');
 assert.equal(embeddedGrowthView('overview','overview'),null);assert.equal(embeddedGrowthView('growth','recurrence'),null);
});
