import {BadRequestException,Body,ConflictException,Controller,Get,Post,Query} from '@nestjs/common';
import {IsInt,IsOptional,IsString,IsUUID,Max,MaxLength,Min} from 'class-validator';
import {Database} from '../../infrastructure/database';
import {sentenceLessons,sentenceSource,publicSentenceQuestion,sentenceProgress} from './sentence-structure';
import {quickLevels,quickQuestions,publicQuickQuestion,rankQuickQuestions,quickStats} from '../reading/materials/quick-core-reading';
class QuickAnswerDto{
 @IsUUID() id!:string;
 @IsString() @MaxLength(100) questionId!:string;
 @IsInt() @Min(0) @Max(2) selected!:number;
 @IsOptional() @IsInt() @Min(1) @Max(1800000) durationMs?:number|null;
}
class AnswerDto{@IsUUID() id!:string;@IsString() @MaxLength(100) questionId!:string;@IsInt() @Min(0) @Max(2) selected!:number}
@Controller('sentence-structure')
export class SentenceStructureController{
 constructor(private readonly db:Database){}
 @Get('quick/questions') async quick(@Query('level') level:string){
  if(level!=='all'&&!quickLevels.some(x=>x===level))throw new BadRequestException('无效等级');
  const items=quickQuestions.filter(q=>level==='all'||q.level===level);
  const latest=await Promise.all(items.map(q=>this.db.sentenceStructureAttempt.findFirst({where:{questionId:q.id},orderBy:[{createdAt:'desc'},{id:'desc'}],select:{questionId:true,correct:true}})));
  return rankQuickQuestions(items,latest.flatMap(r=>r?[r]:[])).map(publicQuickQuestion);
 }
 @Get('quick/stats') async quickHistory(@Query('level') level:string){
  if(level!=='all'&&!quickLevels.some(x=>x===level))throw new BadRequestException('无效等级');
  const ids=quickQuestions.filter(q=>level==='all'||q.level===level).map(q=>q.id);
  const rows=await this.db.sentenceStructureAttempt.findMany({where:{questionId:{in:ids}},orderBy:[{createdAt:'desc'},{id:'desc'}],take:100,select:{correct:true,durationMs:true}});
  return quickStats(rows);
 }
 @Post('quick/answers') async quickAnswer(@Body() dto:QuickAnswerDto){
  const q=quickQuestions.find(x=>x.id===dto.questionId);if(!q||dto.selected>=q.options.length)throw new BadRequestException('无效题目或选项');
  const durationMs=dto.durationMs??null;
  const row=await this.db.sentenceStructureAttempt.upsert({where:{id:dto.id},create:{id:dto.id,lessonId:'quick-core-v1',level:q.level,questionId:q.id,sentence:q.sentence,prompt:q.prompt,options:q.options,selected:dto.selected,answer:q.answer,correct:dto.selected===q.answer,explanation:q.explanation,durationMs},update:{}});
  if(row.questionId!==dto.questionId||row.selected!==dto.selected||row.durationMs!==durationMs)throw new ConflictException('答题编号冲突');
  return {answer:row.answer,correct:row.correct,explanation:row.explanation,translation:q.translation,durationMs:row.durationMs};
 }
 @Get('catalog') async catalog(){
  const latest=await Promise.all(sentenceLessons.flatMap(l=>l.questions.map(q=>this.db.sentenceStructureAttempt.findFirst({where:{questionId:q.id},orderBy:[{createdAt:'desc'},{id:'desc'}],select:{questionId:true,correct:true}}))));
  return sentenceLessons.map(l=>({id:l.id,level:l.level,title:l.title,source:sentenceSource(l),unitId:l.unitId,courseIds:l.courseIds,questionCount:l.questions.length,progress:sentenceProgress(l,latest.flatMap(x=>x?[x]:[]))}));
 }
 @Get('lesson') lesson(@Query('id') id:string){
  const l=sentenceLessons.find(x=>x.id===id);if(!l)throw new BadRequestException('句子不存在');
  const {questions,...lesson}=l;return {...lesson,source:sentenceSource(l)};
 }
 @Get('questions') questions(@Query('id') id:string){
  const l=sentenceLessons.find(x=>x.id===id);if(!l)throw new BadRequestException('句子不存在');
  return {sentence:l.sentence,questions:l.questions.map(publicSentenceQuestion)};
 }
 @Post('answers') async answer(@Body() dto:AnswerDto){
  const l=sentenceLessons.find(x=>x.questions.some(q=>q.id===dto.questionId)),q=l?.questions.find(x=>x.id===dto.questionId);
  if(!l||!q||dto.selected>=q.options.length)throw new BadRequestException('无效题目或选项');
  const row=await this.db.sentenceStructureAttempt.upsert({where:{id:dto.id},create:{id:dto.id,lessonId:l.id,level:l.level,questionId:q.id,sentence:l.sentence,prompt:q.prompt,options:q.options,selected:dto.selected,answer:q.answer,correct:dto.selected===q.answer,explanation:q.explanation},update:{}});
  if(row.questionId!==dto.questionId||row.selected!==dto.selected)throw new ConflictException('答题编号冲突');
  return {answer:row.answer,correct:row.correct,explanation:row.explanation};
 }
}
