import {BadGatewayException,BadRequestException,Body,ConflictException,Controller,Get,Headers,HttpException,HttpStatus,NotFoundException,Param,Post,Query} from '@nestjs/common';
import {IsBoolean,IsIn,IsInt,IsObject,IsString,IsUUID,Max,MaxLength,Min} from 'class-validator';
import {Prisma} from '@prisma/client';
import {Database} from '../../infrastructure/database';
import {apiReply,codexReply} from '../immersion/chat';
import {sentenceTokens,sentenceKey,validSentence,validatePersonalAnalysis,presetAnalysis,parseSentenceAnalysis,sentenceAnalysisInstruction} from './personal-sentence';
class CreateDto{
 @IsString() @MaxLength(2000) sentence!:string;
 @IsString() @MaxLength(120) title!:string;
 @IsString() @MaxLength(500) source!:string;
}
class CollectDto{@IsString() @MaxLength(100) lessonId!:string}
class SaveDto{
 @IsInt() @Min(0) version!:number;
 @IsObject() analysis!:Record<string,unknown>;
}
import {sentenceReadingRatings,sentenceReadingFocuses,validSentenceReadingAssessment} from '../reading/assessment/sentence-reading-assessment';
class ReadingAttemptDto{
 @IsUUID() id!:string;
 @IsInt() @Min(1) @Max(2147483647) version!:number;
 @IsIn(sentenceReadingRatings) rating!:string;
 @IsIn(sentenceReadingFocuses) focus!:string;
}
class ArchiveDto{@IsBoolean() archived!:boolean}
class AnalyzeDto{@IsIn(['api','codex']) provider!:'api'|'codex';@IsBoolean() consent!:boolean}
const running=new Set<string>();
const latest={orderBy:{version:'desc' as const},take:1};
@Controller('personal-sentences')
export class PersonalSentenceController{
 constructor(private readonly db:Database){}
 @Get() async list(@Query('q') q?:string,@Query('archived') archived?:string,@Query('page') page?:string){
  if(q!==undefined&&(typeof q!=='string'||q.length>200))throw new BadRequestException('搜索词过长');
  if(archived!==undefined&&!['true','false'].includes(archived))throw new BadRequestException('无效归档筛选');
  const n=page===undefined?1:Number(page);if(!Number.isInteger(n)||n<1||n>10000)throw new BadRequestException('无效页码');
  const where:Prisma.PersonalSentenceWhereInput={archivedAt:archived==='true'?{not:null}:null,...(q?.trim()?{OR:[{sentence:{contains:q.trim(),mode:'insensitive'}},{title:{contains:q.trim(),mode:'insensitive'}},{source:{contains:q.trim(),mode:'insensitive'}}]}:{})};
  const [total,items]=await this.db.$transaction([this.db.personalSentence.count({where}),this.db.personalSentence.findMany({where,orderBy:[{updatedAt:'desc'},{id:'asc'}],skip:(n-1)*30,take:30,select:{id:true,sentence:true,title:true,source:true,version:true,archivedAt:true,updatedAt:true}})]);
  return {total,items,page:n};
 }
 @Get(':id') async get(@Param('id') id:string){
  const row=await this.db.personalSentence.findUnique({where:{id},include:{analyses:latest}});
  if(!row)throw new NotFoundException('收藏句不存在');
  const {analyses,...entry}=row;return {...entry,tokens:sentenceTokens(entry.sentence),analysis:analyses[0]?.data??null};
 }
 @Post() async create(@Body() dto:CreateDto){
  const sentence=dto.sentence.trim();if(!validSentence(sentence))throw new BadRequestException('请输入英文句子，最多2000字符、180个词段');
  const key=sentenceKey(sentence);
  const row=await this.db.personalSentence.upsert({where:{key},create:{key,sentence,title:dto.title.trim(),source:dto.source.trim()},update:{}});
  return this.get(row.id);
 }
 @Post('collect') async collect(@Body() dto:CollectDto){
  const preset=presetAnalysis(dto.lessonId);if(!preset)throw new BadRequestException('预设句不存在');
  const {sentence,title,source,analysis}=preset,key=sentenceKey(sentence);
  const row=await this.db.personalSentence.upsert({where:{key},create:{key,sentence,title,source,version:1,analyses:{create:{version:1,data:analysis as unknown as Prisma.InputJsonObject}}},update:{}});
  return this.get(row.id);
 }
 @Post(':id/analysis') async save(@Param('id') id:string,@Body() dto:SaveDto){
  await this.db.$transaction(async tx=>{
   const row=await tx.personalSentence.findUnique({where:{id}});
   if(!row)throw new NotFoundException('收藏句不存在');
   if(row.archivedAt)throw new ConflictException('请先恢复收藏');
   let analysis;try{analysis=validatePersonalAnalysis(dto.analysis,row.sentence)}catch{throw new BadRequestException('解析范围无效：根节点须完整覆盖原句，子节点包含于父节点，同级不可重叠')}
   const next=dto.version+1;
   const existing=await tx.personalSentenceAnalysis.findUnique({where:{sentenceId_version:{sentenceId:id,version:next}}});
   if(existing&&row.version===next&&JSON.stringify(validatePersonalAnalysis(existing.data,row.sentence))===JSON.stringify(analysis))return;
   const changed=await tx.personalSentence.updateMany({where:{id,version:dto.version,archivedAt:null},data:{version:next}});
   if(!changed.count)throw new ConflictException('收藏解析已变化，请重新载入');
   await tx.personalSentenceAnalysis.create({data:{sentenceId:id,version:next,data:analysis as unknown as Prisma.InputJsonObject}});
  });
  return this.get(id);
 }
 @Get(':id/versions') async versions(@Param('id') id:string){
  if(!await this.db.personalSentence.findUnique({where:{id},select:{id:true}}))throw new NotFoundException('收藏句不存在');
  return this.db.personalSentenceAnalysis.findMany({where:{sentenceId:id},orderBy:{version:'desc'},take:30,select:{version:true,data:true,createdAt:true}});
 }
 @Get(':id/reading-progress') async readingProgress(@Param('id') id:string,@Query('version') rawVersion:string){
  const version=Number(rawVersion);
  if(!Number.isInteger(version)||version<1||version>2147483647)throw new BadRequestException('解析版本无效');
  const revision=await this.db.personalSentenceAnalysis.findUnique({where:{sentenceId_version:{sentenceId:id,version}},select:{id:true}});
  if(!revision)throw new NotFoundException('解析版本不存在');
  const where={analysisId:revision.id};
  const [retry,partial,comfortable,recent]=await this.db.$transaction([
   this.db.personalSentenceReadingAttempt.count({where:{...where,rating:'retry'}}),
   this.db.personalSentenceReadingAttempt.count({where:{...where,rating:'partial'}}),
   this.db.personalSentenceReadingAttempt.count({where:{...where,rating:'comfortable'}}),
   this.db.personalSentenceReadingAttempt.findMany({where,orderBy:[{createdAt:'desc'},{id:'desc'}],take:20,select:{id:true,rating:true,focus:true,createdAt:true}})
  ]);
  const counts={retry,partial,comfortable};
  return {version,counts,recent};
 }
 @Post(':id/reading-attempts') async recordReading(@Param('id') id:string,@Body() dto:ReadingAttemptDto){
  if(!validSentenceReadingAssessment(dto.rating,dto.focus))throw new BadRequestException('请选择与理解自评相符的阅读障碍');
  const revision=await this.db.personalSentenceAnalysis.findUnique({where:{sentenceId_version:{sentenceId:id,version:dto.version}},select:{id:true,sentence:{select:{archivedAt:true}}}});
  if(!revision)throw new NotFoundException('解析版本不存在');
  const matches=(row:{analysisId:string;rating:string;focus:string})=>row.analysisId===revision.id&&row.rating===dto.rating&&row.focus===dto.focus;
  const existing=await this.db.personalSentenceReadingAttempt.findUnique({where:{id:dto.id}});
  if(existing){if(!matches(existing))throw new ConflictException('学习记录编号冲突');return existing}
  if(revision.sentence.archivedAt)throw new ConflictException('请先恢复收藏');
  const row=await this.db.personalSentenceReadingAttempt.upsert({where:{id:dto.id},create:{id:dto.id,analysisId:revision.id,rating:dto.rating,focus:dto.focus},update:{}});
  if(!matches(row))throw new ConflictException('学习记录编号冲突');
  return row;
 }
 @Post(':id/archive') async archive(@Param('id') id:string,@Body() dto:ArchiveDto){
  const row=await this.db.personalSentence.findUnique({where:{id}});if(!row)throw new NotFoundException('收藏句不存在');
  if(!!row.archivedAt!==dto.archived)await this.db.personalSentence.updateMany({where:{id,archivedAt:dto.archived?null:{not:null}},data:{archivedAt:dto.archived?new Date():null}});
  return this.get(id);
 }
 @Post(':id/suggest') async suggest(@Param('id') id:string,@Body() dto:AnalyzeDto,@Headers('origin') origin?:string,@Headers('content-type') contentType?:string){
  if(origin&&!/^http:\/\/(127\.0\.0\.1|localhost):5173$/.test(origin))throw new HttpException('不允许此来源使用模型',HttpStatus.FORBIDDEN);
  if(!dto.consent||!contentType?.toLowerCase().startsWith('application/json'))throw new BadRequestException('请确认发送原句');
  const row=await this.db.personalSentence.findUnique({where:{id}});if(!row||row.archivedAt)throw new NotFoundException('有效收藏句不存在');
  if(running.size)throw new HttpException('已有解析请求正在运行',HttpStatus.TOO_MANY_REQUESTS);running.add(id);
  try{
   const prompt=JSON.stringify({sentence:row.sentence,tokens:sentenceTokens(row.sentence)});
   const raw=dto.provider==='codex'?await codexReply([{role:'user',content:prompt}],undefined,sentenceAnalysisInstruction):await apiReply([{role:'user',content:prompt}],undefined,undefined,sentenceAnalysisInstruction);
   try{return {version:row.version,analysis:parseSentenceAnalysis(raw,row.sentence)}}catch{throw new BadGatewayException('模型返回的解析范围或格式无效，未保存任何内容')}
  }finally{running.delete(id)}
 }
}
