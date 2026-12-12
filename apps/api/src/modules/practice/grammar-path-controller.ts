import {BadRequestException,Body,ConflictException,Controller,Get,Post,Query} from '@nestjs/common';
import {IsInt,IsString,IsUUID,Max,MaxLength,Min} from 'class-validator';
import {Database} from '../../infrastructure/database';
import {grammarCourses,grammarLevels,publicGrammarQuestion,courseProgress,courseRecommendation,recommendGrammar,spiralLessonForCourse} from './grammar-path';
import {grammarEvidence} from './spiral-grammar-evidence';
import {knowledgeEvidence} from './error-knowledge';
class AnswerDto{@IsUUID() id!:string;@IsString() @MaxLength(100) questionId!:string;@IsInt() @Min(0) @Max(2) selected!:number}
@Controller('grammar-path')
export class GrammarPathController{
 constructor(private readonly db:Database){}
 @Get() async catalog(@Query('level') level:string){
  if(!grammarLevels.some(x=>x===level))throw new BadRequestException('无效课程等级');
  const [latest,issues,total]=await Promise.all([
   Promise.all(grammarCourses.flatMap(c=>c.questions.map(q=>this.db.grammarPathAttempt.findFirst({where:{questionId:q.id},orderBy:[{createdAt:'desc'},{id:'desc'}],select:{questionId:true,correct:true}})))),
   this.db.rewriteDiagnosticIssue.findMany({where:{status:'accepted'},orderBy:[{reviewedAt:'desc'},{id:'asc'}],take:500,include:{diagnostic:{select:{attemptId:true,attempt:{select:{response:true,title:true}}}}}}),
   this.db.rewriteDiagnosticIssue.count({where:{status:'accepted'}})
  ]);
  const evidence=knowledgeEvidence(issues),errors=new Map([...evidence.groups].map(([id,g])=>[id,g.issues.length]));
  const valid=latest.flatMap(x=>x?[x]:[]);
  const progress=new Map(grammarCourses.map(c=>[c.id,courseProgress(c,valid)]));
  const courses=await Promise.all(grammarCourses.map(async c=>{
   const spiral=spiralLessonForCourse(c);
   let story=null;
   if(spiral){
    const rows=await Promise.all(spiral.questions.map((q,question)=>this.db.spiralGrammarAttempt.findFirst({where:{unitId:spiral.unitId,level:spiral.level,question},orderBy:[{createdAt:'desc'},{id:'desc'}]})));
    story={unitId:spiral.unitId,title:spiral.title,summary:grammarEvidence(spiral,rows.flatMap(x=>x?[x]:[])).summary};
   }
   const {questions,...lesson}=c;
   return {...lesson,questionCount:questions.length,progress:progress.get(c.id),recommendation:courseRecommendation(c,progress,errors),story};
  }));
  return {level,scanned:issues.length,total,unmatched:evidence.unmatched,recommended:recommendGrammar(level,progress,errors),courses};
 }
 @Get('questions') async questions(@Query('courseId') id:string){
  const course=grammarCourses.find(c=>c.id===id);if(!course)throw new BadRequestException('课程不存在');
  return course.questions.map(publicGrammarQuestion);
 }
 @Post('answers') async answer(@Body() dto:AnswerDto){
  const course=grammarCourses.find(c=>c.questions.some(q=>q.id===dto.questionId)),q=course?.questions.find(x=>x.id===dto.questionId);
  if(!course||!q||dto.selected>=q.options.length)throw new BadRequestException('无效题目或选项');
  const row=await this.db.grammarPathAttempt.upsert({where:{id:dto.id},create:{id:dto.id,courseId:course.id,questionId:q.id,level:course.level,prompt:q.prompt,options:q.options,answer:q.answer,selected:dto.selected,correct:dto.selected===q.answer,explanation:q.explanation},update:{}});
  if(row.questionId!==dto.questionId||row.selected!==dto.selected)throw new ConflictException('答题编号冲突');
  return {answer:row.answer,correct:row.correct,explanation:row.explanation};
 }
}
