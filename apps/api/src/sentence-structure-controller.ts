import {BadRequestException,Body,ConflictException,Controller,Get,Post,Query} from '@nestjs/common';
import {IsInt,IsString,IsUUID,Max,MaxLength,Min} from 'class-validator';
import {Database} from './routes';
import {sentenceLessons,sentenceSource,publicSentenceQuestion,sentenceProgress} from './sentence-structure';
class AnswerDto{@IsUUID() id!:string;@IsString() @MaxLength(100) questionId!:string;@IsInt() @Min(0) @Max(2) selected!:number}
@Controller('sentence-structure')
export class SentenceStructureController{
 constructor(private readonly db:Database){}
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
