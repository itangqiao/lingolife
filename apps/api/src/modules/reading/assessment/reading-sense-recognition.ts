import {BadRequestException,ConflictException,NotFoundException} from '@nestjs/common';
import {Prisma,type PrismaClient} from '@prisma/client';
import {createHash} from 'node:crypto';
import {readingPassages} from '../materials/reading-lab-content';
import {passageDigest,gradeReading} from '../materials/reading-lab';
import {readingSenseLocation,readingSenseContext,parseSenseRecognition,sameSenseRecognition} from './reading-sense-rules';
type Db=Prisma.TransactionClient;
const recognized=['PASSIVE','LEARNING','ACTIVE'] as const;
const eligible=(term:string):Prisma.WordSenseWhereInput=>({archivedAt:null,mastery:{in:[...recognized]},word:{normalized:term}});
const hash=(value:string)=>createHash('sha256').update(value).digest('hex');
async function contextFor(db:Db,sessionId:string,term:string,paragraph:number){
 const session=await db.readingLabSession.findUnique({where:{id:sessionId}});
 if(!session)throw new NotFoundException('阅读训练不存在');
 if(session.assessment||session.strategy!=='full'||!session.finishedAt||!session.readingSeconds||!Array.isArray(session.answers))throw new ConflictException('仅已完成的普通全文阅读支持义项自评');
 const passage=readingPassages.find(p=>p.id===session.passageId);
 if(!passage||passage.level!==session.level||passageDigest(passage)!==session.passageDigest)throw new ConflictException('文章版本已变化');
 const grade=gradeReading(passage,session.answers as number[]);
 if(grade.correct!==session.correct||grade.total!==session.total)throw new ConflictException('阅读结果校验失败');
 const context=readingSenseContext(passage.paragraphs,term,paragraph);
 if(!context)throw new BadRequestException('目标词未出现在所选段落');
 return {passageId:passage.id,passageDigest:session.passageDigest,bodyHash:hash(passage.paragraphs.join('\n\n').trim()),context};
}
const keyFor=(sessionId:string,term:string,paragraph:number)=>({sessionId_term_paragraph:{sessionId,term,paragraph}});
export async function readReadingSenseRecognition(db:PrismaClient,sessionId:string,term:unknown,paragraph:unknown){
 const location=readingSenseLocation(term,paragraph);
 if(!location)throw new BadRequestException('无效目标词或段落');
 return db.$transaction(async tx=>{
  const snapshot=await contextFor(tx,sessionId,location.term,location.paragraph);
  const saved=await tx.readingSenseRecognition.findUnique({where:keyFor(sessionId,location.term,location.paragraph)});
  const rows=saved?[]:await tx.wordSense.findMany({where:eligible(location.term),orderBy:[{part:'asc'},{id:'asc'}],select:{id:true,fingerprint:true,part:true,meaning:true,mastery:true}});
  return {context:snapshot.context,items:rows.filter(row=>row.meaning.trim()),saved};
 },{isolationLevel:Prisma.TransactionIsolationLevel.RepeatableRead});
}
export async function saveReadingSenseRecognition(db:PrismaClient,sessionId:string,raw:unknown){
 const input=parseSenseRecognition(raw);
 if(!input)throw new BadRequestException('无效义项自评');
 const where=keyFor(sessionId,input.term,input.paragraph);
 return db.$transaction(async tx=>{
  async function existing(){
   const row=await tx.readingSenseRecognition.findUnique({where});
   if(row&&!sameSenseRecognition(row,input!))throw new ConflictException('本段此词已有不同自评，请读取已保存记录');
   return row;
  }
  const old=await existing();if(old)return old;
  const snapshot=await contextFor(tx,sessionId,input.term,input.paragraph);
  await tx.$queryRaw`SELECT id FROM "WordSense" WHERE id = ${input.senseId} FOR UPDATE`;
  const replay=await existing();if(replay)return replay;
  const sense=await tx.wordSense.findFirst({where:{...eligible(input.term),id:input.senseId,fingerprint:input.senseFingerprint}});
  if(!sense||!sense.meaning.trim())throw new ConflictException('义项已变化或尚未标记理解，请重新读取');
  const id=hash(JSON.stringify([sessionId,input.term,input.paragraph]));
  await tx.readingSenseRecognition.createMany({data:[{id,sessionId,...snapshot,paragraph:input.paragraph,term:input.term,senseId:sense.id,senseFingerprint:sense.fingerprint,part:sense.part,meaning:sense.meaning,result:input.result}],skipDuplicates:true});
  const saved=await existing();if(!saved)throw Error('义项自评保存失败');
  return saved;
 },{isolationLevel:Prisma.TransactionIsolationLevel.ReadCommitted});
}
