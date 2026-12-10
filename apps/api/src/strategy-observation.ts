import {BadRequestException,NotFoundException} from '@nestjs/common';
import {Prisma,type PrismaClient} from '@prisma/client';
import {parseStrategyObservation} from './strategy-observation-rules';
import {readLearningTrend} from './learning-trend';
import {strategyWindowEnd} from './learning-trend-rules';
const limit=100;
export async function readStrategyObservations(db:PrismaClient){
 return db.$transaction(async tx=>{
  const [total,items]=await Promise.all([tx.strategyObservation.count(),tx.strategyObservation.findMany({orderBy:[{date:'desc'},{createdAt:'desc'},{id:'asc'}],take:limit})]);
  return {total,limit,items};
 },{isolationLevel:Prisma.TransactionIsolationLevel.RepeatableRead});
}
export async function saveStrategyObservation(db:PrismaClient,raw:unknown,now=new Date()){
 const input=parseStrategyObservation(raw,now);
 if(!input)throw new BadRequestException('无效策略调整日期或说明');
 // PostgreSQL conflict handling makes duplicate submissions idempotent across devices.
 return db.$transaction(async tx=>{
  await tx.strategyObservation.createMany({data:[{...input,createdAt:now}],skipDuplicates:true});
  return tx.strategyObservation.findUniqueOrThrow({where:{date_label:input}});
 });
}

export async function freezeStrategyObservation(db:PrismaClient,id:string,now=new Date()){
 if(!id||id.length>100)throw new BadRequestException('无效策略档案标识');
 const record=await db.strategyObservation.findUnique({where:{id}});
 if(!record)throw new NotFoundException('策略档案不存在');
 if(record.frozenAt)return record;
 const end=strategyWindowEnd(record.date);
 if(now<end)throw new BadRequestException('策略观察期尚未结束');
 // Query the exact historical window even when it has rolled out of the annual chart.
 const trend=await readLearningTrend(db,end,15);
 if(!trend.observation)throw Error('策略观察窗口统计缺失');
 const snapshot={version:1,...trend.observation};
 // First successful archive wins; concurrent or retried writes preserve it.
 await db.strategyObservation.updateMany({where:{id,frozenAt:null},data:{snapshot,frozenAt:now}});
 return db.strategyObservation.findUniqueOrThrow({where:{id}});
}
