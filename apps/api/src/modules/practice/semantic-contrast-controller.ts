import {BadRequestException,Body,ConflictException,Controller,Get,Post,Query} from '@nestjs/common';
import {IsInt,IsString,IsUUID,Max,MaxLength,Min} from 'class-validator';
import {Database} from '../../infrastructure/database';
import {semanticGroups,semanticQuestions,publicSemanticQuestion,rankSemantic,semanticKinds,filterSemanticQuestions} from './semantic-contrast';
class AnswerDto{
 @IsUUID() id!:string;
 @IsString() @MaxLength(100) questionId!:string;
 @IsInt() @Min(0) @Max(3) selected!:number;
}
@Controller('semantic-contrast')
export class SemanticContrastController{
 constructor(private readonly db:Database){}
 @Get('groups') async groups(){
  const keys=[...new Set(semanticGroups.flatMap(g=>g.members.map(m=>m.word)))];
  const [words,stats]=await Promise.all([this.db.word.findMany({where:{normalized:{in:keys}},select:{normalized:true,mastery:true,part:true,meaning:true}}),this.db.semanticContrastAttempt.groupBy({by:['groupId','correct'],_count:{_all:true}})]);
  const index=new Map(words.map(w=>[w.normalized,w]));
  return semanticGroups.map(g=>({...g,questionCount:semanticQuestions.filter(q=>q.groupId===g.id).length,members:g.members.map(m=>({...m,personal:index.get(m.word)||null})),total:stats.filter(x=>x.groupId===g.id).reduce((n,x)=>n+x._count._all,0),correct:stats.filter(x=>x.groupId===g.id&&x.correct).reduce((n,x)=>n+x._count._all,0)}));
 }
 @Get('questions') async questions(@Query('groupId') groupId:string,@Query('kind') kind?:string){
  if(groupId!=='all'&&!semanticGroups.some(g=>g.id===groupId))throw new BadRequestException('无效辨析组');
  if(kind!==undefined&&kind!=='all'&&!semanticKinds.some(k=>k===kind))throw new BadRequestException('无效辨析类别');
  if(groupId!=='all'&&kind&&kind!=='all'&&!semanticGroups.some(g=>g.id===groupId&&g.kind===kind))throw new BadRequestException('辨析组与类别不匹配');
  const pool=filterSemanticQuestions(groupId,kind);
  const recent=await this.db.semanticContrastAttempt.findMany({where:{questionId:{in:pool.map(q=>q.id)}},orderBy:[{createdAt:'desc'},{id:'desc'}],take:500,select:{questionId:true,correct:true}});
  return rankSemantic(pool,recent).slice(0,8).map(publicSemanticQuestion);
 }
 @Post('answers') async answer(@Body() dto:AnswerDto){
  const q=semanticQuestions.find(x=>x.id===dto.questionId);
  if(!q||dto.selected>=q.options.length)throw new BadRequestException('题目或选项无效');
  const row=await this.db.semanticContrastAttempt.upsert({where:{id:dto.id},create:{id:dto.id,questionId:q.id,groupId:q.groupId,prompt:q.prompt,hint:q.hint,options:q.options,selected:dto.selected,answer:q.answer,correct:dto.selected===q.answer,expected:q.expected,explanation:q.explanation,example:q.example,translation:q.translation},update:{}});
  if(row.questionId!==dto.questionId||row.selected!==dto.selected)throw new ConflictException('答题编号冲突');
  const {correct,answer,expected,explanation,example,translation}=row;
  return {correct,answer,expected,explanation,example,translation};
 }
}
