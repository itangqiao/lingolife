import {BadRequestException,ConflictException} from '@nestjs/common';
import {Prisma,type PrismaClient} from '@prisma/client';
import {parseJointStore,parseJointMutation,replaceServerJointPlan,type JointStore,type JointSnapshot} from './joint-plan-store-rules';
import {readJointLearningProgress} from './joint-learning-progress';
const key=1;
const pageSize=30;
const iso=(v:unknown):v is string=>typeof v==='string'&&Number.isFinite(Date.parse(v))&&new Date(v).toISOString()===v;
function archiveData(entry:{plan:JointSnapshot;until:string}){return {since:entry.plan.since,until:entry.until,snapshot:entry.plan as Prisma.InputJsonValue}}
function decodeArchive(row:{since:string;until:string;snapshot:unknown},now:Date){
 const entry=parse(()=>parseJointStore({version:2,current:null,history:[{plan:row.snapshot,until:row.until}]},now)).history[0];
 if(entry.plan.since!==row.since)throw new BadRequestException('服务器归档身份不一致');
 return entry;
}
const empty=():JointStore=>({version:2,current:null,history:[]});
const parse=<T>(fn:()=>T):T=>{try{return fn()}catch(e){throw new BadRequestException(e instanceof Error?e.message:'无效联合计划')}};
function conflict():never{throw new ConflictException('服务器联合计划已更新，请刷新后重试；本机记录保留')}
export async function readServerJointPlan(db:PrismaClient,now=new Date()){
 const row=await db.jointLearningPlanStore.findUnique({where:{id:key}});
 return {revision:row?.revision??null,store:row?parse(()=>parseJointStore(row.snapshot,now)):empty()};
}
export async function mutateServerJointPlan(db:PrismaClient,raw:unknown,now=new Date()){
 const request=parse(()=>parseJointMutation(raw));
 try{return await db.$transaction(async tx=>{
  const row=await tx.jointLearningPlanStore.findUnique({where:{id:key}});
  if((row?.revision??null)!==request.expectedRevision)conflict();
  if(request.mode==='import'&&row)conflict();
  const old=row?parse(()=>parseJointStore(row.snapshot,now)):empty();
  const store=request.mode==='import'?parse(()=>parseJointStore(request.payload,now)):parse(()=>replaceServerJointPlan(old,request.payload,now));
  if(!store.current&&!store.history.length)throw new BadRequestException('暂无可保存的联合计划');
  const additions=request.mode==='import'?store.history:old.current?[{plan:old.current,until:store.current!.since}]:[];
  if(additions.length)await tx.jointLearningPlanArchive.createMany({data:additions.map(archiveData)});
  const snapshot=store as Prisma.InputJsonValue;
  if(!row){const saved=await tx.jointLearningPlanStore.create({data:{id:key,revision:1,snapshot}});return {revision:saved.revision,store}}
  const changed=await tx.jointLearningPlanStore.updateMany({where:{id:key,revision:row.revision},data:{revision:{increment:1},snapshot}});
  if(changed.count!==1)conflict();
  return {revision:row.revision+1,store};
 },{isolationLevel:Prisma.TransactionIsolationLevel.Serializable,timeout:15000})}
 catch(e){if(e instanceof Prisma.PrismaClientKnownRequestError&&['P2034','P2002'].includes(e.code))conflict();throw e}
}

// Only server-retained plans can bypass the ad-hoc 31-day observation limit.
export async function readStoredJointPlanProgress(db:PrismaClient,since:unknown,now=new Date()){
 const saved=await readServerJointPlan(db,now);
 if(!iso(since))throw new BadRequestException('无效计划开始时间');
 let archive=saved.store.history.find(entry=>entry.plan.since===since);
 if(!archive&&saved.store.current?.since!==since){const row=await db.jointLearningPlanArchive.findUnique({where:{since}});if(row)archive=decodeArchive(row,now)}
 const plan=archive?.plan??(saved.store.current?.since===since?saved.store.current:null);
 if(!plan)throw new BadRequestException('服务器未保留该联合计划');
 const progress=await readJointLearningProgress(db,plan.since,JSON.stringify(plan.ids),now,archive?.until,true);
 const latest=await db.jointLearningPlanStore.findUnique({where:{id:key},select:{revision:true}});
 if(latest?.revision!==saved.revision)conflict();
 return progress;
}

export async function listJointPlanArchive(db:PrismaClient,before:unknown,now=new Date()){
 if(!iso(before)||before>now.toISOString())throw new BadRequestException('无效历史计划游标');
 const rows=await db.jointLearningPlanArchive.findMany({where:{since:{lt:before}},orderBy:{since:'desc'},take:pageSize+1});
 return {items:rows.slice(0,pageSize).map(row=>decodeArchive(row,now)),hasMore:rows.length>pageSize};
}
