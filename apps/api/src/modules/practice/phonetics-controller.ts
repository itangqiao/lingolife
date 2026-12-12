import { BadRequestException, Body, ConflictException, Controller, Get, Post, Query } from '@nestjs/common';
import { IsInt, IsIn, IsString, IsUUID, Max, MaxLength, Min } from 'class-validator';
import { Database } from '../../infrastructure/database';
import { gradePhonetics, phoneticsKinds, phoneticsQuestions, publicPhoneticsQuestion, type PhoneticsKind } from './phonetics-content';

class PhoneticsAnswerDto {
  @IsUUID() id!:string;
  @IsString() @MaxLength(100) questionId!:string;
  @IsInt() @Min(0) @Max(3) selected!:number;
  @IsIn(['en-US','en-GB']) locale!:string;
}
@Controller('practice/phonetics')
export class PhoneticsController{
  constructor(private readonly db:Database){}
  @Get('questions') questions(@Query('kind') kind?:string){
    if(typeof kind!=='string'||!phoneticsKinds.some(k=>k===kind))throw new BadRequestException('未知语音练习类型');
    return phoneticsQuestions.filter(q=>q.kind===kind).map(publicPhoneticsQuestion);
  }
  @Get('stats') async stats(){
    const groups=await this.db.phoneticsAttempt.groupBy({by:['kind','correct'],_count:{_all:true}});
    return phoneticsKinds.map(kind=>({kind,total:groups.filter(g=>g.kind===kind).reduce((n,g)=>n+g._count._all,0),correct:groups.find(g=>g.kind===kind&&g.correct)?._count._all||0}));
  }
  @Post('answers') async answer(@Body() dto:PhoneticsAnswerDto){
    const result=gradePhonetics(dto.questionId,dto.selected);
    if(!result)throw new BadRequestException('题目或选项无效');
    const q=result.question;
    const row=await this.db.phoneticsAttempt.upsert({where:{id:dto.id},create:{id:dto.id,questionId:q.id,kind:q.kind,word:q.word,options:q.options,selected:dto.selected,answer:result.answer,correct:result.correct,explanation:result.explanation,locale:dto.locale},update:{}});
    if(row.questionId!==dto.questionId||row.selected!==dto.selected||row.locale!==dto.locale)throw new ConflictException('答题记录编号冲突');
    return {correct:row.correct,answer:row.answer,explanation:row.explanation};
  }
}
