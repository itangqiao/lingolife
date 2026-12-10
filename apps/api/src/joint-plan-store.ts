import {BadRequestException,ConflictException} from '@nestjs/common';
import {Prisma,type PrismaClient} from '@prisma/client';
import {parseJointStore,parseJointMutation,replaceServerJointPlan,type JointStore} from './joint-plan-store-rules';
import {readJointLearningProgress} from './joint-learning-progress';
const key=1;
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
 const archive=saved.store.history.find(entry=>entry.plan.since===since);
 const plan=archive?.plan??(saved.store.current?.since===since?saved.store.current:null);
 if(!plan)throw new BadRequestException('服务器未保留该联合计划');
 const progress=await readJointLearningProgress(db,plan.since,JSON.stringify(plan.ids),now,archive?.until,true);
 const latest=await db.jointLearningPlanStore.findUnique({where:{id:key},select:{revision:true}});
 if(latest?.revision!==saved.revision)conflict();
 return progress;
}
