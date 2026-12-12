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

test('registry distinguishes partial Reading Lab lifecycle from code-managed training gaps',()=>{
 const reading=studioAssetRegistry.find(row=>row.id==='reading-lab-fixed');
 const training=studioAssetRegistry.find(row=>row.id==='fixed-training');
 const cmsReading=studioAssetRegistry.find(row=>row.id==='cms-reading');
 assert.equal(reading?.status,'partially-managed');
 assert.equal(reading?.storage,'mixed');
 assert.ok(reading?.sourceFiles.includes('apps/api/src/modules/studio/reading/studio-reading-lab.ts'));
 assert.ok(reading?.currentCapabilities.some(c=>c.includes('独立新增教材')));
 assert.ok(reading?.gaps.some(g=>g.includes('批量内容导入')));
 assert.equal(reading?.priority,'P0');
 assert.ok(reading?.sourceFiles.includes('apps/api/src/modules/reading/materials/reading-lab-content.ts'));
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
 assert.ok(reading?.databaseModels.includes('StudioReadingPublication'));
 assert.ok(!reading?.databaseModels.includes('ReadingLabSession'));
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
 assert.ok(reading?.sourceFiles.includes('apps/api/src/modules/reading/plans/adaptive-reading-content.ts'));
 assert.ok(reading?.relatedHistoryModels?.includes('CoreReadingSignal'));
 assert.ok(life?.countSources?.some(source=>source.id==='transferQuestions'));
});


test('media registry count source resolves to filesystem inventory and AI candidates remain browser-local',()=>{
 const media=studioAssetRegistry.find(row=>row.id==='media-files');
 const ai=studioAssetRegistry.find(row=>row.id==='ai-candidate-library');
 assert.ok(media?.countSources?.some(source=>source.collection==='media'&&source.id==='storyMediaFiles'));
 assert.equal(ai?.status,'local-only');
 assert.ok(ai?.sourceFiles.includes('apps/web/src/features/studio/catalog/studio-library.ts'));
});

test('interactive directory and world event editor are partial management, not runtime publication completion',()=>{
 const interactive=studioAssetRegistry.find(row=>row.id==='story-interactive');
 assert.equal(interactive?.status,'partially-managed');
 assert.equal(interactive?.priority,'P0');
 assert.ok(interactive?.databaseModels.includes('StudioInteractiveAssetRevision'));
 assert.ok(interactive?.currentCapabilities.some(c=>c.includes('六类内容分页')));
 assert.ok(interactive?.gaps.some(g=>g.includes('学习端消费者')));
 assert.ok(interactive?.gaps.some(g=>g.includes('其他五类')));
});
