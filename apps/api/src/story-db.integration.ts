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
  }finally{await app.close();}
 }finally{await db.$disconnect()}
}
void verify().catch(e=>{console.error(e);process.exitCode=1});
