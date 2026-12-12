import { BadRequestException, Body, ConflictException, Controller, Get, Post, Query } from '@nestjs/common';
import { IsIn, IsInt, IsString, IsUUID, Max, MaxLength, Min } from 'class-validator';
import { Database } from '../../infrastructure/database';
import { flowKinds, flowLevels, flowQuestions, publicFlowQuestion, gradeFlow, orderFlow } from './connected-speech-content';
class FlowDto {
 @IsUUID() id!:string;
 @IsString() @MaxLength(100) questionId!:string;
 @IsInt() @Min(0) @Max(2) selected!:number;
 @IsIn(['en-US','en-GB']) locale!:string;
}
@Controller('practice/connected-speech')
export class ConnectedSpeechController{
 constructor(private readonly db:Database){}
 @Get('questions') async questions(@Query('level') level:string,@Query('kind') kind:string){
  if(!['all',...flowLevels].includes(level)||!['all',...flowKinds].includes(kind))throw new BadRequestException('未知训练范围');
  const questions=flowQuestions.filter(q=>(level==='all'||q.level===level)&&(kind==='all'||q.kind===kind));
  const recent=await this.db.connectedSpeechAttempt.findMany({where:{questionId:{in:questions.map(q=>q.id)}},orderBy:[{createdAt:'desc'},{id:'desc'}],take:500,select:{questionId:true,correct:true}});
  return orderFlow(questions,recent).slice(0,5).map(publicFlowQuestion);
 }
 @Get('stats') async stats(){
  const rows=await this.db.connectedSpeechAttempt.groupBy({by:['kind','correct'],_count:{_all:true}});
  return flowKinds.map(kind=>({kind,total:rows.filter(r=>r.kind===kind).reduce((n,r)=>n+r._count._all,0),correct:rows.find(r=>r.kind===kind&&r.correct)?._count._all||0}));
 }
 @Post('answers') async answer(@Body() dto:FlowDto){
  const result=gradeFlow(dto.questionId,dto.selected);
  if(!result)throw new BadRequestException('题目或选项无效');
  const q=result.question;
  const row=await this.db.connectedSpeechAttempt.upsert({where:{id:dto.id},create:{id:dto.id,questionId:q.id,kind:q.kind,level:q.level,speech:q.speech,prompt:q.prompt,options:q.options,selected:dto.selected,answer:result.answer,correct:result.correct,locale:dto.locale,cue:q.cue,note:q.note,translation:q.translation},update:{}});
  if(row.questionId!==dto.questionId||row.selected!==dto.selected||row.locale!==dto.locale)throw new ConflictException('答题记录编号冲突');
  return {correct:row.correct,answer:row.answer,speech:row.speech,cue:row.cue,note:row.note,translation:row.translation};
 }
}
