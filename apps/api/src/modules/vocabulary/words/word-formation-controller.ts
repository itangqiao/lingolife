import { BadRequestException, Body, ConflictException, Controller, Get, Post, Query } from '@nestjs/common';
import { ArrayMaxSize, ArrayMinSize, IsArray, IsIn, IsInt, IsString, IsUUID, Max, MaxLength, Min, ValidateNested } from 'class-validator';
import { Type } from 'class-transformer';
import { Prisma } from '@prisma/client';
import { relationKey,reviewFingerprint,reviewEligibility,reviewedMember } from '../../practice/formation-review';
import { Database } from '../../../infrastructure/database';
import { formationKinds,formationLessons,formationQuestion,rankFormation } from './word-formation';
import { analyzeFormation } from '../../practice/formation-vocabulary';
class ReviewItemDto{
 @IsString() @MaxLength(100) lessonId!:string;
 @IsString() @MaxLength(100) base!:string;
 @IsString() @MaxLength(100) derived!:string;
 @IsString() @MaxLength(64) fingerprint!:string;
}
class ReviewDto{
 @IsIn(['accept','reject','reopen']) action!:string;
 @IsArray() @ArrayMinSize(1) @ArrayMaxSize(30) @ValidateNested({each:true}) @Type(()=>ReviewItemDto) items!:ReviewItemDto[];
}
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
 @Get('vocabulary') async vocabulary(@Query('bankId') bankId?:string,@Query('lessonId') lessonId?:string,@Query('page') rawPage?:string,@Query('q') rawQuery?:string,@Query('source') source?:string,@Query('review') review?:string){
  if(review!==undefined&&!['pending','accepted','rejected','all'].includes(review))throw new BadRequestException('无效审核状态');
  if(bankId!==undefined&&(typeof bankId!=='string'||bankId.length>100)||lessonId!==undefined&&!formationLessons.some(l=>l.id===lessonId)||source!==undefined&&!['all','explicit','candidate'].includes(source)||rawQuery!==undefined&&(typeof rawQuery!=='string'||rawQuery.length>100))throw new BadRequestException('无效筛选条件');
  const page=rawPage===undefined?1:Number(rawPage);if(!Number.isSafeInteger(page)||page<1||page>100000)throw new BadRequestException('页码无效');
  const [words,members,practice,transfers,reviews]=await Promise.all([
   this.db.word.findMany({select:{id:true,text:true,normalized:true,part:true,meaning:true,mastery:true,example:true}}),
   bankId?this.db.bank.findUnique({where:{id:bankId},select:{words:{select:{wordId:true}}}}):Promise.resolve(null),
   this.db.wordFormationAttempt.findMany({select:{questionId:true,correct:true},orderBy:[{createdAt:'desc'},{id:'desc'}]}),
   this.db.wordFormationTransferAttempt.findMany({where:{firstExposure:true},select:{lessonId:true,firstExposure:true,correct:true,expected:true}}),
   this.db.wordFamilyRelationReview.findMany({select:{id:true,status:true,familyId:true}})
  ]);
  if(bankId&&!members)throw new BadRequestException('词库不存在');
  const scope=new Set(members?members.words.map(m=>m.wordId):words.map(w=>w.id));
  const report=analyzeFormation(words,scope,practice,transfers),q=(rawQuery||'').trim().toLowerCase();
  const decisions=new Map(reviews.map(x=>[x.id,x]));
  const visible=report.rows.map(row=>{const decision=decisions.get(relationKey(row));const reviewStatus=row.source==='candidate'?(decision?.status||'pending'):'explicit';return {...row,reviewStatus,familyId:decision?.familyId||null,fingerprint:row.source==='candidate'&&row.baseWord?reviewFingerprint(row,row.baseWord,row.word):'',reviewBlocker:row.source==='candidate'&&row.baseWord?reviewEligibility(row,row.baseWord,row.word):''}});
  const filtered=visible.filter(row=>(review==='all'||(review==='accepted'?row.reviewStatus==='accepted':review==='rejected'?row.reviewStatus==='rejected':row.reviewStatus==='pending'||row.reviewStatus==='explicit'))&&(!lessonId||row.lessonId===lessonId)&&(!source||source==='all'||(source==='explicit'?row.source!=='candidate':row.source==='candidate'))&&(!q||row.base.includes(q)||row.derived.includes(q)||row.word.meaning.toLowerCase().includes(q)));
  const {rows,...summary}=report;
  return {...summary,reviewCounts:{pending:visible.filter(x=>x.reviewStatus==='pending').length,accepted:visible.filter(x=>x.reviewStatus==='accepted').length,rejected:visible.filter(x=>x.reviewStatus==='rejected').length},filtered:filtered.length,page,pageSize:30,rows:filtered.slice((page-1)*30,page*30)};
 }
 @Post('vocabulary/reviews') async review(@Body() dto:ReviewDto){
  const keys=dto.items.map(relationKey);if(new Set(keys).size!==keys.length)throw new BadRequestException('存在重复候选');
  return this.db.$transaction(async tx=>{
   const words=await tx.word.findMany({where:{normalized:{in:[...new Set(dto.items.flatMap(x=>[x.base,x.derived]))]}},select:{id:true,text:true,normalized:true,part:true,meaning:true,mastery:true,example:true}});
   const transfer=await tx.wordFormationTransferAttempt.findMany({where:{firstExposure:true},select:{lessonId:true,firstExposure:true,correct:true,expected:true}});
   const report=analyzeFormation(words,new Set(words.map(w=>w.id)),[],transfer);
   const byKey=new Map(report.rows.filter(x=>x.source==='candidate').map(x=>[relationKey(x),x]));
   const existing=await tx.wordFamilyRelationReview.findMany({where:{id:{in:keys}}});
   const decisions=new Map(existing.map(x=>[x.id,x]));
   let changed=0;
   for(const [i,item] of dto.items.entries()){
    const id=keys[i],row=byKey.get(id),previous=decisions.get(id);
    if(!row?.baseWord||item.fingerprint!==reviewFingerprint(row,row.baseWord,row.word))throw new ConflictException('候选或词条资料已变化，请刷新');
    if(previous?.status==='accepted'){
     if(dto.action==='accept')continue;
     throw new ConflictException('已确认关系暂不支持撤销');
    }
    if(dto.action==='reopen'){
     if(previous?.status==='rejected'){await tx.wordFamilyRelationReview.update({where:{id},data:{status:'pending'}});changed++}
     continue;
    }
    if(previous?.status==='rejected'){
     if(dto.action==='reject')continue;
     throw new ConflictException('请先恢复已拒绝候选');
    }
    let familyId:string|null=null;
    if(dto.action==='accept'){
     const blocker=reviewEligibility(row,row.baseWord,row.word);if(blocker)throw new BadRequestException(row.base+' → '+row.derived+'：'+blocker);
     const base=reviewedMember(row.baseWord),derived=reviewedMember(row.word);
     const family=await tx.wordFamily.upsert({where:{normalized:base.normalized},create:{root:base.text,normalized:base.normalized,label:base.text+' 词族',source:'manual'},update:{}});
     const members=await tx.wordFamilyMember.findMany({where:{familyId:family.id,normalized:{in:[base.normalized,derived.normalized]}}});
     for(const member of members){const expected=member.normalized===base.normalized?base:derived;if(member.part!==expected.part)throw new ConflictException('已有词族成员词性与候选不同，请人工维护：'+member.text)}
     await tx.wordFamilyMember.createMany({data:[base,derived].map(m=>({...m,familyId:family.id})),skipDuplicates:true});
     familyId=family.id;
    }
    const status=dto.action==='accept'?'accepted':'rejected';
    const data={lessonId:item.lessonId,base:item.base,derived:item.derived,baseWordId:row.baseWord.id,derivedWordId:row.word.id,fingerprint:item.fingerprint,status,familyId};
    await tx.wordFamilyRelationReview.upsert({where:{id},create:{id,...data},update:data});
    changed++;
   }
   return {changed};
  },{isolationLevel:Prisma.TransactionIsolationLevel.Serializable,timeout:30000});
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
