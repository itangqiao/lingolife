import { BadRequestException, ConflictException } from '@nestjs/common';
import { Prisma, type PrismaClient } from '@prisma/client';
import { createHash } from 'node:crypto';
import { coreReadingUnits } from './core-reading-content';
import { adaptiveReadingUnits } from '../plans/adaptive-reading-content';
import { normalizeWord,normalizeName } from '../../../shared/normalize';
import { normalizeStoryTerm } from '../../story/story-forms';
import { registerLexemes } from '../../../shared/shared-lexicon';
import { widerLevelUnits } from '../../immersion/wider-level-content';
import { spiralCafeUnits } from '../../practice/spiral-cafe-content';
const units=[...coreReadingUnits,...adaptiveReadingUnits,...widerLevelUnits,...spiralCafeUnits];
type Input={surface:string;paragraph:number;meaning:string};
const tokenPattern=/[A-Za-z]+(?:['’-][A-Za-z]+)*/g;
export function resolveCapture(unitId:string,level:string,input:Input){
 const unit=units.find(u=>u.id===unitId&&u.level===level);
 const context=unit?.series?.reading[input.paragraph-1]?.en;
 if(!context||!Number.isInteger(input.paragraph)||input.paragraph<1)throw new BadRequestException('阅读段落不存在');
 const surface=normalizeStoryTerm(input.surface),meaning=input.meaning.trim();
 if(!surface||surface.length>200||meaning.length>2000)throw new BadRequestException('词汇或释义无效');
 const tokens=(context.match(tokenPattern)||[]).map(normalizeStoryTerm);
 const item=unit!.items.find(i=>normalizeStoryTerm(i.phrase)===surface);
 const actual=normalizeStoryTerm(context);
 // Match a single actual token, or an authored phrase at a whole-word boundary.
 const parts=surface.split(' ');
 const phraseExists=parts.every(p=>/^[a-z]+(?:['-][a-z]+)*$/.test(p))&&tokens.some((_,i)=>parts.every((p,j)=>tokens[i+j]===p));
 if(!tokens.includes(surface)&&(!item||!phraseExists||!actual.includes(surface)))throw new BadRequestException('该词或目标搭配未出现在本段');
 const name='阅读生词 · '+level;
 const id=createHash('sha256').update(JSON.stringify([unitId,level,input.paragraph,surface,meaning])).digest('hex');
 return {id,unitId,level,paragraph:input.paragraph,surface,meaning,context,name,nameKey:normalizeName(name),normalized:normalizeWord(surface),part:item?.core?.pos||''};
}
export async function captureReadingWord(db:PrismaClient,unitId:string,level:string,input:Input){
 const c=resolveCapture(unitId,level,input);
 try{return await db.$transaction(async tx=>{
  await registerLexemes(tx,[{text:c.surface}]);
  // A pre-existing personal word retains all definitions, examples and mastery.
  await tx.word.createMany({data:[{text:c.surface,normalized:c.normalized,lexemeKey:normalizeStoryTerm(c.surface),meaning:c.meaning,example:c.context,part:c.part,mastery:'NEW'}],skipDuplicates:true});
  const word=await tx.word.findUniqueOrThrow({where:{normalized:c.normalized}});
  // Only fill a previously empty definition when explicitly confirmed. Preserve existing example.
  if(!word.meaning.trim()&&c.meaning)await tx.word.updateMany({where:{id:word.id,meaning:word.meaning},data:{meaning:c.meaning}});
  await tx.bank.createMany({data:[{name:c.name,nameKey:c.nameKey}],skipDuplicates:true});
  const bank=await tx.bank.findUniqueOrThrow({where:{nameKey:c.nameKey}});
  await tx.bankWord.createMany({data:[{bankId:bank.id,wordId:word.id}],skipDuplicates:true});
  const created=await tx.coreReadingCapture.createMany({data:[{id:c.id,wordId:word.id,unitId:c.unitId,level:c.level,paragraph:c.paragraph,surface:c.surface,meaning:c.meaning,context:c.context}],skipDuplicates:true});
  const savedWord=await tx.word.findUniqueOrThrow({where:{id:word.id}});
  const schedule=await tx.reviewSchedule.findUnique({where:{wordId:word.id}});
  return {id:c.id,wordId:word.id,bankId:bank.id,bankName:bank.name,created:created.count===1,meaning:savedWord.meaning,mastery:savedWord.mastery,reviewReady:!!savedWord.meaning.trim(),dueAt:schedule?.dueAt??null,contextMeaning:c.meaning,notice:'原有释义、例句、星级及复习计划保留；新增语境释义独立存档。'};
 },{isolationLevel:Prisma.TransactionIsolationLevel.Serializable})}catch(e){if(e instanceof Prisma.PrismaClientKnownRequestError&&['P2002','P2034'].includes(e.code))throw new ConflictException('保存冲突，请重试');throw e}
}
export async function readingCaptureList(db:PrismaClient,level:string,unitId?:string){
 if(unitId&&!units.some(u=>u.id===unitId&&u.level===level))throw new BadRequestException('无效阅读课程');
 const rows=await db.coreReadingCapture.findMany({where:{level,...(unitId?{unitId}:{})},orderBy:[{createdAt:'desc'},{id:'asc'}],take:200,include:{word:{select:{text:true,meaning:true,mastery:true,reviewSchedule:{select:{dueAt:true}}}}}});
 return {items:rows,total:await db.coreReadingCapture.count({where:{level,...(unitId?{unitId}:{})}}),notice:'最近200条收藏语境。各次收藏可保留独立释义；已有释义的词可进入个人词库复习。'};
}
