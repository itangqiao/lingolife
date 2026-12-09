import { BadRequestException, ConflictException, NotFoundException } from '@nestjs/common';
import { Prisma, type PrismaClient } from '@prisma/client';
import { createHash } from 'node:crypto';
import { readExampleCandidates, type ExampleCandidate } from './sense-example-candidates';
import { maskHeadword } from './personal-sense-quiz';

type SourceInput={sourceId?:string;sourceLocation?:string};
export function exampleSource(example:string,input:SourceInput,candidates:readonly ExampleCandidate[]){
  if(input.sourceId===undefined&&input.sourceLocation===undefined)return {sourceKind:'manual'};
  if(!input.sourceId||!input.sourceLocation)throw new BadRequestException('请选择完整出处');
  const candidate=candidates.find(c=>c.sourceId===input.sourceId&&c.location===input.sourceLocation&&c.example===example);
  if(!candidate)throw new ConflictException('语料来源已变化或例句已编辑，请重新选择，或以人工例句保存');
  return {sourceKind:candidate.source,sourceId:candidate.sourceId,sourceLabel:candidate.label,sourceLocation:candidate.location,sourceLevel:candidate.level};
}
export const exampleHash=(text:string)=>createHash('md5').update(text).digest('hex');
export async function recordSenseExample(tx:Prisma.TransactionClient,senseId:string,fingerprint:string,example:string,source:ReturnType<typeof exampleSource>){
  if(!example.trim())return;
  const textHash=exampleHash(example);
  await tx.wordSenseExample.createMany({data:[{senseId,senseFingerprint:fingerprint,text:example,textHash,...source}],skipDuplicates:true});
  const existing=await tx.wordSenseExample.findUniqueOrThrow({where:{senseId_senseFingerprint_textHash:{senseId,senseFingerprint:fingerprint,textHash}}});
  if(existing.text!==example)throw new ConflictException('例句指纹冲突，请重新输入');
  if(existing.archivedAt)await tx.wordSenseExample.update({where:{id:existing.id},data:{archivedAt:null}});
}
export async function listSenseExamples(db:PrismaClient,wordId:string,senseId:string){
  const sense=await db.wordSense.findFirst({where:{id:senseId,wordId},select:{fingerprint:true,example:true}});
  if(!sense)throw new NotFoundException('义项不存在');
  return db.wordSenseExample.findMany({where:{senseId,senseFingerprint:sense.fingerprint},orderBy:[{createdAt:'asc'},{id:'asc'}]});
}
export async function saveSenseExample(db:PrismaClient,wordId:string,senseId:string,input:{example:string;version:number;text:string;sourceId?:string;sourceLocation?:string},fillPrimary:boolean){
  const example=input.example.trim();
  if(!example||example.length>4000||!maskHeadword(example,input.text)||example.toLocaleLowerCase('en-US')===input.text.trim().toLocaleLowerCase('en-US'))throw new BadRequestException('请提供包含一次完整目标词原形的语境例句');
  return db.$transaction(async tx=>{
    await tx.$queryRaw`SELECT id FROM "WordSense" WHERE id = ${senseId} AND "wordId" = ${wordId} FOR UPDATE`;
    const sense=await tx.wordSense.findFirst({where:{id:senseId,wordId,archivedAt:null,reviewVersion:input.version,word:{text:input.text},...(fillPrimary?{example:''}:{})},select:{id:true,wordId:true,meaning:true,fingerprint:true,word:{select:{text:true,lexemeKey:true,personalSenses:{where:{archivedAt:null},select:{id:true,meaning:true}}}}}});
    if(!sense)throw new ConflictException('义项或词条已变化，请重新读取');
    const candidates=input.sourceId!==undefined||input.sourceLocation!==undefined?(await readExampleCandidates(tx,[sense])).bySense.get(senseId)||[]:[];
    const source=exampleSource(example,input,candidates);
    if(fillPrimary){
      const changed=await tx.wordSense.updateMany({where:{id:senseId,wordId,archivedAt:null,example:'',reviewVersion:input.version,word:{text:input.text}},data:{example,reviewVersion:{increment:1}}});
      if(changed.count!==1)throw new ConflictException('义项已变化，请重新读取');
    }
    await recordSenseExample(tx,senseId,sense.fingerprint,example,source);
    return {ok:true};
  });
}

export type ExampleAction='primary'|'archive'|'restore'|'replace';
export function checkExampleAction(action:ExampleAction,row:{text:string;archivedAt:Date|null},primary:string){
  if(action==='restore'){
    if(!row.archivedAt)throw new ConflictException('例句已经恢复，请刷新');
    return;
  }
  if(row.archivedAt)throw new ConflictException('请先恢复归档例句');
  if((action==='archive'||action==='replace')&&row.text===primary)throw new ConflictException('请先切换主例句，或通过义项编辑器维护主例句');
}
export async function manageSenseExample(db:PrismaClient,wordId:string,senseId:string,exampleId:string,input:{action:ExampleAction;version:number;replacement?:string}){
  return db.$transaction(async tx=>{
    await tx.$queryRaw`SELECT id FROM "WordSense" WHERE id = ${senseId} AND "wordId" = ${wordId} FOR UPDATE`;
    const sense=await tx.wordSense.findFirst({where:{id:senseId,wordId,archivedAt:null,reviewVersion:input.version},select:{fingerprint:true,example:true,word:{select:{text:true}}}});
    if(!sense)throw new ConflictException('义项已变化，请刷新');
    const row=await tx.wordSenseExample.findFirst({where:{id:exampleId,senseId,senseFingerprint:sense.fingerprint}});
    if(!row)throw new NotFoundException('当前义项的例句不存在');
    checkExampleAction(input.action,row,sense.example);
    if(input.action==='primary'){
      if(!maskHeadword(row.text,sense.word.text)||row.text.trim().toLocaleLowerCase('en-US')===sense.word.text.trim().toLocaleLowerCase('en-US'))throw new BadRequestException('请选择包含一次完整目标词原形的语境例句');
      if(row.text!==sense.example){
        await tx.wordSense.update({where:{id:senseId},data:{example:row.text,reviewVersion:{increment:1}}});
      }
    }else if(input.action==='restore'||input.action==='archive'){
      await tx.wordSenseExample.update({where:{id:row.id},data:{archivedAt:input.action==='archive'?new Date():null}});
    }else{
      const replacement=(input.replacement||'').trim();
      if(!replacement||replacement.length>4000||!maskHeadword(replacement,sense.word.text)||replacement.toLocaleLowerCase('en-US')===sense.word.text.trim().toLocaleLowerCase('en-US'))throw new BadRequestException('请提供包含一次完整目标词原形的语境例句');
      if(replacement!==row.text){
        await recordSenseExample(tx,senseId,sense.fingerprint,replacement,{sourceKind:'manual'});
        await tx.wordSenseExample.update({where:{id:row.id},data:{archivedAt:new Date()}});
      }
    }
    return {ok:true};
  });
}
