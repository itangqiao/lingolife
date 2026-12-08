// Runs only on a newly migrated isolated database in CI.
import assert from 'node:assert/strict';
import { randomUUID } from 'node:crypto';
import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import 'reflect-metadata';
import { NestFactory } from '@nestjs/core';
import { ValidationPipe } from '@nestjs/common';
import { AppModule } from './module';
import { PrismaClient } from '@prisma/client';
import { importStoryBundle, validateBundle } from './story-import';
import { publishedRevision, previousOpening, storyBoard } from './story-store';
import { storyText, wordCount } from './story-content';
import { generateStoryChapter } from './story-generate';
import { importVocabularyProfiles } from './vocabulary-profile-import';
import { auditVocabularyProfile } from './vocabulary-profile';
import { auditLearnerDifficulty } from './learner-difficulty';
import { readAdaptivePlan } from './story-adaptive';
import { readSenseProgress } from './sense-progress';

async function verify(){
 if(process.env.STORY_DB_VERIFY!=='1')throw Error('Use an isolated test database and explicitly set STORY_DB_VERIFY=1.');
 const db=new PrismaClient();
 try{
  const bundle=validateBundle(JSON.parse(readFileSync(resolve(__dirname,'../../../packages/db/content/story-v1.json'),'utf8')));
  assert.equal(await db.storyChapter.count(),24);
  assert.equal(await db.storyRevision.count(),24);
  assert.equal(await db.storyRevisionTarget.count(),215);
  assert.equal(await db.lexeme.count(),98);
  assert.equal(await db.lexemeSense.count(),110);
  assert.equal(await db.storyAsset.count(),19);
  assert.equal(await db.storyChapterCompletion.count(),0,'Verification requires an empty isolated database');
  for(const c of bundle.chapters){
   const loaded=await publishedRevision(db,c.id);
   assert.equal(loaded.revisionId,c.id+':v1');
   assert.equal(storyText(loaded.chapter),storyText(c));
   assert.equal(wordCount(storyText(loaded.chapter)),wordCount(storyText(c)));
   assert.deepEqual(loaded.chapter.choices,c.choices);
   assert.deepEqual(loaded.chapter.recalls,c.recalls);
   assert.deepEqual(loaded.chapter.targets.map(t=>[t.text,t.meaning,t.kind,t.evidence]),c.targets.map(t=>[t.text,t.meaning,t.kind,t.evidence]));
  }
  for(const [level,count] of [['A2',12],['B1',6],['B2',6]] as const){
   const board=await storyBoard(db,level);
   assert.equal(board.chapters.length,count);
   assert.equal(board.chapters[0].status,'ready');
   assert.equal(board.chapters[1].status,'locked');
  }
  const repeated=await importStoryBundle(db,bundle,true);
  assert.ok(repeated.every(r=>r.action==='unchanged'));
  assert.equal(await db.storyRevision.count(),24);
  const changed=structuredClone(bundle.chapters[0]);
  changed.title+=' (editorial update)';
  const editedBundle={format:1,seasons:[],assets:[],chapters:[changed]};
  const result=await importStoryBundle(db,editedBundle,false);
  assert.equal(result[0].action,'draft');
  assert.equal((await publishedRevision(db,changed.id)).version,1);
  await db.storyChapterCompletion.create({data:{id:randomUUID(),level:'A2',chapterIndex:0,revisionId:'a2-01:v1',choice:0,correct:true,answer:'I need a job.',difficulty:'right'}});
  const published=await importStoryBundle(db,editedBundle,true);
  assert.equal(published[0].action,'published');
  assert.equal(published[0].version,2);
  assert.equal((await publishedRevision(db,changed.id)).version,2);
  const saved=await db.storyChapterCompletion.findUniqueOrThrow({where:{level_chapterIndex:{level:'A2',chapterIndex:0}}});
  assert.equal(saved.revisionId,'a2-01:v1');
  assert.equal((await publishedRevision(db,changed.id,saved.revisionId)).chapter.title,bundle.chapters[0].title);
  assert.equal(await previousOpening(db,'A2',1,saved),bundle.chapters[0].choices[0].nextOpening);
  const board=await storyBoard(db,'A2');
  assert.equal(board.chapters[0].status,'completed');
  assert.equal(board.chapters[1].status,'ready');
  console.log('Verified 24 seeded chapters, idempotent import, draft/publish separation and historical revision pinning.');
  // A deterministic provider fixture verifies the AI pipeline without consuming real model credits.
  const sample=structuredClone(bundle.chapters.find(c=>c.id==='a2-02')!);
  const before=await db.storyRevision.count();
  const preview=await generateStoryChapter(db,{level:'A2',provider:'codex',theme:'Workplace practice',personalize:false},async(provider,system,prompt)=>{
   assert.equal(provider,'codex');
   assert.ok(system.includes('JSON'));
   const p=JSON.parse(prompt);
   assert.equal(p.context.id,'a2-13');
   assert.equal(p.context.previous.length,2);
   assert.equal(p.context.previous[1].id,'a2-12');
   return JSON.stringify(sample);
  });
  assert.equal(preview.chapter.id,'a2-13');
  assert.equal(preview.expectedLatest,null);
  assert.ok(preview.report.reviews>=2);
  assert.equal(await db.storyRevision.count(),before);
  await assert.rejects(()=>generateStoryChapter(db,{level:'A2',provider:'api',theme:'',personalize:false},async()=>'{broken'));
  assert.equal(await db.storyRevision.count(),before);
  // The personal vocabulary sample is optional, bounded and not exported as raw learner answers.
  const testWord=await db.word.create({data:{text:'rent',normalized:'rent',meaning:'房租',mastery:'NEW'}});
  await db.vocabularyEncounter.create({data:{id:randomUUID(),wordId:testWord.id,kind:'story_recall_missed'}});
  try{
   const personalized=await generateStoryChapter(db,{level:'A2',provider:'api',theme:'',personalize:true},async(_provider,_system,prompt)=>{
    const p=JSON.parse(prompt);
    const rent=p.context.candidates.find((t:{text:string})=>t.text==='rent');
    assert.ok(rent.priority>=9);
    assert.ok(!prompt.includes(testWord.id));
    return JSON.stringify(sample);
   });
   assert.equal(personalized.report.personalized,true);
   assert.ok(personalized.report.coverage);
  }finally{await db.word.delete({where:{id:testWord.id}})}
  assert.equal(await db.storyRevision.count(),before);
  console.log('Verified AI generation context, optional recall ranking, invalid output rejection and read-only preview with deterministic model fixtures.');
  // Exercise the real CMS HTTP surface on loopback with the isolated database.
  process.env.LINGO_CMS_TOKEN=randomUUID()+randomUUID();
  const app=await NestFactory.create(AppModule,{logger:false});
  try{
   app.setGlobalPrefix('api');
   app.useGlobalPipes(new ValidationPipe({whitelist:true,forbidNonWhitelisted:true,transform:true}));
   await app.listen(0,'127.0.0.1');
   const base=await app.getUrl(),headers={'Content-Type':'application/json','X-Lingo-Cms-Token':process.env.LINGO_CMS_TOKEN!};
   assert.equal((await fetch(base+'/api/cms/story')).status,403);
   assert.equal((await fetch(base+'/api/cms/story/generate',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({level:'A2',provider:'api',theme:'',personalize:false})})).status,403);
   assert.equal((await fetch(base+'/api/cms/story',{headers:{'X-Lingo-Cms-Token':'wrong'}})).status,403);
   const catalog=await fetch(base+'/api/cms/story',{headers});
   assert.equal(catalog.status,200);
   const listed=await catalog.json() as {chapters:unknown[]};
   assert.equal(listed.chapters.length,24);
   const detail=await fetch(base+'/api/cms/story/chapter/a2-01',{headers});
   assert.equal(detail.status,200);
   const loaded=await detail.json() as {chapter:typeof changed;latestId:string};
   assert.equal(loaded.latestId,'a2-01:v2');
   loaded.chapter.title+=' (CMS edit)';
   const draftBundle={format:1,seasons:[],assets:[],chapters:[loaded.chapter]};
   const post=(path:string,body:unknown)=>fetch(base+'/api/cms/story'+path,{method:'POST',headers,body:JSON.stringify(body)});
   assert.equal((await post('/validate',draftBundle)).status,201);
   assert.equal((await post('/save',{bundle:draftBundle,expectedLatest:{'a2-01':'a2-01:v1'}})).status,409);
   assert.equal((await post('/save',{bundle:draftBundle,expectedLatest:{'a2-01':loaded.latestId}})).status,201);
   assert.equal((await publishedRevision(db,'a2-01')).version,2);
   assert.equal((await post('/chapter/a2-01/publish',{revisionId:'a2-01:v2'})).status,409);
   assert.equal((await post('/chapter/a2-01/publish',{revisionId:'a2-01:v3'})).status,201);
   assert.equal((await publishedRevision(db,'a2-01')).version,3);
   const historical=await fetch(base+'/api/story/a2-01');
   assert.equal(historical.status,200);
   assert.equal((await historical.json() as {revisionId:string}).revisionId,'a2-01:v1');
   assert.equal((await fetch(base+'/api/cms/story/dictionary?q=address',{headers})).status,200);
   console.log('Verified protected CMS HTTP routes, stale version rejection, draft publication and pinned learner history.');
   // Use synthetic test-only evidence; no assertion about a real dictionary's CEFR grading.
   const bankA=await db.bank.create({data:{name:'IELTS fixture',nameKey:'ielts fixture'}});
   const bankB=await db.bank.create({data:{name:'Graduate exam fixture',nameKey:'graduate exam fixture'}});
   const importBank=(id:string)=>fetch(base+'/api/banks/'+id+'/words',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({words:[{text:'charge',meaning:'个人释义：收费'}]})});
   assert.equal((await importBank(bankA.id)).status,201);
   assert.equal((await importBank(bankB.id)).status,201);
   const word=await db.word.findUniqueOrThrow({where:{normalized:'charge'},include:{banks:true}});
   assert.equal(word.lexemeKey,'charge');
   assert.equal(word.banks.length,2);
   const fresh=await db.lexeme.findUniqueOrThrow({where:{normalized:'charge'},include:{senses:true}});
   assert.equal(fresh.senses.length,0);
   const sense={lexemeKey:'charge',meaning:'测试义项：收费',cefr:'A2',evidence:'Synthetic fixture, not a real dictionary claim',source:'https://example.invalid/fixture',confirmed:true};
   assert.equal((await post('/dictionary/sense',{...sense,confirmed:false})).status,400);
   assert.equal((await post('/dictionary/sense',{...sense,source:'javascript:alert(1)'})).status,400);
   assert.equal((await post('/dictionary/sense',sense)).status,201);
   assert.equal((await post('/dictionary/sense',{...sense,meaning:'测试义项：指控',cefr:'C1'})).status,201);
   assert.equal((await post('/dictionary/sense',sense)).status,201);
   const checked=await db.lexeme.findUniqueOrThrow({where:{normalized:'charge'},include:{senses:true}});
   assert.equal(checked.senses.length,2);
   assert.ok(checked.senses.every(s=>s.reviewedAt));
   const filters=await fetch(base+'/api/cms/story/dictionary?bankId='+bankB.id+'&status=reviewed&level=C1',{headers});
   assert.equal(filters.status,200);
   const result=await filters.json() as {total:number;rows:{normalized:string}[]};
   assert.equal(result.total,1);
   assert.equal(result.rows[0].normalized,'charge');
   await db.appSetting.upsert({where:{id:1},create:{id:1,currentBankId:bankA.id},update:{currentBankId:bankA.id}});
   await generateStoryChapter(db,{level:'A2',provider:'api',theme:'',personalize:true},async(_provider,_system,prompt)=>{
    const p=JSON.parse(prompt),charge=p.context.candidates.filter((c:{text:string})=>c.text==='charge');
    assert.equal(charge.length,1);
    assert.equal(charge[0].meaning,sense.meaning);
    assert.ok(!prompt.includes('个人释义：收费'));
    return JSON.stringify(sample);
   });
   const unchanged=await db.word.findUniqueOrThrow({where:{id:word.id}});
   assert.equal(unchanged.mastery,'NEW');
   assert.equal(unchanged.meaning,'个人释义：收费');
   console.log('Verified shared bank lexeme links, independent sense levels, explicit evidence review, idempotent sense registration and eligible AI candidates.');
   const oldSenseCount=await db.lexemeSense.count();
   assert.equal((await importVocabularyProfiles(db)).total,9935);
   assert.equal(await db.vocabularyProfileSource.count(),2);
   assert.equal(await db.lexemeProfile.count(),9935);
   assert.equal(await db.lexemeSense.count(),oldSenseCount);
   assert.equal((await importVocabularyProfiles(db)).total,9935);
   assert.equal(await db.lexemeProfile.count(),9935);
   assert.equal(await db.lexemeSense.count(),oldSenseCount);
   const audit=await auditVocabularyProfile(db,storyText(bundle.chapters[0]),'A2');
   assert.equal(audit.available,true);
   assert.equal(audit.sources.length,2);
   assert.equal(audit.total,wordCount(storyText(bundle.chapters[0])));
   assert.equal(audit.total,audit.atOrBelow+audit.above+audit.ambiguous+audit.unlisted);
   assert.ok(audit.matched>0);
   const report=await post('/validate',{format:1,seasons:[],assets:[],chapters:[bundle.chapters[0]]});
   assert.equal(report.status,201);
   const reportJson=await report.json() as {profile:{available:boolean}};
   assert.equal(reportJson.profile.available,true);
   const catalogWithProfile=await fetch(base+'/api/cms/story/dictionary?profileLevel=A1&q=about',{headers});
   assert.equal(catalogWithProfile.status,200);
   const profileJson=await catalogWithProfile.json() as {profileSources:{id:string}[];rows:{normalized:string;profiles:{cefr:string}[]}[]};
   assert.equal(profileJson.profileSources.length,2);
   assert.ok(profileJson.rows.some(w=>w.normalized==='about'&&w.profiles.some(p=>p.cefr==='A1')));
   const afterProfile=await db.word.findUniqueOrThrow({where:{id:word.id}});
   assert.equal(afterProfile.mastery,'NEW');
   assert.equal(afterProfile.meaning,'个人释义：收费');
   console.log('Verified original profile import, repeat import, separate sense evidence, profile scan and CMS filters.');
   const masteryBefore=await db.word.findUniqueOrThrow({where:{id:word.id}});
   const learnerReport=await auditLearnerDifficulty(db,'The charge is clear. The charges are clear.');
   assert.equal(learnerReport.newTokens,1);
   assert.equal(learnerReport.inferredNew,1);
   assert.equal(learnerReport.total,8);
   assert.equal(learnerReport.total,learnerReport.recognized+learnerReport.newTokens+learnerReport.inferredRecognized+learnerReport.inferredNew+learnerReport.conflicting+learnerReport.unassessed);
   assert.equal((await db.word.findUniqueOrThrow({where:{id:word.id}})).mastery,masteryBefore.mastery);
   const enhancedReport=await post('/validate',{format:1,seasons:[],assets:[],chapters:[bundle.chapters[0]]});
   assert.equal(enhancedReport.status,201);
   const enhanced=await enhancedReport.json() as {learner:{total:number};profile:{exact:number;inferred:number;matched:number}};
   assert.equal(enhanced.learner.total,wordCount(storyText(bundle.chapters[0])));
   assert.equal(enhanced.profile.matched,enhanced.profile.exact+enhanced.profile.inferred);
   console.log('Verified personal lexical evidence and inferred forms with live database records.');
   const firstTarget=bundle.chapters[0].targets[0].text;
   const firstFeedback=await fetch(base+'/api/story/a2-01/encounter',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({revisionId:'a2-01:v1',target:firstTarget,kind:'story_recall_missed'})});
   assert.equal(firstFeedback.status,201);
   const feedbackResult=await firstFeedback.json() as {recorded:boolean};
   assert.equal(feedbackResult.recorded,true);
   const persisted=await db.storyTargetFeedback.findUniqueOrThrow({where:{revisionId_target:{revisionId:'a2-01:v1',target:firstTarget}}});
   assert.equal(persisted.recall,'missed');
   const adaptive=await readAdaptivePlan(db,'A2');
   assert.ok(adaptive.plan.recallCount>=1);
   assert.ok(adaptive.missedTerms.includes(firstTarget));
   const other=await readAdaptivePlan(db,'B1');
   assert.equal(other.plan.recallCount,0);
   const boardWithPlan=await fetch(base+'/api/story?level=A2');
   assert.equal(boardWithPlan.status,200);
   const adaptiveBoard=await boardWithPlan.json() as {adaptive:{level:string;recallCount:number}};
   assert.equal(adaptiveBoard.adaptive.level,'A2');
   assert.ok(adaptiveBoard.adaptive.recallCount>=1);
   console.log('Verified revision-scoped target feedback, level isolation and adaptive board delivery.');
   const sourceTarget=await db.storyRevisionTarget.findFirstOrThrow({where:{revisionId:'a2-01:v1',surface:firstTarget},include:{sense:true}});
   const alternate=await db.lexemeSense.create({data:{id:randomUUID(),lexemeKey:sourceTarget.sense.lexemeKey,meaning:'Synthetic alternate sense for isolation test'}});
   const senseEvidence=await readSenseProgress(db,[sourceTarget.senseId,alternate.id],{level:'A2'});
   assert.equal(senseEvidence.get(sourceTarget.senseId)?.status,'needs-review');
   assert.equal(senseEvidence.get(alternate.id)?.status,'unassessed');
   const queue=await fetch(base+'/api/story/senses?level=A2');
   assert.equal(queue.status,200);
   const queueJson=await queue.json() as {items:{senseId:string}[]};
   assert.ok(queueJson.items.some(item=>item.senseId===sourceTarget.senseId));
   assert.ok(!queueJson.items.some(item=>item.senseId===alternate.id));
   const knownAgain=await fetch(base+'/api/story/a2-01/encounter',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({revisionId:'a2-01:v1',target:firstTarget,kind:'story_recall_known'})});
   assert.equal(knownAgain.status,201);
   const updated=await readSenseProgress(db,[sourceTarget.senseId,alternate.id],{level:'A2'});
   assert.equal(updated.get(sourceTarget.senseId)?.status,'recalled');
   assert.equal(updated.get(alternate.id)?.status,'unassessed');
   const afterRecallQueue=await fetch(base+'/api/story/senses?level=A2');
   assert.equal(afterRecallQueue.status,200);
   assert.ok(!(await afterRecallQueue.json() as {items:{senseId:string}[]}).items.some(item=>item.senseId===sourceTarget.senseId));
   console.log('Verified actual sense identity isolation, missed-sense queue and recall update with live PostgreSQL.');





  }finally{await app.close();}
 }finally{await db.$disconnect()}
}
void verify().catch(e=>{console.error(e);process.exitCode=1});
