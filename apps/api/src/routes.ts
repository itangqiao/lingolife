import { BadRequestException, Body, Controller, Get, Injectable, NotFoundException, OnModuleDestroy, Param, Patch, Post } from '@nestjs/common';
import { Mastery, Prisma, PrismaClient } from '@prisma/client';
import { ArrayMaxSize, ArrayMinSize, IsArray, IsEnum, IsOptional, IsString, MaxLength, ValidateNested } from 'class-validator';
import { Type } from 'class-transformer';
import { normalizeName, normalizeWord } from './normalize';
class BankDto { @IsString() @MaxLength(120) name!: string; }
class WordDto { @IsString() @MaxLength(200) text!: string; @IsOptional() @IsString() @MaxLength(2000) meaning?: string; @IsOptional() @IsString() @MaxLength(4000) example?: string; }
class ImportDto { @IsArray() @ArrayMinSize(1) @ArrayMaxSize(5000) @ValidateNested({each:true}) @Type(() => WordDto) words!: WordDto[]; }
class MasteryDto { @IsEnum(Mastery) mastery!: Mastery; }
@Injectable()
export class Database extends PrismaClient implements OnModuleDestroy { async onModuleDestroy() { await this.$disconnect(); } }
@Controller()
export class AppController {
  constructor(private readonly db: Database) {}
  @Get('health') health() { return { ok: true }; }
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
  @Patch('words/:id/mastery') async mastery(@Param('id') id:string,@Body() dto:MasteryDto) {
    try {return await this.db.word.update({where:{id},data:{mastery:dto.mastery}})} catch(e) {if(e instanceof Prisma.PrismaClientKnownRequestError&&e.code==='P2025')throw new NotFoundException('词汇不存在');throw e;}
  }
}
