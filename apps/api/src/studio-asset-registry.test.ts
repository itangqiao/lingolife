import assert from 'node:assert/strict';
import test from 'node:test';
import {studioAssetRegistry,validateStudioAssetRegistry} from './studio-asset-registry';

test('asset registry covers each audited content family with a stable unique identity',()=>{
 const summary=validateStudioAssetRegistry();
 assert.ok(summary.total>=14);
 assert.equal(new Set(studioAssetRegistry.map(row=>row.id)).size,studioAssetRegistry.length);
 for(const row of studioAssetRegistry){
  assert.ok(row.sourceFiles.length||row.databaseModels.length,row.id);
  assert.ok(row.consumers.length,row.id);
  assert.ok(row.currentCapabilities.length,row.id);
  assert.ok(row.gaps.length,row.id);
  assert.ok(row.historyPolicy.length>20,row.id);
 }
});

test('fixed reading and training remain explicitly marked as code-managed P0 gaps',()=>{
 const reading=studioAssetRegistry.find(row=>row.id==='reading-lab-fixed');
 const training=studioAssetRegistry.find(row=>row.id==='fixed-training');
 const cmsReading=studioAssetRegistry.find(row=>row.id==='cms-reading');
 assert.equal(reading?.status,'code-managed');
 assert.equal(reading?.priority,'P0');
 assert.ok(reading?.sourceFiles.includes('apps/api/src/reading-lab-content.ts'));
 assert.equal(training?.status,'code-managed');
 assert.equal(training?.priority,'P0');
 assert.ok(training?.gaps.some(gap=>gap.includes('编辑')));
});

test('learning history is explicitly separated from editable content',()=>{
 const reading=studioAssetRegistry.find(row=>row.id==='reading-lab-fixed');
 const interactive=studioAssetRegistry.find(row=>row.id==='story-interactive');
 const training=studioAssetRegistry.find(row=>row.id==='fixed-training');
 const cmsReading=studioAssetRegistry.find(row=>row.id==='cms-reading');
 assert.match(reading?.historyPolicy??'',/旧会话/);
 assert.match(interactive?.historyPolicy??'',/学习历史/);
 assert.ok(reading?.relatedHistoryModels?.includes('ReadingLabSession'));
 assert.deepEqual(reading?.databaseModels,[]);
 assert.ok(training?.relatedHistoryModels?.includes('GrammarPathAttempt'));
 assert.ok(cmsReading?.relatedHistoryModels?.includes('StudioReadingAttempt'));
 assert.deepEqual(cmsReading?.databaseModels,['ReadingDocument','StudioReadingPublication']);
 assert.deepEqual(training?.databaseModels,[]);
 assert.ok(interactive?.relatedHistoryModels?.includes('StoryLifeAction'));
 assert.ok(!interactive?.databaseModels.includes('StoryLifeAction'));
});

test('registry rejects duplicate IDs and incomplete source declarations',()=>{
 assert.throws(()=>validateStudioAssetRegistry([studioAssetRegistry[0],studioAssetRegistry[0]]),/重复/);
 assert.throws(()=>validateStudioAssetRegistry([{...studioAssetRegistry[0],sourceFiles:[],databaseModels:[]}]),/来源/);
});

test('registry count sources resolve to explicit inventory collections',()=>{
 const valid={
  database:new Set(['banks','bankWords','words','lexemes','lexemeSenses','wordSenses','examples','collocations','families','familyMembers','pronunciations','storyChapters','storyRevisions','roleScenarios','characters','worldEvents','places','activities','actions','listening','readingDocuments','studioReadings','exerciseRevisions','storyAssets','mediaMetadata','cardBatches','personalSentences','profileSources','profiles','frequencies','corpusCollocations','dictionarySnapshots']),
  fixedContent:new Set(['readingPassages','readingQuestions','topicUnits','spiralCafeUnits','lifeEvents','formationLessons','transferRules','transferQuestions','coreReadingUnits','adaptiveReadingUnits','widerLevelUnits']),
  fixedTraining:new Set(['phonetics','flow','shadowing','grammar','reading']),
  media:new Set(['storyMediaFiles'])
 };
 for(const row of studioAssetRegistry)for(const source of row.countSources??[])assert.ok(valid[source.collection].has(source.id),row.id+': '+source.collection+'/'+source.id);
});


test('core, adaptive and wider-level curriculum sources are registered as content, not learning history',()=>{
 const reading=studioAssetRegistry.find(row=>row.id==='reading-extensions');
 const life=studioAssetRegistry.find(row=>row.id==='fixed-life-expression');
 assert.equal(reading?.status,'code-managed');
 assert.ok(reading?.sourceFiles.includes('apps/api/src/adaptive-reading-content.ts'));
 assert.ok(reading?.relatedHistoryModels?.includes('CoreReadingSignal'));
 assert.ok(life?.countSources?.some(source=>source.id==='transferQuestions'));
});


test('media registry count source resolves to filesystem inventory and AI candidates remain browser-local',()=>{
 const media=studioAssetRegistry.find(row=>row.id==='media-files');
 const ai=studioAssetRegistry.find(row=>row.id==='ai-candidate-library');
 assert.ok(media?.countSources?.some(source=>source.collection==='media'&&source.id==='storyMediaFiles'));
 assert.equal(ai?.status,'local-only');
 assert.ok(ai?.sourceFiles.includes('apps/web/src/studio-library.ts'));
});
