import { BadRequestException, Body, ConflictException, Controller, Get, Injectable, NotFoundException, OnModuleDestroy, Param, Patch, Post, Res } from '@nestjs/common';
import { Mastery, Prisma, PrismaClient } from '@prisma/client';
import { ArrayMaxSize, ArrayMinSize, IsArray, IsEnum, IsInt, IsOptional, IsString, Min, MaxLength, ValidateNested } from 'class-validator';
import { Type } from 'class-transformer';
import { normalizeName, normalizeWord } from './normalize';
import { parseLegacy } from './legacy';
import { ReviewGrade, scheduleReview } from './review';
import { createHash } from 'node:crypto';
import type { Response } from 'express';
class BankDto { @IsString() @MaxLength(120) name!: string; }
class WordDto { @IsString() @MaxLength(200) text!: string; @IsOptional() @IsString() @MaxLength(2000) meaning?: string; @IsOptional() @IsString() @MaxLength(4000) example?: string; }
class ImportDto { @IsArray() @ArrayMinSize(1) @ArrayMaxSize(5000) @ValidateNested({each:true}) @Type(() => WordDto) words!: WordDto[]; }
class MasteryDto { @IsEnum(Mastery) mastery!: Mastery; }
class ReviewDto { @IsEnum(ReviewGrade) grade!: ReviewGrade; @IsInt() @Min(0) expectedCount!: number; }
@Injectable()
export class Database extends PrismaClient implements OnModuleDestroy { async onModuleDestroy() { await this.$disconnect(); } }
@Controller()
export class AppController {
  constructor(private readonly db: Database) {}
  @Get('health') health() { return { ok: true }; }
  @Get('reviews') async reviews() {
    const setting = await this.db.appSetting.findUnique({where:{id:1}});
    const bankId = setting?.currentBankId;
    const scope: Prisma.WordWhereInput = bankId ? {banks:{some:{bankId}}} : {};
    const where: Prisma.WordWhereInput = {...scope, OR:[{reviewDue:null},{reviewDue:{lte:new Date()}}]};
    const [due, words, totals] = await Promise.all([
      this.db.word.count({where}),
      this.db.word.findMany({where,orderBy:[{reviewDue:{sort:'asc',nulls:'first'}},{id:'asc'}],take:20,select:{id:true,text:true,meaning:true,example:true,reviewCount:true}}),
      this.db.word.aggregate({where:scope,_sum:{reviewCount:true}})
    ]);
    return {due, words, completed:totals._sum.reviewCount ?? 0};
  }
  @Post('words/:id/review') async review(@Param('id') id:string,@Body() dto:ReviewDto) {
    const word = await this.db.word.findUnique({where:{id}});
    if (!word) throw new NotFoundException('词汇不存在');
    if (word.reviewCount !== dto.expectedCount || (word.reviewDue && word.reviewDue.getTime() > Date.now())) throw new ConflictException('这张复习卡已更新，请刷新队列');
    const schedule = scheduleReview(word.reviewStep,dto.grade);
    const result = await this.db.word.updateMany({where:{id,reviewCount:dto.expectedCount},data:{...schedule,reviewCount:{increment:1}}});
    if (!result.count) throw new ConflictException('这张复习卡已更新，请刷新队列');
    return {reviewDue:schedule.reviewDue,reviewStep:schedule.reviewStep};
  }
  @Get('banks') async list() {
    const [banks, settings] = await Promise.all([this.db.bank.findMany({orderBy:{createdAt:'asc'},include:{words:{include:{word:true}}}}), this.db.appSetting.findUnique({where:{id:1}})]);
    return {currentBankId: settings?.currentBankId ?? null, banks: banks.map(b => ({id:b.id,name:b.name,words:b.words.map(x=>x.word)}))};
  }
  @Post('banks') async create(@Body() dto: BankDto) {
    const name = dto.name.trim().replace(/\s+/gu, ' '); if (!name) throw new BadRequestException('请输入词库名称');
    const nameKey = normalizeName(name);
    try { return await this.db.bank.create({data:{name,nameKey}}); }
    catch (e) { if (e instanceof Prisma.PrismaClientKnownRequestError && e.code==='P2002') throw new BadRequestException('同名词库已存在'); throw e; }
  }
  @Post('banks/:id/select') async select(@Param('id') id: string) {
    if (!await this.db.bank.findUnique({where:{id}})) throw new NotFoundException('词库不存在');
    await this.db.appSetting.upsert({where:{id:1},create:{id:1,currentBankId:id},update:{currentBankId:id}}); return {ok:true};
  }
  @Post('banks/:id/words') async importWords(@Param('id') id:string,@Body() dto:ImportDto) {
    const unique = new Map<string,WordDto>();
    for (const w of dto.words) {const normalized=normalizeWord(w.text); if (!normalized) throw new BadRequestException('词汇不能为空'); if (!unique.has(normalized)) unique.set(normalized,w);}
    if (!await this.db.bank.findUnique({where:{id}})) throw new NotFoundException('词库不存在');
    return this.db.$transaction(async tx=>{
      const entries = [...unique.entries()];
      await tx.word.createMany({data:entries.map(([normalized,w])=>({text:w.text.trim().replace(/\s+/gu,' '),normalized,meaning:w.meaning?.trim()||'',example:w.example?.trim()||''})),skipDuplicates:true});
      const words=await tx.word.findMany({where:{normalized:{in:entries.map(([key])=>key)}},select:{id:true}});
      const result=await tx.bankWord.createMany({data:words.map(word=>({bankId:id,wordId:word.id})),skipDuplicates:true});
      return {added:result.count,duplicates:dto.words.length-unique.size,existing:unique.size-result.count};
    },{timeout:60000});
  }
  @Post('legacy/preview') async previewLegacy(@Body() payload: unknown) {
    const data=parseLegacy(payload); const existingWords=await this.db.word.findMany({where:{normalized:{in:data.words.map(w=>w.normalized)}},select:{normalized:true}});
    const existingBanks=await this.db.bank.findMany({where:{nameKey:{in:data.banks.map(b=>b.nameKey)}},select:{nameKey:true}});
    const digest=createHash('sha256').update(JSON.stringify(payload)).digest('hex');
    return {words:data.words.length,banks:data.banks.length,existingWords:existingWords.length,existingBanks:existingBanks.length,hasReading:data.hasReading,alreadyImported:!!(await this.db.legacyBackup.findUnique({where:{digest}}))};
  }
  @Post('legacy/import') async importLegacy(@Body() payload: unknown) {
    const data=parseLegacy(payload);const digest=createHash('sha256').update(JSON.stringify(payload)).digest('hex');
    return this.db.$transaction(async tx=>{
      if(await tx.legacyBackup.findUnique({where:{digest}}))throw new BadRequestException('这份备份已经导入过');
      await tx.legacyBackup.create({data:{digest,payload:payload as Prisma.InputJsonValue}});
      let createdWords=0,createdBanks=0,addedLinks=0;
      for(let i=0;i<data.words.length;i+=1000){let batch=data.words.slice(i,i+1000);let result=await tx.word.createMany({data:batch,skipDuplicates:true});createdWords+=result.count;}
      const words=await tx.word.findMany({where:{normalized:{in:data.words.map(w=>w.normalized)}},select:{id:true,normalized:true}});const wordIds=new Map(words.map(w=>[w.normalized,w.id]));let selectedId:string|null=null;
      for(const b of data.banks){let existing=await tx.bank.findUnique({where:{nameKey:b.nameKey}});if(!existing){await tx.bank.createMany({data:[{name:b.name,nameKey:b.nameKey}],skipDuplicates:true});existing=await tx.bank.findUniqueOrThrow({where:{nameKey:b.nameKey}});createdBanks++;}if(b.sourceId===data.currentBankId)selectedId=existing.id;
        for(let i=0;i<b.words.length;i+=1000){const batch=b.words.slice(i,i+1000).map(key=>({bankId:existing!.id,wordId:wordIds.get(key)!}));if(batch.length)addedLinks+=(await tx.bankWord.createMany({data:batch,skipDuplicates:true})).count;}}
      if(selectedId){const settings=await tx.appSetting.findUnique({where:{id:1}});if(!settings?.currentBankId)await tx.appSetting.upsert({where:{id:1},create:{id:1,currentBankId:selectedId},update:{currentBankId:selectedId}})}
      return {createdWords,createdBanks,addedLinks,archived:true};
    },{timeout:120000});
  }
  @Get('legacy/backups') async legacyBackups(){return this.db.legacyBackup.findMany({select:{id:true,importedAt:true},orderBy:{importedAt:'desc'}})}
  @Get('legacy/backups/:id') async downloadLegacy(@Param('id') id:string,@Res({passthrough:true}) response:Response){const backup=await this.db.legacyBackup.findUnique({where:{id}});if(!backup)throw new NotFoundException('备份不存在');response.setHeader('Content-Disposition','attachment; filename="lingolife-original-backup.json"');return backup.payload}
  @Patch('words/:id/mastery') async mastery(@Param('id') id:string,@Body() dto:MasteryDto) {
    try {return await this.db.word.update({where:{id},data:{mastery:dto.mastery}})} catch(e) {if(e instanceof Prisma.PrismaClientKnownRequestError&&e.code==='P2025')throw new NotFoundException('词汇不存在');throw e;}
  }
}
