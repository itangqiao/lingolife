import {BadRequestException,NotFoundException,ConflictException} from '@nestjs/common';
import {Prisma,type PrismaClient} from '@prisma/client';
import {parseStrategyObservation,parseStrategyFilter,strategyOverlapCounts,strategyDailyWindow,observedStrategyDays,parseStrategyExecution} from './strategy-observation-rules';
import {readLearningTrend} from './learning-trend';
import {strategyWindowEnd} from './learning-trend-rules';
const limit=30;
export async function readStrategyObservations(db:PrismaClient,rawStatus:unknown='all',rawQuery:unknown='',rawCursor:unknown=null,now=new Date()){
 const filter=parseStrategyFilter(rawStatus,rawQuery,rawCursor);
 if(!filter)throw new BadRequestException('无效策略档案筛选');
 return db.$transaction(async tx=>{
  const query=filter.q.replace(/[\\%_]/g,ch=>'\\'+ch);
  const where:Prisma.StrategyObservationWhereInput={...(filter.status==='frozen'?{frozenAt:{not:null}}:filter.status==='pending'?{frozenAt:null}:{}),...(query?{OR:[{label:{contains:query,mode:'insensitive'}},{date:{contains:query}}]}:{})};
  const anchor=filter.cursor?await tx.strategyObservation.findUnique({where:{id:filter.cursor},select:{id:true,date:true,createdAt:true}}):null;
  if(filter.cursor&&!anchor)throw new BadRequestException('策略档案分页位置失效，请刷新');
  const range:Prisma.StrategyObservationWhereInput=anchor?{OR:[{date:{lt:anchor.date}},{date:anchor.date,createdAt:{lt:anchor.createdAt}},{date:anchor.date,createdAt:anchor.createdAt,id:{gt:anchor.id}}]}:{};
  const [total,matched,page]=await Promise.all([tx.strategyObservation.count(),tx.strategyObservation.count({where}),tx.strategyObservation.findMany({where:{AND:[where,range]},orderBy:[{date:'desc'},{createdAt:'desc'},{id:'asc'}],take:limit+1,include:{executionDays:{orderBy:{date:'asc'}}}})]);
  const items=page.slice(0,limit);
  const dates=items.map(r=>r.date);
  const shift=(date:string,n:number)=>new Date(Date.parse(date+'T00:00:00Z')+n*86400000).toISOString().slice(0,10);
  const grouped=dates.length?await tx.strategyObservation.groupBy({by:['date'],where:{OR:[...new Set(dates)].map(date=>({date:{gte:shift(date,-14),lte:shift(date,14)}}))},_count:{_all:true}}):[];
  const overlapCounts=strategyOverlapCounts(items,grouped.map(r=>({date:r.date,count:r._count._all})));
  return {today:strategyDailyWindow(now).today,total,matched,limit,items,overlapCounts,nextCursor:page.length>limit?items.at(-1)!.id:null};
 },{isolationLevel:Prisma.TransactionIsolationLevel.RepeatableRead});
}
export async function saveStrategyObservation(db:PrismaClient,raw:unknown,now=new Date()){
 const input=parseStrategyObservation(raw,now);
 if(!input)throw new BadRequestException('无效策略调整日期或说明');
 // PostgreSQL conflict handling makes duplicate submissions idempotent across devices.
 return db.$transaction(async tx=>{
  await tx.strategyObservation.createMany({data:[{...input,createdAt:now}],skipDuplicates:true});
  return tx.strategyObservation.findUniqueOrThrow({where:{date_label:input},include:{executionDays:{orderBy:{date:'asc'}}}});
 });
}

export async function freezeStrategyObservation(db:PrismaClient,id:string,now=new Date()){
 if(!id||id.length>100)throw new BadRequestException('无效策略档案标识');
 const record=await db.strategyObservation.findUnique({where:{id},include:{executionDays:{orderBy:{date:'asc'}}}});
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
 return db.strategyObservation.findUniqueOrThrow({where:{id},include:{executionDays:{orderBy:{date:'asc'}}}});
}

const repeatLimit=200;
export async function readStrategyRepeatEvidence(db:PrismaClient,id:string,now=new Date()){
 if(!id||id.length>100)throw new BadRequestException('无效策略档案标识');
 return db.$transaction(async tx=>{
  const selected=await tx.strategyObservation.findUnique({where:{id},select:{label:true}});
  if(!selected)throw new NotFoundException('策略档案不存在');
  const where={label:selected.label};
  const [total,items,latest]=await Promise.all([
   tx.strategyObservation.count({where}),
   tx.strategyObservation.findMany({where,orderBy:[{date:'desc'},{createdAt:'desc'},{id:'asc'}],take:repeatLimit,include:{executionDays:{orderBy:{date:'asc'}}}}),
   tx.strategyObservation.findFirst({orderBy:{date:'desc'},select:{date:true}})
  ]);
  const shift=(date:string,n:number)=>new Date(Date.parse(date+'T00:00:00Z')+n*86400000).toISOString().slice(0,10);
  const dates=[...new Set(items.map(row=>row.date))];
  const grouped=dates.length?await tx.strategyObservation.groupBy({by:['date'],where:{OR:dates.map(date=>({date:{gte:shift(date,-14),lte:shift(date,14)}}))},_count:{_all:true}}):[];
  const today=new Date(now.getTime()+8*3600000).toISOString().slice(0,10);
  const earliest=latest?shift(latest.date,15):today;
  return {label:selected.label,total,limit:repeatLimit,items,overlapCounts:strategyOverlapCounts(items,grouped.map(r=>({date:r.date,count:r._count._all}))),today,earliest:earliest>today?earliest:today,asOf:now.toISOString()};
 },{isolationLevel:Prisma.TransactionIsolationLevel.RepeatableRead,timeout:15000});
}

export async function readDailyStrategyObservations(db:PrismaClient,now=new Date()){
 const {today,first}=strategyDailyWindow(now);
 return db.$transaction(async tx=>{
  const activeWhere={frozenAt:null,date:{gte:first,lte:today}};
  const [active,ready,items]=await Promise.all([
   tx.strategyObservation.count({where:activeWhere}),
   tx.strategyObservation.count({where:{frozenAt:null,date:{lt:first}}}),
   tx.strategyObservation.findMany({where:activeWhere,orderBy:[{date:'desc'},{createdAt:'desc'},{id:'asc'}],select:{id:true,date:true,label:true,executionDays:{where:{date:today},select:{status:true}}},take:3})
  ]);
  return {asOf:now.toISOString(),today,active,ready,items:items.map(({executionDays,...row})=>({...row,observedDays:observedStrategyDays(row.date,today),canReport:row.date<today,todayStatus:executionDays[0]?.status??null}))};
 },{isolationLevel:Prisma.TransactionIsolationLevel.RepeatableRead});
}

export async function saveStrategyExecution(db:PrismaClient,id:string,raw:unknown,now=new Date()){
 if(!id||id.length>100)throw new BadRequestException('无效策略档案标识');
 return db.$transaction(async tx=>{
  // Serialize with archive updates to the same parent row.
  const [record]=await tx.$queryRaw<{id:string;date:string;frozenAt:Date|null}[]>(Prisma.sql`SELECT "id","date","frozenAt" FROM "StrategyObservation" WHERE "id"=${id} FOR UPDATE`);
  if(!record)throw new NotFoundException('策略档案不存在');
  const input=parseStrategyExecution(raw,record.date,now);
  if(!input||record.frozenAt)throw new BadRequestException('只能记录未归档实验的今日后续观察日');
  await tx.strategyExecutionDay.createMany({data:[{observationId:id,...input,createdAt:now}],skipDuplicates:true});
  const saved=await tx.strategyExecutionDay.findUniqueOrThrow({where:{observationId_date:{observationId:id,date:input.date}}});
  if(saved.status!==input.status)throw new ConflictException('今日执行反馈已记录，请刷新');
  return saved;
 });
}
