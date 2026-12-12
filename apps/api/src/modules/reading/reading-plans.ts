import {BadRequestException,ConflictException} from '@nestjs/common';
import {Prisma,PrismaClient,type ReadingQueuePlan} from '@prisma/client';
import {readQueueEvidenceTx} from './plans/reading-queue-evidence';
import {parsePlanCreate,parsePlanChange,parsePlanReport,parseHistoryPage,matchesPlanReplay,type PlanSnapshot,type ExpectedPlan} from './plans/reading-plan-rules';
const activeKey='active',pageSize=10;
type CurrentEvidence=Awaited<ReturnType<typeof readQueueEvidenceTx>>;
type Evidence=Omit<CurrentEvidence,'vocabulary'>&{vocabulary?:Omit<CurrentEvidence['vocabulary'],'cohort'>&{cohort?:CurrentEvidence['vocabulary']['cohort']}};
const json=(x:unknown)=>x as Prisma.InputJsonValue;
const snapshot=(r:ReadingQueuePlan)=>r.snapshot as unknown as PlanSnapshot;
function parse<T>(fn:()=>T):T{try{return fn()}catch(e){throw new BadRequestException(e instanceof Error?e.message:'无效阅读计划')}}
function conflict():never{throw new ConflictException('阅读计划已在其他设备更新，请刷新后重试')}
function verifyExpected(row:ReadingQueuePlan|null,expected:ExpectedPlan){
 if(expected===null?row!==null:!row||row.id!==expected.id||row.revision!==expected.revision)conflict();
}
async function transaction<T>(db:PrismaClient,work:(tx:Prisma.TransactionClient)=>Promise<T>){
 try{return await db.$transaction(work,{isolationLevel:Prisma.TransactionIsolationLevel.Serializable,timeout:15000})}
 catch(e){if(e instanceof Prisma.PrismaClientKnownRequestError&&['P2034','P2002'].includes(e.code))conflict();throw e}
}
async function evidence(tx:Prisma.TransactionClient,q:PlanSnapshot,now:Date){
 return readQueueEvidenceTx(tx,{createdAt:q.createdAt,items:q.rows.map(({kind,id})=>({kind,id}))},now);
}
function view(row:ReadingQueuePlan,records:Evidence){
 const vocabulary=records.vocabulary;
 return {queue:snapshot(row),revision:row.revision,archivedAt:row.archivedAt?.toISOString()??null,evidence:records.items,asOf:records.asOf,vocabulary:vocabulary?{...vocabulary,cohort:undefined}:null,retentionAvailable:!!row.archivedAt&&Array.isArray(vocabulary?.cohort)};
}
async function freeze(tx:Prisma.TransactionClient,row:ReadingQueuePlan,now:Date){
 const records=await evidence(tx,snapshot(row),now);
 const result=await tx.readingQueuePlan.updateMany({where:{id:row.id,activeKey,revision:row.revision},data:{activeKey:null,archivedAt:now,archivedEvidence:json(records),revision:{increment:1}}});
 if(result.count!==1)conflict();
}
export async function readReadingPlans(db:PrismaClient,rawPage?:unknown){
 const page=parse(()=>parseHistoryPage(rawPage));
 return db.$transaction(async tx=>{
  const [active,total,history]=await Promise.all([tx.readingQueuePlan.findUnique({where:{activeKey}}),tx.readingQueuePlan.count({where:{archivedAt:{not:null}}}),tx.readingQueuePlan.findMany({where:{archivedAt:{not:null}},orderBy:[{archivedAt:'desc'},{id:'asc'}],skip:(page-1)*pageSize,take:pageSize})]);
  const now=new Date();
  return {active:active?view(active,await evidence(tx,snapshot(active),now)):null,history:history.map(r=>view(r,r.archivedEvidence as unknown as Evidence)),page,pageSize,total};
 },{isolationLevel:Prisma.TransactionIsolationLevel.RepeatableRead,timeout:15000});
}
export async function saveReadingPlan(db:PrismaClient,raw:unknown){
 const now=new Date(),{queue,expected,legacy}=parse(()=>parsePlanCreate(raw,now));
 return transaction(db,async tx=>{
  // Replay only acknowledges the existing ID; it never reactivates or overwrites history.
  const existing=await tx.readingQueuePlan.findUnique({where:{id:queue.id}});
  if(existing){if(!matchesPlanReplay(snapshot(existing),queue,legacy))throw new ConflictException('同一计划标识已有不同数据，原浏览器计划保留');return {id:existing.id,replayed:true};}
  const active=await tx.readingQueuePlan.findUnique({where:{activeKey}});
  verifyExpected(active,expected);
  if(active)await freeze(tx,active,now);
  await tx.readingQueuePlan.create({data:{id:queue.id,createdAt:new Date(queue.createdAt),activeKey,snapshot:json(queue)}});
  return {id:queue.id,replayed:false};
 });
}
export async function archiveReadingPlan(db:PrismaClient,id:string,raw:unknown){
 const revision=parse(()=>parsePlanChange(raw));
 return transaction(db,async tx=>{
  const active=await tx.readingQueuePlan.findUnique({where:{activeKey}});
  verifyExpected(active,{id,revision});if(!active)conflict();
  await freeze(tx,active,new Date());return {id};
 });
}
export async function reportReadingPlan(db:PrismaClient,id:string,raw:unknown){
 const report=parse(()=>parsePlanReport(raw));
 return transaction(db,async tx=>{
  const active=await tx.readingQueuePlan.findUnique({where:{activeKey}});
  verifyExpected(active,{id,revision:report.revision});if(!active)conflict();
  const q=snapshot(active),now=new Date();
  if(!q.rows.some(r=>r.id===report.id&&r.kind===report.kind))throw new BadRequestException('阅读任务不存在');
  const records=await evidence(tx,q,now);
  if(records.items.some(r=>r.id===report.id&&r.kind===report.kind))throw new ConflictException('已有实际完成记录，请刷新');
  const next={...q,rows:q.rows.map(r=>r.id===report.id&&r.kind===report.kind?{...r,selfReportedAt:report.done?now.toISOString():null}:r)};
  const result=await tx.readingQueuePlan.updateMany({where:{id,activeKey,revision:report.revision},data:{snapshot:json(next),revision:{increment:1}}});
  if(result.count!==1)conflict();return {id};
 });
}
