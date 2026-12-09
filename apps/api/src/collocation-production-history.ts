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
export const productionCategories=['grammar','collocation','word-choice','spelling','punctuation','clarity'] as const;
export type ProductionCategory=typeof productionCategories[number];
export type ProductionHistoryFilter={category?:ProductionCategory;pending?:boolean};
export function productionHistoryWhere(scope:Prisma.WordSenseCollocationQuizWhereInput,filter:ProductionHistoryFilter):Prisma.WordSenseCollocationQuizWhereInput{
  const conditions:Prisma.WordSenseCollocationQuizWhereInput[]=[scope];
  if(filter.category)conditions.push({productionFeedback:{is:{feedback:{path:['issues'],array_contains:[{category:filter.category}]}}}});
  if(filter.pending)conditions.push({productionFeedback:{is:{revision:{is:null}}}});
  return {AND:conditions};
}
export async function readProductionHistory(db:PrismaClient,wordId:string|undefined,senseId:string|undefined,page:number,filter:ProductionHistoryFilter={},bankId?:string){
  return db.$transaction(async tx=>{
    if(senseId&&!await tx.wordSense.findFirst({where:{id:senseId,...(wordId?{wordId}:{})},select:{id:true}}))throw new NotFoundException('义项不存在');
    if(bankId&&!await tx.bank.findUnique({where:{id:bankId},select:{id:true}}))throw new NotFoundException('词库不存在');
    const scope:Prisma.WordSenseCollocationQuizWhereInput={mode:'production',answeredAt:{not:null},response:{not:null},collocation:{...(senseId?{senseId}:{}),...(bankId?{sense:{word:{banks:{some:{bankId}}}}}:{})}};
    const where=productionHistoryWhere(scope,filter);
    const [total,rows,all,reviewed,pending,counts]=await Promise.all([
      tx.wordSenseCollocationQuiz.count({where}),
      tx.wordSenseCollocationQuiz.findMany({where,orderBy:[{answeredAt:'desc'},{id:'desc'}],skip:(page-1)*20,take:20,select:{id:true,phrase:true,meaning:true,response:true,correct:true,answeredAt:true,collocationVersion:true,collocationFingerprint:true,senseFingerprint:true,collocation:{select:{version:true,fingerprint:true,archivedAt:true,sense:{select:{fingerprint:true,archivedAt:true,word:{select:{text:true}}}}}},productionFeedback:{select:{provider:true,feedback:true,createdAt:true,revision:true}}}}),
      tx.wordSenseCollocationQuiz.count({where:scope}),
      tx.wordSenseCollocationQuiz.count({where:{AND:[scope,{productionFeedback:{isNot:null}}]}}),
      tx.wordSenseCollocationQuiz.count({where:productionHistoryWhere(scope,{pending:true})}),
      Promise.all(productionCategories.map(async category=>({category,attempts:await tx.wordSenseCollocationQuiz.count({where:productionHistoryWhere(scope,{category})}),pending:await tx.wordSenseCollocationQuiz.count({where:productionHistoryWhere(scope,{category,pending:true})})})))
    ]);
    return {page,total,pageSize:20,summary:{all,reviewed,pending,categories:counts},items:rows.map(({collocation,collocationVersion,collocationFingerprint,senseFingerprint,...row})=>({...row,word:collocation.sense.word.text,historical:collocationVersion!==collocation.version||collocationFingerprint!==collocation.fingerprint||senseFingerprint!==collocation.sense.fingerprint,archived:!!collocation.archivedAt||!!collocation.sense.archivedAt}))};
  },{isolationLevel:Prisma.TransactionIsolationLevel.RepeatableRead});
}
