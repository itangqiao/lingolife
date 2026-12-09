import { BadRequestException, Body, ConflictException, Controller, Get, Post, Query } from '@nestjs/common';
import { IsIn, IsInt, IsString, IsUUID, Max, MaxLength, Min } from 'class-validator';
import { Database } from './routes';
import { formationKinds,formationLessons,formationQuestion,rankFormation } from './word-formation';
import { analyzeFormation } from './formation-vocabulary';
class AnswerDto{
 @IsUUID() id!:string;
 @IsString() @MaxLength(100) questionId!:string;
 @IsInt() @Min(0) @Max(2) selected!:number;
}
@Controller('word-formation')
export class WordFormationController{
 constructor(private readonly db:Database){}
 @Get('lessons') lessons(){return formationLessons.map(({target,choices,...lesson})=>lesson)}
 @Get('vocabulary/banks') async vocabularyBanks(){return this.db.bank.findMany({select:{id:true,name:true,_count:{select:{words:true}}},orderBy:{name:'asc'}})}
 @Get('vocabulary') async vocabulary(@Query('bankId') bankId?:string,@Query('lessonId') lessonId?:string,@Query('page') rawPage?:string,@Query('q') rawQuery?:string,@Query('source') source?:string){
  if(bankId!==undefined&&(typeof bankId!=='string'||bankId.length>100)||lessonId!==undefined&&!formationLessons.some(l=>l.id===lessonId)||source!==undefined&&!['all','explicit','candidate'].includes(source)||rawQuery!==undefined&&(typeof rawQuery!=='string'||rawQuery.length>100))throw new BadRequestException('无效筛选条件');
  const page=rawPage===undefined?1:Number(rawPage);if(!Number.isSafeInteger(page)||page<1||page>100000)throw new BadRequestException('页码无效');
  const [words,members,practice,transfers]=await Promise.all([
   this.db.word.findMany({select:{id:true,text:true,normalized:true,part:true,meaning:true,mastery:true}}),
   bankId?this.db.bank.findUnique({where:{id:bankId},select:{words:{select:{wordId:true}}}}):Promise.resolve(null),
   this.db.wordFormationAttempt.findMany({select:{questionId:true,correct:true},orderBy:[{createdAt:'desc'},{id:'desc'}]}),
   this.db.wordFormationTransferAttempt.findMany({where:{firstExposure:true},select:{lessonId:true,firstExposure:true,correct:true,expected:true}})
  ]);
  if(bankId&&!members)throw new BadRequestException('词库不存在');
  const scope=new Set(members?members.words.map(m=>m.wordId):words.map(w=>w.id));
  const report=analyzeFormation(words,scope,practice,transfers),q=(rawQuery||'').trim().toLowerCase();
  const filtered=report.rows.filter(row=>(!lessonId||row.lessonId===lessonId)&&(!source||source==='all'||(source==='explicit'?row.source!=='candidate':row.source==='candidate'))&&(!q||row.base.includes(q)||row.derived.includes(q)||row.word.meaning.toLowerCase().includes(q)));
  const {rows,...summary}=report;
  return {...summary,filtered:filtered.length,page,pageSize:30,rows:filtered.slice((page-1)*30,page*30)};
 }
 @Get('questions') async questions(@Query('kind') kind:string,@Query('lessonId') lessonId?:string){
  if(kind!=='all'&&!formationKinds.some(x=>x===kind))throw new BadRequestException('无效的构词类别');
  if(lessonId!==undefined&&!formationLessons.some(x=>x.id===lessonId&&(kind==='all'||x.kind===kind)))throw new BadRequestException('无效的构词规律');
  const lessons=formationLessons.filter(x=>(kind==='all'||x.kind===kind)&&(!lessonId||x.id===lessonId));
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
