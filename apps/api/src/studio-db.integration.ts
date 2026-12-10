// Synthetic fixtures on a disposable, migrated PostgreSQL database only.
// In CI this runs after the other integration suites; no learner database is accessed.
import 'reflect-metadata';
import assert from 'node:assert/strict';
import {randomUUID} from 'node:crypto';
import {PrismaClient,Prisma} from '@prisma/client';
import {studioHealth,healthDetail,healthRules} from './studio-health';
import {studioCoverage} from './studio-coverage';
import {studioUsage} from './studio-usage';
import {studioQuality} from './studio-quality';
import {studioSearch} from './studio-search';
import {studioRelations} from './studio-relations';
import {studioEfficiency} from './studio-efficiency';
import {previewGovernance,executeGovernance,governanceHistory} from './studio-governance';
import {lifecycleCatalog,lifecycleDetail,transitionStoryReview} from './studio-lifecycle';
import {productionSuggestions,adoptProductionTasks,listProductionTasks,changeProductionTask} from './studio-production';
import {StoryCmsController} from './story-cms';
import type {Database} from './routes';
import {mkdir,mkdtemp,writeFile,rm} from 'node:fs/promises';
import {resolve,basename,join} from 'node:path';
import {attachStoryOutput} from './studio-production-output';

function verifyIsolation(){
 const raw=process.env.DATABASE_URL;
 if(process.env.STUDIO_DB_VERIFY!=='1'||!raw)throw Error('Set STUDIO_DB_VERIFY=1 only for a disposable database.');
 const url=new URL(raw),name=decodeURIComponent(url.pathname.slice(1));
 const loopback=['localhost','127.0.0.1','[::1]'].includes(url.hostname);
 const ci=process.env.GITHUB_ACTIONS==='true'&&process.env.CI==='true'&&name==='lingolife'&&url.port==='5432';
 if(!loopback||(!ci&&!name.endsWith('_test')))throw Error('Studio verification requires the isolated CI database or a local disposable database ending in _test.');
}
async function verify(){
 verifyIsolation();
 const db=new PrismaClient();
 try{
  assert.equal(await db.studioGovernanceBatch.count(),0,'Use a fresh isolated governance database.');
  assert.equal(await db.studioProductionTask.count(),0,'Use a fresh isolated production database.');
  const prefix='000-studio-fixture-'+randomUUID(),wordText='zzstudiofixture'+randomUUID().replace(/-/g,'');
  const bank=await db.bank.create({data:{id:prefix+'-bank',name:prefix,nameKey:prefix}});
  const word=await db.word.create({data:{id:prefix+'-word',text:wordText,normalized:wordText}});
  const other=await db.word.create({data:{id:prefix+'-other',text:wordText+'other',normalized:wordText+'other'}});
  const third=await db.word.create({data:{id:prefix+'-third',text:wordText+'third',normalized:wordText+'third'}});
  // SQL must execute against the migrated schema; an unavailable/unknown group is a failure here.
  for(const rule of healthRules()){
   const result=await healthDetail(db,rule.id,'1');
   assert.equal(result.rule.id,rule.id);
   assert.ok(result.total>=result.rows.length&&result.rows.length<=50,rule.id);
  }
  const health=await studioHealth(db);
  assert.deepEqual(health.rules.filter(r=>r.status!=='ok').map(r=>r.id),[],'health rule SQL failures');
  const unassigned=await healthDetail(db,'unassigned-word','1');
  assert.ok(unassigned.rows.some(r=>r.id===word.id),'fixture must appear in unassigned-word details');
  const coverage=await studioCoverage(db);
  assert.deepEqual(coverage.rows.filter(r=>r.status!=='ok').map(r=>r.id),[],'coverage SQL failures');
  const stories=coverage.rows.find(r=>r.id==='stories')?.counts;
  assert.ok(stories&&stories.A2+stories.B1+stories.B2>0,'seeded published stories');
  const usage=await studioUsage(db,'all');
  assert.deepEqual(usage.groups.filter(g=>g.status!=='ok').map(g=>g.domain),[],'usage SQL failures');
  assert.ok(usage.history&&usage.production,'history and production aggregation');
  const quality=await studioQuality(db);
  assert.deepEqual(quality.groups.filter(g=>g.status!=='ok').map(g=>g.domain),[],'quality SQL failures');
  const search=await studioSearch(db,{q:wordText,kind:'words'});
  assert.ok(search.groups.some(g=>g.items.some(r=>r.id===word.id)),'search fixture');
  const relations=await studioRelations(db,wordText);
  assert.equal(relations.word?.id,word.id);
  assert.ok(relations.gaps.some(g=>g.code==='unassigned'));
  console.log('Studio read-only reports, health details, search and relation queries passed');

  const assignment={action:'assign-bank',ids:[word.id],bankId:bank.id,note:'Isolated fixture assignment'};
  const preview=await previewGovernance(db,assignment);
  assert.equal(preview.eligible,1);
  const applied=await executeGovernance(db,{...assignment,token:preview.token,confirmed:true});
  assert.equal(applied.unchanged,false);
  const retry=await executeGovernance(db,{...assignment,token:preview.token,confirmed:true});
  assert.equal(retry.id,applied.id);assert.equal(retry.unchanged,true);
  assert.equal(await db.bankWord.count({where:{bankId:bank.id,wordId:word.id}}),1);
  const stale={action:'assign-bank',ids:[other.id,third.id],bankId:bank.id,note:'Stale batch fixture'};
  const stalePreview=await previewGovernance(db,stale);assert.equal(stalePreview.eligible,2);
  await db.bankWord.create({data:{bankId:bank.id,wordId:other.id}});
  await assert.rejects(()=>executeGovernance(db,{...stale,token:stalePreview.token,confirmed:true}),/状态已变化/);
  assert.equal(await db.bankWord.count({where:{bankId:bank.id,wordId:third.id}}),0,'stale batch must not partly apply');

  const seed=await db.storyRevision.findFirstOrThrow({where:{publishedAt:{not:null}},orderBy:{id:'asc'}});
  const newest=await db.storyRevision.findFirstOrThrow({where:{chapterId:seed.chapterId},orderBy:{version:'desc'}});
  const data={chapterId:seed.chapterId,zh:seed.zh,topic:seed.topic,words:seed.words,payload:seed.payload as Prisma.InputJsonValue};
  const historical=await db.storyRevision.create({data:{...data,id:prefix+'-history',version:newest.version+1,title:'Studio fixture historical draft'}});
  const latest=await db.storyRevision.create({data:{...data,id:prefix+'-latest',version:newest.version+2,title:'Studio fixture latest draft'}});
  const archive={action:'archive-history',ids:[historical.id],note:'Isolated archive fixture'};
  const archivePreview=await previewGovernance(db,archive);
  assert.equal(archivePreview.eligible,1);
  const protectedPreview=await previewGovernance(db,{...archive,ids:[latest.id,seed.id]});
  assert.equal(protectedPreview.eligible,0,'latest and published revisions protected');
  await assert.rejects(()=>executeGovernance(db,{...archive,ids:[latest.id,seed.id],token:protectedPreview.token,confirmed:true}),/不可处理/);
  await executeGovernance(db,{...archive,token:archivePreview.token,confirmed:true});
  assert.equal((await db.studioStoryReview.findUniqueOrThrow({where:{revisionId:historical.id}})).state,'archived');
  const restore={action:'restore-history',ids:[historical.id],note:'Isolated restore fixture'};
  const restorePreview=await previewGovernance(db,restore);assert.equal(restorePreview.eligible,1);
  await executeGovernance(db,{...restore,token:restorePreview.token,confirmed:true});
  assert.equal(await db.studioStoryReviewEvent.count({where:{revisionId:historical.id}}),2);
  assert.equal((await db.studioStoryReview.findUniqueOrThrow({where:{revisionId:historical.id}})).state,'draft');
  assert.equal((await db.storyRevision.findUniqueOrThrow({where:{id:seed.id}})).publishedAt?.toISOString(),seed.publishedAt?.toISOString());
  const history=await governanceHistory(db,'1');
  assert.equal(history.total,3,'assignment, archive and restore only');
  console.log('Governance preview, retry, stale batch and published-version protection passed');

  const review=await transitionStoryReview(db,seed.chapterId,{revisionId:latest.id,state:'in-review',expectedVersion:0,note:'Fixture review',confirmed:true});
  assert.equal(review.version,1);
  await assert.rejects(()=>transitionStoryReview(db,seed.chapterId,{revisionId:latest.id,state:'approved',expectedVersion:0,note:'Stale review',confirmed:true}),/状态已更新/);
  await transitionStoryReview(db,seed.chapterId,{revisionId:latest.id,state:'approved',expectedVersion:1,note:'Fixture approved',confirmed:true});
  const versions=await lifecycleDetail(db,seed.chapterId);
  assert.equal(versions.latestId,latest.id);
  assert.equal(versions.versions.find(r=>r.id===latest.id)?.status,'approved');
  assert.ok((await lifecycleCatalog(db)).items.some(r=>r.id===seed.chapterId&&r.latest.id===latest.id));
  const plan=await productionSuggestions(db);
  assert.ok(!plan.coverage.some(c=>c.detail==='扫描失败，未知'),'production suggestion sources available');
  const candidate=plan.suggestions.find(s=>s.kind==='review'&&s.target.extra===latest.id);
  assert.ok(candidate,'approved draft has a production suggestion');
  const adopt={ids:[candidate.id],confirmed:true};
  assert.equal((await adoptProductionTasks(db,adopt)).created,1);
  assert.equal((await adoptProductionTasks(db,adopt)).existing,1);
  await changeProductionTask(db,candidate.id,{state:'in-progress',note:'Fixture work',expectedVersion:1,confirmed:true});
  const link={revisionId:latest.id,note:'Fixture output',expectedVersion:2,confirmed:true};
  assert.equal((await attachStoryOutput(db,candidate.id,link)).unchanged,false);
  assert.equal((await attachStoryOutput(db,candidate.id,link)).unchanged,true);
  await assert.rejects(()=>changeProductionTask(db,candidate.id,{state:'done',note:'Stale task',expectedVersion:2,confirmed:true}),/任务已更新/);
  await changeProductionTask(db,candidate.id,{state:'done',note:'Fixture done',expectedVersion:3,confirmed:true});
  const tasks=await listProductionTasks(db,'done','1');
  assert.ok(tasks.items.some(t=>t.id===candidate.id&&t.storyOutputs.some(o=>o.revisionId===latest.id)));
  assert.equal(await db.studioProductionTaskEvent.count({where:{taskId:candidate.id}}),3);
  const efficiency=await studioEfficiency(db,'all');
  assert.equal(efficiency.completion.completed,1);assert.equal(efficiency.completion.currentlyDone,1);
  assert.equal(efficiency.cohort.linked,1);assert.equal(efficiency.cohort.published,0);
  assert.equal(efficiency.output.linkedVersions,1);assert.equal(efficiency.output.draftVersions,1);
  assert.ok(efficiency.reviewCycle.sample>=1);
  console.log('Review transitions, task events, output linkage and efficiency aggregation passed');
  // Exercise the actual CMS transaction methods against the isolated database and real catalog paths.
  const root=resolve(__dirname,'../../web/public/media/story');
  await mkdir(root,{recursive:true});
  const fixture=await mkdtemp(join(root,'studio-test-'));
  try{
  await writeFile(join(fixture,'a.png'),Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8/x8AAwMCAO+jRZkAAAAASUVORK5CYII=','base64'));
  await writeFile(join(fixture,'b.png'),Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8/x8AAwMCAO+jRZkAAAAASUVORK5CYII=','base64'));
  const a='/media/story/'+basename(fixture)+'/a.png',b='/media/story/'+basename(fixture)+'/b.png';
  assert.equal(await db.studioMediaOperation.count(),0);
  assert.equal(await db.studioMediaMetadata.count({where:{path:{in:[a,b]}}}),0);
  const cms=new StoryCmsController(db as Database);
  const batch=(versionA:number,versionB:number)=>({label:'Isolated media fixture',items:[{path:a,version:versionA,tags:['market'],note:'fixture a'},{path:b,version:versionB,tags:['city'],note:'fixture b'}]});
  await assert.rejects(()=>cms.executeMediaOperation(batch(0,1)),/素材已更新/);
  assert.equal(await db.studioMediaMetadata.count({where:{path:{in:[a,b]}}}),0,'first write must roll back when second item conflicts');
  assert.equal(await db.studioMediaOperation.count(),0,'failed operation must leave no history');
  const first=await cms.executeMediaOperation(batch(0,0));
  assert.equal(first.items.length,2);assert.ok(first.items.every(i=>i.beforeVersion===0&&i.afterVersion===1));
  assert.equal((await cms.mediaOperations())[0].id,first.id);
  await cms.undoMediaOperation(first.id);
  assert.ok((await db.studioMediaOperation.findUniqueOrThrow({where:{id:first.id}})).undoneAt);
  assert.deepEqual((await db.studioMediaMetadata.findUniqueOrThrow({where:{path:a}})).tags,[]);
  await assert.rejects(()=>cms.undoMediaOperation(first.id),/批次已撤销/);
  const second=await cms.executeMediaOperation(batch(2,2));
  await cms.saveMediaMetadata({path:b,version:3,tags:['newer'],note:'newer edit'});
  await assert.rejects(()=>cms.undoMediaOperation(second.id),/后续修改/);
  assert.equal((await db.studioMediaOperation.findUniqueOrThrow({where:{id:second.id}})).undoneAt,null,'failed undo must roll back claimed status');
  const unchanged=await db.studioMediaMetadata.findUniqueOrThrow({where:{path:a}});
  assert.equal(unchanged.version,3);assert.deepEqual(unchanged.tags,['market']);
  assert.deepEqual((await db.studioMediaMetadata.findUniqueOrThrow({where:{path:b}})).tags,['newer']);
  const concurrent=await Promise.allSettled([cms.executeMediaOperation({label:'Concurrent A',items:[{path:a,version:3,tags:['a'],note:''}]}),cms.executeMediaOperation({label:'Concurrent B',items:[{path:a,version:3,tags:['b'],note:''}]})]);
  assert.equal(concurrent.filter(r=>r.status==='fulfilled').length,1);
  assert.equal(concurrent.filter(r=>r.status==='rejected').length,1);
  assert.equal((await db.studioMediaMetadata.findUniqueOrThrow({where:{path:a}})).version,4);
  assert.equal(await db.studioMediaOperation.count(),3);
  console.log('Media batch rollback, persistent history, undo, stale undo and concurrent version protection passed');
  const backup={format:'lingolife-media-metadata',version:1,items:[{path:a,tags:['older'],note:'old'},{path:b,tags:['newer'],note:'newer edit'}]};
  const previewRestore=await cms.previewMediaRestore(backup);
  assert.equal(previewRestore.rows.find(r=>r.path===a)?.status,'conflict');
  assert.equal(previewRestore.rows.find(r=>r.path===b)?.status,'identical');
  await assert.rejects(()=>cms.restoreMediaMetadata({backup,confirmed:true}),/没有可恢复/);
  const missing='/media/story/'+basename(fixture)+'/c.png';
  await writeFile(join(fixture,'c.png'),'fixture');
  const restoreBackup={format:'lingolife-media-metadata',version:1,items:[{path:missing,tags:['restored'],note:'backup'}]};
  assert.equal((await cms.previewMediaRestore(restoreBackup)).rows[0].status,'ready');
  await cms.restoreMediaMetadata({backup:restoreBackup,confirmed:true});
  assert.deepEqual((await db.studioMediaMetadata.findUniqueOrThrow({where:{path:missing}})).tags,['restored']);
  await assert.rejects(()=>cms.restoreMediaMetadata({backup:restoreBackup,confirmed:true}),/没有可恢复/);
  }finally{await rm(fixture,{recursive:true,force:true})}
 }finally{await db.$disconnect()}
}
verify().catch(e=>{console.error(e);process.exitCode=1});
