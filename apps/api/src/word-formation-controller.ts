import { BadRequestException, Body, ConflictException, Controller, Get, Post, Query } from '@nestjs/common';
import { IsIn, IsInt, IsString, IsUUID, Max, MaxLength, Min } from 'class-validator';
import { Database } from './routes';
import { formationKinds,formationLessons,formationQuestion,rankFormation } from './word-formation';
class AnswerDto{
 @IsUUID() id!:string;
 @IsString() @MaxLength(100) questionId!:string;
 @IsInt() @Min(0) @Max(2) selected!:number;
}
@Controller('word-formation')
export class WordFormationController{
 constructor(private readonly db:Database){}
 @Get('lessons') lessons(){return formationLessons.map(({target,choices,...lesson})=>lesson)}
 @Get('questions') async questions(@Query('kind') kind:string){
  if(kind!=='all'&&!formationKinds.some(x=>x===kind))throw new BadRequestException('无效的构词类别');
  const lessons=formationLessons.filter(x=>kind==='all'||x.kind===kind);
  const recent=await this.db.wordFormationAttempt.findMany({where:{questionId:{in:lessons.map(x=>x.id)}},orderBy:[{createdAt:'desc'},{id:'desc'}],take:500,select:{questionId:true,correct:true}});
  const questions=lessons.flatMap(x=>{const q=formationQuestion(x);return q?[q]:[]});
  return rankFormation(questions,recent).slice(0,8).map(({answer,...question})=>question);
 }
 @Get('stats') async stats(){
  const rows=await this.db.wordFormationAttempt.groupBy({by:['kind','correct'],_count:{_all:true}});
  return formationKinds.map(kind=>({kind,total:rows.filter(x=>x.kind===kind).reduce((n,x)=>n+x._count._all,0),correct:rows.filter(x=>x.kind===kind&&x.correct).reduce((n,x)=>n+x._count._all,0)}));
 }
 @Post('answers') async answer(@Body() dto:AnswerDto){
  const lesson=formationLessons.find(x=>x.id===dto.questionId),q=lesson&&formationQuestion(lesson);
  if(!lesson||!q||dto.selected>=q.options.length)throw new BadRequestException('题目无效');
  const row=await this.db.wordFormationAttempt.upsert({where:{id:dto.id},create:{id:dto.id,questionId:lesson.id,kind:lesson.kind,prompt:q.prompt,options:q.options,selected:dto.selected,answer:q.answer,correct:dto.selected===q.answer,base:lesson.base,derived:lesson.derived,breakdown:lesson.breakdown,note:lesson.note,example:lesson.example,translation:lesson.translation},update:{}});
  if(row.questionId!==dto.questionId||row.selected!==dto.selected)throw new ConflictException('答题编号冲突');
  const {correct,answer,base,derived,breakdown,note,example,translation}=row;
  return {correct,answer,base,derived,breakdown,note,example,translation};
 }
}
