import { BadRequestException, ConflictException, NotFoundException } from '@nestjs/common';
import { Prisma, type PrismaClient } from '@prisma/client';
import { productionHit } from './collocation-quiz';
const normalized=(s:string)=>s.normalize('NFKC').trim().replace(/\s+/gu,' ').toLocaleLowerCase('en-US');
export function validateRevision(original:string,input:string){
  const response=input.trim();
  if(!response||response.length>2000||normalized(original)===normalized(response))throw new BadRequestException('请填写有实际修改的英文表达，最多 2000 字符');
  return response;
}
export async function saveProductionRevision(db:PrismaClient,id:string,input:string){
  return db.$transaction(async tx=>{
    await tx.$queryRaw`SELECT "quizId" FROM "WordSenseCollocationFeedback" WHERE "quizId" = ${id} FOR UPDATE`;
    const feedback=await tx.wordSenseCollocationFeedback.findUnique({where:{quizId:id},select:{quiz:{select:{mode:true,response:true,answeredAt:true,phrase:true}},revision:true}});
    if(!feedback||feedback.quiz.mode!=='production'||!feedback.quiz.response||!feedback.quiz.answeredAt)throw new NotFoundException('已检查的造句记录不存在');
    const response=validateRevision(feedback.quiz.response,input);
    if(feedback.revision){
      if(feedback.revision.response!==response)throw new ConflictException('本题已有改写记录，请查看已保存内容');
      return feedback.revision;
    }
    return tx.wordSenseCollocationRevision.create({data:{quizId:id,response,targetHit:productionHit(response,feedback.quiz.phrase)}});
  });
}
export async function readProductionRevision(db:PrismaClient,id:string){
  return {item:await db.wordSenseCollocationRevision.findUnique({where:{quizId:id}})};
}
export async function readProductionHistory(db:PrismaClient,wordId:string,senseId:string,page:number){
  return db.$transaction(async tx=>{
    const sense=await tx.wordSense.findFirst({where:{id:senseId,wordId},select:{fingerprint:true}});
    if(!sense)throw new NotFoundException('义项不存在');
    const where:Prisma.WordSenseCollocationQuizWhereInput={mode:'production',answeredAt:{not:null},response:{not:null},collocation:{senseId}};
    const [total,rows]=await Promise.all([
      tx.wordSenseCollocationQuiz.count({where}),
      tx.wordSenseCollocationQuiz.findMany({where,orderBy:[{answeredAt:'desc'},{id:'desc'}],skip:(page-1)*20,take:20,select:{id:true,phrase:true,meaning:true,response:true,correct:true,answeredAt:true,collocationVersion:true,collocationFingerprint:true,senseFingerprint:true,collocation:{select:{version:true,fingerprint:true,archivedAt:true}},productionFeedback:{select:{provider:true,feedback:true,createdAt:true,revision:true}}}})
    ]);
    return {page,total,pageSize:20,items:rows.map(({collocation,collocationVersion,collocationFingerprint,senseFingerprint,...row})=>({...row,historical:collocationVersion!==collocation.version||collocationFingerprint!==collocation.fingerprint||senseFingerprint!==sense.fingerprint,archived:!!collocation.archivedAt}))};
  },{isolationLevel:Prisma.TransactionIsolationLevel.RepeatableRead});
}
