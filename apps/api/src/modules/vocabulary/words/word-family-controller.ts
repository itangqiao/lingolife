import { BadRequestException, Body, ConflictException, Controller, ForbiddenException, Get, Headers, NotFoundException, Param, Post, Query, UnsupportedMediaTypeException } from '@nestjs/common';
import { IsIn, IsInt, IsOptional, IsString, IsUUID, Max, MaxLength, Min } from 'class-validator';
import { Database } from '../../../infrastructure/database';
import { registerLexemes } from '../../../shared/shared-lexicon';
import { normalizeStoryTerm } from '../../story/story-forms';
import { familyHeadword,familyBlank,familyParts,familyQuestion,rankFamilyQuestions } from './word-family';
class MemberDto{
 @IsString() @MaxLength(100) text!:string;
 @IsIn(familyParts) part!:string;
 @IsString() @MaxLength(2000) meaning!:string;
 @IsString() @MaxLength(400) collocation!:string;
 @IsString() @MaxLength(4000) example!:string;
}
class FamilyDto extends MemberDto{
 @IsString() @MaxLength(120) label!:string;
}
class AnswerDto{
 @IsUUID() id!:string;
 @IsString() @MaxLength(100) memberId!:string;
 @IsInt() @Min(0) @Max(3) selected!:number;
}
function memberData(dto:MemberDto){
 const normalized=familyHeadword(dto.text),meaning=dto.meaning.trim(),example=dto.example.trim(),collocation=dto.collocation.trim();
 if(!normalized||!meaning||!familyBlank(example,normalized))throw new BadRequestException('请输入单词、词性、释义，并提供恰好出现该完整词形一次的例句');
 return {text:normalized,normalized,part:dto.part,meaning,collocation,example,source:'manual'};
}
@Controller('word-families')
export class WordFamilyController{
 constructor(private readonly db:Database){}
 @Get() async list(@Query('word') word?:string){
  const normalized=word===undefined?undefined:familyHeadword(word);
  if(word!==undefined&&!normalized)return [];
  const families=await this.db.wordFamily.findMany({where:normalized?{members:{some:{normalized}}}:{},include:{members:{orderBy:[{source:'desc'},{id:'asc'}]}},orderBy:{root:'asc'}});
  const keys=[...new Set(families.flatMap(f=>f.members.map(m=>m.normalized)))];
  const personal=await this.db.word.findMany({where:{normalized:{in:keys}},select:{id:true,normalized:true,mastery:true,meaning:true,part:true}});
  const index=new Map(personal.map(w=>[w.normalized,w]));
  return families.map(f=>({...f,members:f.members.map(m=>({...m,personal:index.get(m.normalized)||null}))}));
 }
 @Post() async create(@Body() dto:FamilyDto){
  const data=memberData(dto),label=dto.label.trim();if(!label)throw new BadRequestException('请填写词族主题');
  return this.db.$transaction(async tx=>{
   const existing=await tx.wordFamily.findUnique({where:{normalized:data.normalized}});
   if(existing)throw new ConflictException('同名词族已存在');
   return tx.wordFamily.create({data:{root:data.text,normalized:data.normalized,label,source:'manual',members:{create:data}}});
  });
 }
 @Post(':id/members') async add(@Param('id') id:string,@Body() dto:MemberDto){
  const data=memberData(dto);
  return this.db.$transaction(async tx=>{
   if(!await tx.wordFamily.findUnique({where:{id},select:{id:true}}))throw new NotFoundException('词族不存在');
   const result=await tx.wordFamilyMember.createMany({data:[{familyId:id,...data}],skipDuplicates:true});
   if(!result.count)throw new ConflictException('该词族已有此词形');
   return {ok:true};
  });
 }
 @Post('members/:id/collect') async collect(@Param('id') id:string,@Headers('content-type') contentType?:string,@Headers('sec-fetch-site') fetchSite?:string){
  if(fetchSite==='cross-site')throw new ForbiddenException('不允许由其他网站修改个人词库');
  if(contentType?.split(';',1)[0].trim().toLowerCase()!=='application/json')throw new UnsupportedMediaTypeException('请使用 JSON 请求');
  return this.db.$transaction(async tx=>{
   const member=await tx.wordFamilyMember.findUnique({where:{id}});if(!member)throw new NotFoundException('词族成员不存在');
   await registerLexemes(tx,[{text:member.text}]);
   const created=await tx.word.createMany({data:[{text:member.text,normalized:member.normalized,lexemeKey:normalizeStoryTerm(member.text),part:member.part,meaning:member.meaning,example:member.example}],skipDuplicates:true});
   const word=await tx.word.findUnique({where:{normalized:member.normalized},select:{id:true,mastery:true}});
   if(!word)throw new ConflictException('词条创建失败');
   return {wordId:word.id,created:created.count===1,mastery:word.mastery};
  });
 }
 @Get(':id/questions') async questions(@Param('id') id:string){
  const members=await this.db.wordFamilyMember.findMany({where:{familyId:id},orderBy:{id:'asc'}});
  const recent=await this.db.wordFamilyAttempt.findMany({where:{familyId:id},orderBy:[{createdAt:'desc'},{id:'desc'}],take:500,select:{memberId:true,correct:true}});
  const questions=members.flatMap(m=>{const q=familyQuestion(m,members);return q?[q]:[]});
  return rankFamilyQuestions(questions,recent).slice(0,10).map(({id,prompt,options,part,meaning})=>({id,prompt,options,part,meaning}));
 }
 @Get('stats') async stats(){
  const rows=await this.db.wordFamilyAttempt.groupBy({by:['familyId','correct'],_count:{_all:true}});
  const out=new Map<string,{familyId:string;total:number;correct:number}>();
  for(const row of rows){const item=out.get(row.familyId)||{familyId:row.familyId,total:0,correct:0};item.total+=row._count._all;if(row.correct)item.correct+=row._count._all;out.set(row.familyId,item)}
  return [...out.values()];
 }
 @Post(':id/answers') async answer(@Param('id') id:string,@Body() dto:AnswerDto){
  const members=await this.db.wordFamilyMember.findMany({where:{familyId:id},orderBy:{id:'asc'}});
  const member=members.find(m=>m.id===dto.memberId),q=member&&familyQuestion(member,members);
  if(!q||dto.selected>=q.options.length)throw new BadRequestException('题目或选项无效');
  const row=await this.db.wordFamilyAttempt.upsert({where:{id:dto.id},create:{id:dto.id,memberId:dto.memberId,familyId:id,prompt:q.prompt,options:q.options,selected:dto.selected,answer:q.answer,correct:dto.selected===q.answer},update:{}});
  if(row.memberId!==dto.memberId||row.familyId!==id||row.selected!==dto.selected)throw new ConflictException('答题编号冲突');
  return {correct:row.correct,answer:row.answer,example:q.example,meaning:q.meaning,part:q.part,collocation:q.collocation};
 }
}
