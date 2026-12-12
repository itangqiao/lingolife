import { BadRequestException, Body, ConflictException, Controller, Get, NotFoundException, Post, Query } from '@nestjs/common';
import { IsIn, IsString, MaxLength } from 'class-validator';
import { randomUUID } from 'node:crypto';
import { Database } from '../../infrastructure/database';
import { transferItems,eligibleTransfer,transferAnswer,firstTransferId } from './formation-transfer';
import type { WordFormationTransferAttempt } from '@prisma/client';
class NextDto{
 @IsIn(['all','prefix','suffix']) kind!:string;
 @IsIn(['first','review']) mode!:string;
}
class AnswerDto{
 @IsString() @MaxLength(100) id!:string;
 @IsString() @MaxLength(100) response!:string;
}
const question=(row:WordFormationTransferAttempt)=>({id:row.id,firstExposure:row.firstExposure,kind:row.kind,base:row.base,part:row.part,prompt:row.prompt,hint:row.hint,issuedAt:row.issuedAt});
const result=(row:WordFormationTransferAttempt)=>({id:row.id,correct:row.correct,response:row.response,expected:row.expected,note:row.note,example:row.example,translation:row.translation,firstExposure:row.firstExposure});
@Controller('word-formation/transfer')
export class FormationTransferController{
 constructor(private readonly db:Database){}
 @Get('stats') async stats(){
  const [passed,rows]=await Promise.all([
   this.db.wordFormationAttempt.findMany({where:{correct:true},distinct:['questionId'],select:{questionId:true}}),
   this.db.wordFormationTransferAttempt.findMany({select:{questionId:true,firstExposure:true,correct:true,kind:true}})
  ]);
  const correctLessons=new Set(passed.map(x=>x.questionId));
  return ['all','prefix','suffix'].map(kind=>{
   const items=transferItems.filter(x=>kind==='all'||x.kind===kind),scoped=rows.filter(x=>kind==='all'||x.kind===kind);
   const first=scoped.filter(x=>x.firstExposure),review=scoped.filter(x=>!x.firstExposure);
   const summary=(list:typeof rows)=>({issued:list.length,answered:list.filter(x=>x.correct!==null).length,correct:list.filter(x=>x.correct===true).length});
   return {kind,available:eligibleTransfer(items,correctLessons,new Set(first.map(x=>x.questionId))).length,unlocked:items.filter(x=>correctLessons.has(x.lessonId)).length,total:items.length,first:summary(first),review:summary(review)};
  });
 }
 @Post('next') async next(@Body() dto:NextDto){
  const firstExposure=dto.mode==='first',items=transferItems.filter(x=>dto.kind==='all'||x.kind===dto.kind);
  return this.db.$transaction(async tx=>{
   await tx.$queryRaw`SELECT 1 AS locked FROM pg_advisory_xact_lock(hashtextextended(${'lingo:formation-transfer:'+(firstExposure?'first':'review')},0::bigint))`;
   const pending=await tx.wordFormationTransferAttempt.findFirst({where:{firstExposure,answeredAt:null,questionId:{in:items.map(x=>x.questionId)}},orderBy:[{issuedAt:'asc'},{id:'asc'}]});
   if(pending)return {question:question(pending),resumed:true};
   const passed=await tx.wordFormationAttempt.findMany({where:{correct:true,questionId:{in:items.map(x=>x.lessonId)}},distinct:['questionId'],select:{questionId:true}});
   const correctLessons=new Set(passed.map(x=>x.questionId));
   const issued=await tx.wordFormationTransferAttempt.findMany({where:{firstExposure:true,questionId:{in:items.map(x=>x.questionId)}},select:{questionId:true,correct:true}});
   let item:typeof transferItems[number]|undefined;
   if(firstExposure)item=eligibleTransfer(items,correctLessons,new Set(issued.map(x=>x.questionId)))[0];
   else{
    const completed=new Set(issued.filter(x=>x.correct!==null).map(x=>x.questionId));
    const recent=await tx.wordFormationTransferAttempt.findMany({where:{answeredAt:{not:null},questionId:{in:[...completed]}},orderBy:[{answeredAt:'desc'},{id:'desc'}],take:500,select:{questionId:true,correct:true}});
    const latest=new Map<string,boolean|null>();for(const row of recent)if(!latest.has(row.questionId))latest.set(row.questionId,row.correct);
    const rank=(id:string)=>latest.get(id)===false?0:1;
    // Within equally difficult items prefer the least recently answered; stable source order for ties.
    const order=new Map([...latest.keys()].map((id,index)=>[id,index]));
    item=items.filter(x=>completed.has(x.questionId)&&correctLessons.has(x.lessonId)).sort((a,b)=>rank(a.questionId)-rank(b.questionId)||(order.get(b.questionId)??999)-(order.get(a.questionId)??999))[0];
   }
   if(!item)return {question:null,resumed:false};
   const id=firstExposure?firstTransferId(item.questionId):randomUUID();
   const inserted=await tx.wordFormationTransferAttempt.createMany({data:[{id,firstExposure,...item}],skipDuplicates:true});
   const saved=await tx.wordFormationTransferAttempt.findUnique({where:{id}});
   if(!saved||saved.answeredAt)throw new ConflictException('题目状态已变化，请重新开始');
   return {question:question(saved),resumed:inserted.count===0};
  });
 }
 @Post('answers') async answer(@Body() dto:AnswerDto){
  const response=transferAnswer(dto.response);
  if(response.length>100)throw new BadRequestException('答案过长');
  return this.db.$transaction(async tx=>{
   const row=await tx.wordFormationTransferAttempt.findUnique({where:{id:dto.id}});
   if(!row)throw new NotFoundException('题目未发放');
   if(row.answeredAt){if(row.response!==response)throw new ConflictException('该题已提交不同答案');return result(row)}
   const saved=await tx.wordFormationTransferAttempt.updateMany({where:{id:row.id,answeredAt:null},data:{response,correct:response===row.expected,answeredAt:new Date()}});
   const updated=await tx.wordFormationTransferAttempt.findUniqueOrThrow({where:{id:row.id}});
   if(!saved.count&&updated.response!==response)throw new ConflictException('该题已提交不同答案');
   return result(updated);
  });
 }
}
