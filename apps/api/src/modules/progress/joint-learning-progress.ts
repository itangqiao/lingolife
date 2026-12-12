import {BadRequestException} from '@nestjs/common';
import {Prisma,type PrismaClient} from '@prisma/client';
import {dayWindow} from '../breadth/breadth-learning';
export async function readJointLearningProgress(db:PrismaClient,since:unknown,rawIds:unknown,now=new Date(),until?:unknown,stored=false){
 if(typeof since!=='string'||!Number.isFinite(Date.parse(since))||new Date(since).toISOString()!==since)throw new BadRequestException('无效计划开始时间');
 const start=new Date(since),end=dayWindow(start).end;
 if(start>now||(!stored&&start.getTime()<now.getTime()-31*86400000))throw new BadRequestException('计划观察范围已过期');
 const ids=parseJointIds(rawIds);
 let boundary=end;
 if(until!==undefined){
  if(typeof until!=='string'||!Number.isFinite(Date.parse(until))||new Date(until).toISOString()!==until||Date.parse(until)<=start.getTime()||Date.parse(until)>now.getTime())throw new BadRequestException('无效计划截止时间');
  boundary=new Date(Math.min(end.getTime(),Date.parse(until)));
 }
 const cutoff=new Date(Math.min(now.getTime(),boundary.getTime()));
 return db.$transaction(async tx=>{
  const createdAt={gt:start,lte:cutoff,lt:end};
  const [reviews,breadth]=await Promise.all([
   ids.length?tx.practiceAttempt.findMany({where:{wordId:{in:ids},kind:'review',createdAt},orderBy:[{createdAt:'asc'},{id:'asc'}],distinct:['wordId'],select:{id:true,wordId:true,correct:true,createdAt:true,activeMillis:true}}):[],
   tx.wordBreadthDecision.findMany({where:{createdAt,action:{in:['known','later']}},orderBy:[{createdAt:'asc'},{id:'asc'}],take:2001,select:{id:true,wordId:true,action:true,before:true,after:true,createdAt:true,activeMillis:true}})
  ]);
  return {since,asOf:cutoff.toISOString(),closed:now>=boundary,reviews,breadth:breadth.slice(0,2000),truncated:breadth.length>2000};
 },{isolationLevel:Prisma.TransactionIsolationLevel.RepeatableRead,timeout:15000});
}

export function parseJointIds(rawIds:unknown):string[]{
 if(typeof rawIds!=='string'||rawIds.length>2500)throw new BadRequestException('无效复习范围');
 let ids:unknown;try{ids=JSON.parse(rawIds)}catch{throw new BadRequestException('无效复习范围')}
 if(!Array.isArray(ids)||ids.length>10||ids.some(id=>typeof id!=='string'||!id.trim()||id.length>200)||new Set(ids).size!==ids.length)throw new BadRequestException('无效复习范围');
 return ids;
}
