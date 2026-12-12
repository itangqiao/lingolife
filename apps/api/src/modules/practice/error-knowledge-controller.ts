import {BadRequestException,Body,ConflictException,Controller,Get,NotFoundException,Post} from '@nestjs/common';
import {IsInt,IsString,Max,MaxLength,Min} from 'class-validator';
import {Database} from '../../infrastructure/database';
import {knowledgeTopics,knowledgeEvidence,initialQuestionId,retentionPlan,publicRetention} from './error-knowledge';
import type {ErrorRetentionAttempt} from '@prisma/client';
class NextDto{@IsString() @MaxLength(100) topicId!:string}
class AnswerDto{@IsString() @MaxLength(150) id!:string;@IsInt() @Min(0) @Max(2) selected!:number}
const include={diagnostic:{select:{attemptId:true,attempt:{select:{response:true,title:true}}}}} as const;
const feedback=(row:ErrorRetentionAttempt)=>({...publicRetention(row),selected:row.selected,answer:row.answer,correct:row.correct,explanation:row.explanation,example:row.example,answeredAt:row.answeredAt});
@Controller('register-rewrite/error-knowledge')
export class ErrorKnowledgeController{
 constructor(private readonly db:Database){}
 @Get() async map(){
  const now=new Date();
  const [issues,total,first,rows]=await Promise.all([
   this.db.rewriteDiagnosticIssue.findMany({where:{status:'accepted'},include,orderBy:[{reviewedAt:'desc'},{id:'asc'}],take:500}),
   this.db.rewriteDiagnosticIssue.count({where:{status:'accepted'}}),
   this.db.errorDrillAttempt.findMany({where:{mode:'transfer-first'},select:{questionId:true,correct:true,answeredAt:true}}),
   this.db.errorRetentionAttempt.findMany({select:{topicId:true,stage:true,correct:true,answeredAt:true}})
  ]);
  const evidence=knowledgeEvidence(issues);
  const topics=knowledgeTopics.map(t=>{
   const group=evidence.groups.get(t.id),initial=first.find(x=>x.questionId===initialQuestionId(t.id)),attempts=rows.filter(x=>x.topicId===t.id);
   return {id:t.id,title:t.title,rule:t.rule,issueCount:group?.issues.length||0,rewriteCount:group?.attempts.size||0,initialCorrect:initial?.correct??null,initialIssued:!!initial,attempts,plan:retentionPlan(initial,attempts,now)};
  });
  return {scanned:issues.length,total,unmatched:evidence.unmatched,topics};
 }
 @Post('next') async next(@Body() dto:NextDto){
  const topic=knowledgeTopics.find(t=>t.id===dto.topicId);if(!topic)throw new BadRequestException('知识点不存在');
  return this.db.$transaction(async tx=>{
   const initial=await tx.errorDrillAttempt.findUnique({where:{id:'first:'+initialQuestionId(topic.id)},select:{questionId:true,correct:true,answeredAt:true,mode:true}});
   const rows=await tx.errorRetentionAttempt.findMany({where:{topicId:topic.id}});
   const plan=retentionPlan(initial?.mode==='transfer-first'?initial:undefined,rows,new Date());
   if(plan.status!=='due'&&plan.status!=='pending')throw new ConflictException('当前知识点尚未到期或已完成');
   const q=topic.questions.find(q=>q.stage===plan.stage)!;
   const id='retention:'+q.questionId;
   await tx.errorRetentionAttempt.createMany({data:[{id,topicId:topic.id,...q}],skipDuplicates:true});
   const row=await tx.errorRetentionAttempt.findUnique({where:{id}});
   if(!row||row.answeredAt)throw new ConflictException('本阶段已完成，请刷新');
   return publicRetention(row);
  });
 }
 @Post('answers') async answer(@Body() dto:AnswerDto){
  return this.db.$transaction(async tx=>{
   const row=await tx.errorRetentionAttempt.findUnique({where:{id:dto.id}});
   if(!row)throw new NotFoundException('检测题不存在');
   if(dto.selected>=row.options.length)throw new BadRequestException('无效选项');
   if(!row.answeredAt)await tx.errorRetentionAttempt.updateMany({where:{id:row.id,answeredAt:null},data:{selected:dto.selected,correct:dto.selected===row.answer,answeredAt:new Date()}});
   const saved=await tx.errorRetentionAttempt.findUniqueOrThrow({where:{id:row.id}});
   if(saved.selected!==dto.selected)throw new ConflictException('该题已提交不同选项');
   return feedback(saved);
  });
 }
}
