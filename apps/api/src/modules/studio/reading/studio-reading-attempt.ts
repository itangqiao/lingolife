import {BadRequestException,ConflictException,NotFoundException} from '@nestjs/common';
import {Prisma,type PrismaClient} from '@prisma/client';
import {reviewStudioCandidate,readingWordCount} from './studio-reading-candidate';
import type {CreationLevel} from '../catalog/studio-library-snapshot';
import {gradeExercise} from '../interactive/studio-exercise';
import {parseReadingAttempt,matchesReadingAttempt,estimatedWpm} from './studio-reading-attempt-rules';
async function publishedReading(db:PrismaClient,documentId:string){
 const row=await db.studioReadingPublication.findUnique({where:{documentId}});
 if(!row)throw new NotFoundException('已发布阅读材料不存在');
 const report=reviewStudioCandidate(JSON.stringify(row.candidate),'reading',row.level as CreationLevel);
 if(!report.candidate)throw new ConflictException('阅读版本内容无效');
 return report.candidate;
}
export async function saveReadingAttempt(db:PrismaClient,documentId:string,raw:unknown){
 let input;try{input=parseReadingAttempt(raw)}catch(e){throw new BadRequestException(e instanceof Error?e.message:'答题参数无效')}
 const candidate=await publishedReading(db,documentId),grade=gradeExercise(candidate,input.answers),wordCount=readingWordCount(candidate);
 const check=(row:{id:string;documentId:string;answers:number[];activeSeconds:number|null;lookupClicks:number|null;wordCount:number;createdAt:Date})=>{
  if(!matchesReadingAttempt(row,documentId,input))throw new ConflictException('答题标识已用于不同版本或记录');
  return {...grade,id:row.id,createdAt:row.createdAt,mainIdea:candidate.mainIdea,activeSeconds:row.activeSeconds,lookupClicks:row.lookupClicks,wordCount:row.wordCount,wpm:estimatedWpm(row.wordCount,row.activeSeconds)};
 };
 const previous=await db.studioReadingAttempt.findUnique({where:{id:input.id}});
 if(previous)return check(previous);
 try{return check(await db.studioReadingAttempt.create({data:{...input,documentId,wordCount,correct:grade.correct,total:grade.total}}))}
 catch(e){if(e instanceof Prisma.PrismaClientKnownRequestError&&e.code==='P2002'){const prior=await db.studioReadingAttempt.findUnique({where:{id:input.id}});if(prior)return check(prior)}throw e}
}
export async function readingAttemptHistory(db:PrismaClient,documentId:string){
 await publishedReading(db,documentId);
 const where={documentId};
 const [recent,summary]=await db.$transaction([
  db.studioReadingAttempt.findMany({where,orderBy:[{createdAt:'desc'},{id:'desc'}],take:20,select:{id:true,correct:true,total:true,activeSeconds:true,lookupClicks:true,wordCount:true,createdAt:true}}),
  db.studioReadingAttempt.aggregate({where,_count:{_all:true},_max:{correct:true},_sum:{correct:true,total:true,activeSeconds:true,lookupClicks:true}})
 ]);
 return {recent:recent.map(r=>({...r,wpm:estimatedWpm(r.wordCount,r.activeSeconds)})),count:summary._count._all,best:summary._max.correct,correct:summary._sum.correct??0,total:summary._sum.total??0,activeSeconds:summary._sum.activeSeconds,lookupClicks:summary._sum.lookupClicks};
}
