import {BadRequestException,ConflictException} from '@nestjs/common';
import {Prisma,type PrismaClient} from '@prisma/client';
import {createHash} from 'node:crypto';
import {reviewEligible} from './collocation-srs';
import {parseRecognitionRound} from './collocation-recognition-rules';
const select={id:true,startedAt:true,finishedAt:true,savedAt:true,items:true} as const;
export async function readRecognitionRounds(db:PrismaClient){
 return db.collocationRecognitionRound.findMany({orderBy:[{savedAt:'desc'},{id:'asc'}],take:10,select});
}
export async function saveRecognitionRound(db:PrismaClient,raw:unknown){
 const input=parseRecognitionRound(raw);
 if(!input)throw new BadRequestException('无效词块速览记录');
 const requestHash=createHash('sha256').update(JSON.stringify(input)).digest('hex');
 return db.$transaction(async tx=>{
  async function existing(){
   const row=await tx.collocationRecognitionRound.findUnique({where:{id:input!.id}});
   if(!row)return null;
   if(row.requestHash!==requestHash)throw new ConflictException('该轮次标识已用于其他记录');
   const {requestHash:_,...saved}=row;return saved;
  }
  const old=await existing();if(old)return old;
  const ids=input.items.map(i=>i.id);
  const links=await tx.wordSenseCollocation.findMany({where:{id:{in:ids}},select:{senseId:true}});
  const senses=[...new Set(links.map(r=>r.senseId))].sort();
  if(senses.length)await tx.$queryRaw(Prisma.sql`SELECT id FROM "WordSense" WHERE id IN (${Prisma.join(senses)}) ORDER BY id FOR UPDATE`);
  const replay=await existing();if(replay)return replay;
  const rows=await tx.wordSenseCollocation.findMany({where:{id:{in:ids}},include:{sense:{select:{fingerprint:true,archivedAt:true}}}});
  const byId=new Map(rows.map(row=>[row.id,row]));
  const items=input.items.map(item=>{
   const row=byId.get(item.id);
   if(!row||row.version!==item.version||!reviewEligible(row))throw new ConflictException('搭配或义项已变化，请重新载入');
   return {...item,phrase:row.phrase,meaning:row.meaning,example:row.sourceText??'',senseFingerprint:row.senseFingerprint,collocationFingerprint:row.fingerprint};
  });
  await tx.collocationRecognitionRound.createMany({data:[{id:input.id,startedAt:new Date(input.startedAt),finishedAt:new Date(input.finishedAt),requestHash,items}],skipDuplicates:true});
  const saved=await existing();if(!saved)throw Error('词块记录保存失败');
  return saved;
 },{isolationLevel:Prisma.TransactionIsolationLevel.ReadCommitted});
}
