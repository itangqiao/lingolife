import {BadRequestException,Body,ConflictException,Controller,Get,NotFoundException,Post} from '@nestjs/common';
import {IsIn,IsInt,IsString,Max,MaxLength,Min} from 'class-validator';
import {randomUUID} from 'node:crypto';
import {Database} from '../../infrastructure/database';
import {drillModes,occurrenceGroups,matchedRule,recallQuestion,transferQuestion,publicDrill} from './error-drill';
import type {ErrorDrillAttempt} from '@prisma/client';
class NextDto{
 @IsString() @MaxLength(100) issueId!:string;
 @IsIn(drillModes) mode!:typeof drillModes[number];
}
class AnswerDto{
 @IsString() @MaxLength(150) id!:string;
 @IsInt() @Min(0) @Max(2) selected!:number;
}
const include={diagnostic:{select:{attemptId:true,attempt:{select:{response:true,title:true}}}}} as const;
const result=(row:ErrorDrillAttempt)=>({...publicDrill(row),selected:row.selected,answer:row.answer,correct:row.correct,explanation:row.explanation,example:row.example});
@Controller('register-rewrite/error-drills')
export class ErrorDrillController{
 constructor(private readonly db:Database){}
 @Get('catalog') async catalog(){
  const [issues,total,stats,first,latest]=await Promise.all([
   this.db.rewriteDiagnosticIssue.findMany({where:{status:'accepted'},include,orderBy:[{reviewedAt:'desc'},{id:'asc'}],take:500}),
   this.db.rewriteDiagnosticIssue.count({where:{status:'accepted'}}),
   this.db.errorDrillAttempt.groupBy({by:['mode','correct'],_count:{_all:true}}),
   this.db.errorDrillAttempt.findMany({where:{mode:'transfer-first'},select:{questionId:true,correct:true}}),
   this.db.errorDrillAttempt.findMany({where:{mode:'recall',answeredAt:{not:null}},orderBy:[{answeredAt:'desc'},{id:'desc'}],take:1000,select:{issueId:true,correct:true}})
  ]);
  const firstMap=new Map(first.map(x=>[x.questionId,x.correct]));
  const recent=new Map<string,boolean|null>();for(const x of latest)if(!recent.has(x.issueId))recent.set(x.issueId,x.correct);
  const groups=occurrenceGroups(issues).map(g=>{
   const rule=matchedRule(g.issue),questionId=rule?transferQuestion(rule).questionId:null;
   return {id:g.issue.id,kind:g.issue.kind,quote:g.issue.quote,replacement:g.issue.replacement,reason:g.issue.reason,title:g.issue.diagnostic.attempt.title,attemptCount:g.attemptCount,suggestionCount:g.suggestionCount,recall:!!recallQuestion(g.issue),lastRecall:recent.get(g.issue.id)??null,transfer:questionId?(firstMap.has(questionId)?firstMap.get(questionId)===null?'pending':'completed':'available'):'unavailable',firstCorrect:questionId?firstMap.get(questionId)??null:null};
  });
  const rank=(g:typeof groups[number])=>g.lastRecall===false?0:g.lastRecall===null?1:2;
  groups.sort((a,b)=>rank(a)-rank(b)||b.attemptCount-a.attemptCount);
  return {scanned:issues.length,total,groups,stats:drillModes.map(mode=>({mode,issued:stats.filter(s=>s.mode===mode).reduce((n,s)=>n+s._count._all,0),answered:stats.filter(s=>s.mode===mode&&s.correct!==null).reduce((n,s)=>n+s._count._all,0),correct:stats.filter(s=>s.mode===mode&&s.correct===true).reduce((n,s)=>n+s._count._all,0)}))};
 }
 @Post('next') async next(@Body() dto:NextDto){
  return this.db.$transaction(async tx=>{
   const issue=await tx.rewriteDiagnosticIssue.findUnique({where:{id:dto.issueId},include});
   if(!issue||issue.status!=='accepted')throw new NotFoundException('已确认建议不存在');
   const rule=matchedRule(issue);
   const q=dto.mode==='recall'?recallQuestion(issue):rule?transferQuestion(rule):null;
   if(!q)throw new BadRequestException('当前建议暂无适用题目');
   if(dto.mode==='transfer-review'&&!await tx.errorDrillAttempt.findFirst({where:{questionId:q.questionId,mode:'transfer-first',answeredAt:{not:null}},select:{id:true}}))throw new BadRequestException('请先完成首次迁移测试');
   const issueScope=dto.mode==='recall'?':'+issue.id:'';
   await tx.$queryRaw`SELECT 1 AS locked FROM pg_advisory_xact_lock(hashtextextended(${'lingo:error-drill:'+dto.mode+':'+q.questionId+issueScope},0::bigint))`;
   const pending=await tx.errorDrillAttempt.findFirst({where:{mode:dto.mode,questionId:q.questionId,answeredAt:null,...(dto.mode==='recall'?{issueId:issue.id}:{})},orderBy:[{createdAt:'asc'},{id:'asc'}]});
   if(pending)return publicDrill(pending);
   const id=dto.mode==='transfer-first'?'first:'+q.questionId:randomUUID();
   await tx.errorDrillAttempt.createMany({data:[{id,issueId:issue.id,kind:issue.kind,mode:dto.mode,...q}],skipDuplicates:true});
   const row=await tx.errorDrillAttempt.findUnique({where:{id}});
   if(!row||row.answeredAt)throw new ConflictException('首次测试已完成，请选择重复回练');
   return publicDrill(row);
  });
 }
 @Post('answers') async answer(@Body() dto:AnswerDto){
  return this.db.$transaction(async tx=>{
   const row=await tx.errorDrillAttempt.findUnique({where:{id:dto.id}});
   if(!row)throw new NotFoundException('题目不存在');
   if(dto.selected>=row.options.length)throw new BadRequestException('无效选项');
   if(row.answeredAt===null)await tx.errorDrillAttempt.updateMany({where:{id:row.id,answeredAt:null},data:{selected:dto.selected,correct:dto.selected===row.answer,answeredAt:new Date()}});
   const saved=await tx.errorDrillAttempt.findUniqueOrThrow({where:{id:row.id}});
   if(saved.selected!==dto.selected)throw new ConflictException('此题已提交不同答案');
   return result(saved);
  });
 }
}
