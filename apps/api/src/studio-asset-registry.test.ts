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
  database:new Set(['banks','bankWords','words','lexemes','lexemeSenses','wordSenses','examples','collocations','families','familyMembers','pronunciations','storyChapters','storyRevisions','roleScenarios','characters','worldEvents','places','activities','actions','listening','readingDocuments','studioReadings','exerciseRevisions','storyAssets','mediaMetadata','cardBatches','personalSentences','profileSources','profiles','frequencies','corpusCollocations','dictionarySnapshots','dictionaryReferences','collocationRevisions','storySeasons','storyVolumes','storyRevisionTargets','librarySnapshots']),
  fixedContent:new Set(['readingPassages','readingQuestions','topicUnits','spiralCafeUnits','lifeEvents','formationLessons','transferRules','topicItems','topicReadingParagraphs','topicArgumentQuestions','coreReadingUnits','adaptiveReadingUnits','widerLevelUnits','transferRuleQuestions','examCompositionTasks']),
  fixedTraining:new Set(['phonetics','flow','shadowing','grammar','reading']),
  filesystem:new Set(['storyMediaFiles','storyMediaImages','storyMediaGifs','storyMediaVideos','storyMediaAudio','storyMediaSubtitles']),
  frontendStatic:new Set(['challengeModules','challengeQuestions','caseFiles','journeyScenes','spatialStages','explorationLevels','explorationSites','explorationClues','nightScenes','nightChoices','nightCharacters','greyhavenIllustrations']),
  browserLocal:new Set(['creationSessions','candidateAssets'])
 };
 for(const row of studioAssetRegistry)for(const source of row.countSources??[])assert.ok(valid[source.collection].has(source.id),row.id+': '+source.collection+'/'+source.id);
});


test('static games and browser candidates retain their own progress boundaries',()=>{
 const games=studioAssetRegistry.find(row=>row.id==='scenario-games');
 const ai=studioAssetRegistry.find(row=>row.id==='ai-candidate-library');
 const media=studioAssetRegistry.find(row=>row.id==='media-files');
 assert.ok(games?.sourceFiles.includes('apps/web/src/case-content.ts'));
 assert.ok(games?.relatedHistoryModels?.includes('LearningJourney'));
 assert.ok(games?.relatedHistoryModels?.some(key=>key.includes('greyhaven-night:v2')));
 assert.ok(ai?.countSources?.some(source=>source.collection==='browserLocal'&&source.id==='candidateAssets'));
 assert.ok(media?.countSources?.some(source=>source.collection==='filesystem'&&source.id==='storyMediaFiles'));
});
