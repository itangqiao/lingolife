import {BadRequestException} from '@nestjs/common';
import {Prisma,type PrismaClient} from '@prisma/client';
import {parseStrategyObservation} from './strategy-observation-rules';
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
