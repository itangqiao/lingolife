import { BadRequestException, ConflictException } from '@nestjs/common';
import { Prisma, type PrismaClient } from '@prisma/client';
import type { PublishedLevel } from './story-content';
import { missionDay } from './story-missions';
type Db=PrismaClient|Prisma.TransactionClient;
type Lesson={title:string;topic:string;turns:{speaker:string;text:string}[];questions:{question:string;options:string[];correct:number;evidence:string;explanation:string}[]};
const decode=(content:unknown)=>content as Lesson;
async function findLesson(db:Db,level:PublishedLevel,id:string){
 const row=await db.storyListeningLesson.findUnique({where:{id},include:{revision:{include:{chapter:true}}}});
 if(!row||row.revision.chapter.level!==level||!row.revision.publishedAt)throw new BadRequestException('听力材料不可用');
 const index=row.revision.chapter.chapterIndex;
 if(index>0&&!await db.storyChapterCompletion.findUnique({where:{level_chapterIndex:{level,chapterIndex:index-1}}}))throw new BadRequestException('请先完成上一章');
 return row;
}
export function gradeListening(lesson:Lesson,answers:number[]){
 if(answers.length!==lesson.questions.length||answers.some((a,i)=>!Number.isInteger(a)||a<0||a>=lesson.questions[i].options.length))throw new BadRequestException('请完成所有听力题');
 return {correct:answers.filter((a,i)=>a===lesson.questions[i].correct).length,total:lesson.questions.length};
}
export async function listeningCatalog(db:Db,level:PublishedLevel,now=new Date()){
 const {start,end}=missionDay(now);
 const [rows,completions,attempts]=await Promise.all([
  db.storyListeningLesson.findMany({where:{revision:{publishedAt:{not:null},chapter:{level}}},include:{revision:{select:{chapterId:true,title:true,chapter:{select:{chapterIndex:true}}}}},orderBy:{revision:{chapter:{chapterIndex:'asc'}}}}),
  db.storyChapterCompletion.findMany({where:{level},select:{chapterIndex:true}}),
  db.storyListeningAttempt.findMany({where:{level},select:{lessonId:true,correct:true,total:true,createdAt:true},orderBy:{createdAt:'desc'}})
 ]);
 const done=new Set(completions.map(c=>c.chapterIndex));
 const items=rows.map(row=>{const c=decode(row.content),index=row.revision.chapter.chapterIndex,latest=attempts.find(a=>a.lessonId===row.id);return {id:row.id,revisionId:row.revisionId,chapterId:row.revision.chapterId,chapterTitle:row.revision.title,index,title:c.title,topic:c.topic,unlocked:index===0||done.has(index-1),questionCount:c.questions.length,latest:latest?{correct:latest.correct,total:latest.total,createdAt:latest.createdAt}:null}});
 return {items,today:attempts.filter(a=>a.createdAt>=start&&a.createdAt<end).length,completed:items.filter(i=>i.latest).length,total:items.length,attempts:attempts.length,correct:attempts.reduce((n,a)=>n+a.correct,0),questions:attempts.reduce((n,a)=>n+a.total,0),notice:'独立原创故事配套听力，关联原始发布版本；后续正文修订不改变原听力。使用浏览器英语语音合成，非真人录音或官方雅思试题。'};
}
export async function getListeningLesson(db:Db,level:PublishedLevel,id:string){
 const row=await findLesson(db,level,id),c=decode(row.content);
 return {id:row.id,revisionId:row.revisionId,title:c.title,topic:c.topic,turns:c.turns,questions:c.questions.map(({question,options})=>({question,options}))};
}
export async function submitListening(db:PrismaClient,level:PublishedLevel,lessonId:string,input:{id:string;answers:number[]}){
 try{return await db.$transaction(async tx=>{
  const row=await findLesson(tx,level,lessonId),c=decode(row.content),score=gradeListening(c,input.answers);
  const prior=await tx.storyListeningAttempt.findUnique({where:{id:input.id}});
  if(prior&&(prior.level!==level||prior.lessonId!==lessonId||JSON.stringify(prior.answers)!==JSON.stringify(input.answers)))throw new ConflictException('请求标识已使用');
  const saved=prior??await tx.storyListeningAttempt.create({data:{id:input.id,lessonId,level,answers:input.answers,...score}});
  return {id:saved.id,correct:saved.correct,total:saved.total,turns:c.turns,questions:c.questions.map((q,i)=>({...q,selected:input.answers[i]}))};
 },{isolationLevel:Prisma.TransactionIsolationLevel.Serializable})}catch(e){if(e instanceof Prisma.PrismaClientKnownRequestError&&['P2002','P2034'].includes(e.code))throw new ConflictException('提交冲突，请重试同一请求');throw e}
}
