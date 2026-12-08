// Runs only on a newly migrated isolated database in CI.
import assert from 'node:assert/strict';
import { randomUUID } from 'node:crypto';
import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { PrismaClient } from '@prisma/client';
import { importStoryBundle, validateBundle } from './story-import';
import { publishedRevision, previousOpening, storyBoard } from './story-store';
import { storyText, wordCount } from './story-content';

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
 }finally{await db.$disconnect()}
}
void verify().catch(e=>{console.error(e);process.exitCode=1});
