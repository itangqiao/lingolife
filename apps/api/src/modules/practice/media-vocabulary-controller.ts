import { BadRequestException, Body, Controller, Get, NotFoundException, Param, Post } from '@nestjs/common';
import { IsInt, IsOptional, IsString, Max, MaxLength, Min } from 'class-validator';
import { createHash } from 'node:crypto';
import { Database } from '../../infrastructure/database';
import { normalizeWord } from '../../shared/normalize';
import { normalizeStoryTerm } from '../story/story-forms';
import { registerLexemes } from '../../shared/shared-lexicon';
import { sourceSnapshot } from '../vocabulary/words/vocabulary-management';
import { containsMediaTerm, validMediaTerm, mediaTokens } from './media-vocabulary';
import { analyzeMorphology } from '../../shared/english-morphology';
class MorphologyDto { @IsString() @MaxLength(4000) context!:string; }
const formKey=(value:string)=>validMediaTerm(value)?mediaTokens(value).join(' '):'';
function contextualForms(context:string){return analyzeMorphology(context).filter(t=>t.lemma&&formKey(t.text)&&formKey(t.lemma)).map(t=>({surface:t.text,lemma:t.lemma!}));}
class CaptureDto{
 @IsString() @MaxLength(200) text!:string;
 @IsString() @MaxLength(4000) context!:string;
 @IsString() @MaxLength(200) title!:string;
 @IsString() @MaxLength(250) subtitleName!:string;
 @IsInt() @Min(0) @Max(2147483647) startMs!:number;
 @IsInt() @Min(1) @Max(2147483647) endMs!:number;
 @IsOptional() @IsString() @MaxLength(100) wordId?:string;
 @IsOptional() @IsString() @MaxLength(100) bankId?:string;
 @IsOptional() @IsString() @MaxLength(100) part?:string;
 @IsOptional() @IsString() @MaxLength(2000) meaning?:string;
}
@Controller('practice/media-vocabulary')
export class MediaVocabularyController{
 constructor(private readonly db:Database){}
 @Get('catalog') async catalog(){
  const [words,banks]=await Promise.all([
   this.db.word.findMany({select:{id:true,text:true,meaning:true,part:true,mastery:true,lexeme:{select:{forms:true}},banks:{select:{bankId:true}}},orderBy:{normalized:'asc'}}),
   this.db.bank.findMany({select:{id:true,name:true},orderBy:{name:'asc'}})
  ]);
  return {words:words.map(({banks,lexeme,...word})=>({...word,forms:lexeme?.forms||[],bankIds:banks.map(b=>b.bankId)})),banks:banks.map(b=>({...b,writable:!sourceSnapshot(b.name)}))};
 }
 @Post('morphology') morphology(@Body() dto:MorphologyDto){return contextualForms(dto.context)}
 @Get('words/:id') async history(@Param('id') id:string){
  return this.db.mediaVocabularyCapture.findMany({where:{wordId:id},orderBy:[{createdAt:'desc'},{id:'desc'}],take:50});
 }
 @Post('captures') async capture(@Body() dto:CaptureDto){
  const text=dto.text.trim().replace(/\s+/gu,' '),context=dto.context.trim(),title=dto.title.trim(),subtitleName=dto.subtitleName.trim();
  if(!validMediaTerm(text)||!containsMediaTerm(context,text)||!title||!subtitleName||dto.endMs<=dto.startMs)throw new BadRequestException('请选择当前字幕中的完整词形或连续短语，并填写有效来源');
  const normalized=normalizeWord(text);
  return this.db.$transaction(async tx=>{
   if(dto.bankId){const bank=await tx.bank.findUnique({where:{id:dto.bankId}});if(!bank)throw new NotFoundException('词库不存在');if(sourceSnapshot(bank.name))throw new BadRequestException('来源快照禁止添加成员，请选择自定义词库')}
   let word=dto.wordId?await tx.word.findUnique({where:{id:dto.wordId}}):await tx.word.findUnique({where:{normalized}});
   let matchKind='exact';
   if(dto.wordId){
    if(!word)throw new BadRequestException('词条不存在，请重新加载词库');
    const key=formKey(word.text),surface=formKey(text);
    if(key!==surface){
     if(!key||key.includes(' ')||surface.includes(' '))throw new BadRequestException('仅支持单词原形关联');
     const lexeme=word.lexemeKey?await tx.lexeme.findUnique({where:{normalized:word.lexemeKey},select:{forms:true}}):null;
     if(lexeme?.forms.some(form=>formKey(form)===surface))matchKind='recorded';
     else if(contextualForms(context).some(t=>formKey(t.surface)===surface&&formKey(t.lemma)===key))matchKind='inferred';
     else throw new BadRequestException('该词形缺少关联依据，请重新选择');
    }
   }
   if(!word){
    await registerLexemes(tx,[{text}]);
    await tx.word.createMany({data:[{text,normalized,lexemeKey:normalizeStoryTerm(text)||null,meaning:dto.meaning?.trim()||'',part:dto.part?.trim()||'',example:context}],skipDuplicates:true});
    word=await tx.word.findUnique({where:{normalized}});
   }
   if(!word)throw new BadRequestException('词条创建失败，请重试');
   if(dto.bankId)await tx.bankWord.createMany({data:[{bankId:dto.bankId,wordId:word.id}],skipDuplicates:true});
   const id=createHash('sha256').update(JSON.stringify([word.id,title,subtitleName,dto.startMs,dto.endMs,context])).digest('hex');
   const captured=await tx.mediaVocabularyCapture.createMany({data:[{id,wordId:word.id,surface:text,matchKind,context,title,subtitleName,startMs:dto.startMs,endMs:dto.endMs}],skipDuplicates:true});
   if(captured.count)await tx.vocabularyEncounter.createMany({data:[{id:'media:'+id,wordId:word.id,kind:'media_capture'}],skipDuplicates:true});
   return {wordId:word.id,created:captured.count===1};
  });
 }
}
