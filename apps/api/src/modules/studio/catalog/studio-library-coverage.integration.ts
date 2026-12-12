import assert from 'node:assert/strict';
import {performance} from 'node:perf_hooks';
import {Prisma,type PrismaClient} from '@prisma/client';
import {coverageScaleFixture} from './studio-library-coverage-fixture';
import {readLibraryCoverageEvidence} from './studio-library-coverage';

/** Called only from the existing guarded disposable PostgreSQL integration suite. */
export async function verifyLibraryCoverageScale(db:PrismaClient,prefix:string){
 const {words,documents,tasks}=coverageScaleFixture(),planId=prefix+'-coverage-plan';
 const documentIds=documents.map(d=>prefix+'-'+d.documentId),taskIds=tasks.map(t=>prefix+'-'+t.id);
 const before=await Promise.all([db.studioReadingPublication.count(),db.studioBatchTask.count({where:{status:'succeeded',plan:{mode:'reading'}}}),db.readingLabSession.count()]);
 try{
  await db.$transaction(async tx=>{
   await tx.readingDocument.createMany({data:documents.map((d,i)=>({id:documentIds[i],name:d.documentId,text:d.paragraphs.join('\n\n')}))});
   await tx.studioReadingPublication.createMany({data:documents.map((d,i)=>({documentId:documentIds[i],assetId:prefix+'-'+d.assetId,digest:d.documentId,level:'A2',candidate:{format:1,mode:'reading',level:'A2',title:d.documentId,paragraphs:d.paragraphs,vocabulary:d.vocabulary.length?d.vocabulary.slice(0,20).map(v=>({...v,meaning:'fixture'})):[{text:words[9999].text,meaning:'fixture'}],mainIdea:'Synthetic coverage',questions:[{prompt:'First?',options:['a','b','c'],answer:0,explanation:'fixture'},{prompt:'Second?',options:['a','b','c'],answer:1,explanation:'fixture'}]}}))});
   await tx.studioBatchPlan.create({data:{id:planId,title:'Coverage scale fixture',provider:'fixture',mode:'reading',digest:planId}});
   await tx.studioBatchTask.createMany({data:tasks.map((t,i)=>({id:taskIds[i],planId,ordinal:i+1,level:'A2',title:t.id,prompt:'fixture',status:'succeeded',completedAt:new Date(),targets:t.targets as Prisma.InputJsonValue,coverage:t.coverage as Prisma.InputJsonValue}))});
  },{timeout:30000});
  const start=performance.now(),result=await readLibraryCoverageEvidence(db,words),elapsed=performance.now()-start;
  assert.ok(result.publicationCount>=641);
  assert.ok(result.assetCount>=320);
  assert.equal(result.taskCount,before[1]+320);
  assert.equal(result.publicationLimited,false);assert.equal(result.taskLimited,false);
  for(let i=0;i<words.length;i++)assert.deepEqual(result.metrics.get(words[i].id),{bodyAssets:i<9600?1:0,listedAssets:i<9600&&i%30<20?1:0,generated:i>=9600&&i<9920,matchable:true});
  assert.equal(await db.readingLabSession.count(),before[2]);
  console.log('PostgreSQL coverage scale: 10000 words, 320 assets, 641 revisions, 320 tasks, all metrics verified; scan '+elapsed.toFixed(1)+' ms');
 }finally{
  await db.$transaction(async tx=>{
   await tx.studioBatchTask.deleteMany({where:{id:{in:taskIds},planId}});
   await tx.studioBatchPlan.deleteMany({where:{id:planId}});
   await tx.studioReadingPublication.deleteMany({where:{documentId:{in:documentIds}}});
   await tx.readingDocument.deleteMany({where:{id:{in:documentIds}}});
  },{timeout:30000});
 }
 assert.equal(await db.studioReadingPublication.count(),before[0]);
 assert.equal(await db.studioBatchTask.count({where:{status:'succeeded',plan:{mode:'reading'}}}),before[1]);
 assert.equal(await db.readingLabSession.count(),before[2]);
}
