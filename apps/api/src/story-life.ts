import { BadRequestException, ConflictException } from '@nestjs/common';
import { Prisma, type PrismaClient } from '@prisma/client';
import type { PublishedLevel } from './story-content';
import { lifeRules as rules, progression, progressionBlock, type LifeSnapshot, type LifeRecord } from './story-progression';

type Db=PrismaClient|Prisma.TransactionClient;
type PlaceContent={title:string;en:string;chapterIndex:number;worldPlace:string;description:string};
type ActivityContent=LifeSnapshot;
type ActionSnapshot=ActivityContent&{placeId:string;placeTitle:string};
type Action=LifeRecord;
export const DAILY_SLOTS=6;
export function lifeBudget(level:PublishedLevel,day:number,actions:Action[]){
 const rule=rules[level],snapshots=actions.map(a=>({day:a.day,...a.snapshot as ActionSnapshot}));
 const income=snapshots.reduce((n,a)=>n+Math.max(0,a.cash),0),spending=snapshots.reduce((n,a)=>n+Math.max(0,-a.cash),0);
 const growth=progression(level,day,actions),rent=growth.rent;
 const spentToday=snapshots.filter(a=>a.day===day).reduce((n,a)=>n+a.slots,0);
 return {initial:rule.initial,income,spending,rent,balance:rule.initial+income-spending-rent,slots:DAILY_SLOTS,spentToday,remaining:Math.max(0,DAILY_SLOTS-spentToday),housing:growth.home?.title??rule.housing,dailyRent:growth.home?.rent??rule.rent,work:growth.job?.title??rule.work};
}
export async function loadLife(db:Db,level:PublishedLevel){
 const [state,places,completed,actions]=await Promise.all([
  db.storyWorldState.findUnique({where:{level}}),
  db.storyLifePlace.findMany({where:{level},include:{activities:{orderBy:{id:'asc'}}},orderBy:{id:'asc'}}),
  db.storyChapterCompletion.findMany({where:{level},select:{chapterIndex:true}}),
  db.storyLifeAction.findMany({where:{level},orderBy:[{day:'desc'},{createdAt:'desc'}]})
 ]);
 const day=state?.day??1,version=state?.version??0,budget=lifeBudget(level,day,actions);
 const done=new Set(completed.map(c=>c.chapterIndex)),growth=progression(level,day,actions);
 const today=new Set(actions.filter(a=>a.day===day).map(a=>a.activityId));
 const shift=places.flatMap(p=>p.activities).find(a=>{const c=a.content as unknown as ActivityContent;return c.kind==='work'&&c.cash>0});
 return {day,version,budget,growth,hasActivityToday:today.size>0,places:places.map(p=>{
  const c=p.content as unknown as PlaceContent,unlocked=done.has(c.chapterIndex);
  const availableActivities=growth.job&&shift&&shift.placeId!==growth.job.placeId?[...p.activities.filter(a=>a.id!==shift.id),...(p.id===growth.job.placeId?[shift]:[])]:p.activities;
  return {id:p.id,...c,unlocked,activities:availableActivities.map(a=>{
   const original=a.content as unknown as ActivityContent;
   const ac=original.kind==='work'&&original.cash>0&&growth.job?{...original,cash:growth.job.wage,title:'工作班次 · '+growth.job.title,en:'Work a shift as '+growth.job.en+'.',outcome:'完成新职位的模拟工作班次。'}:original;
   const block=progressionBlock(ac,growth,done,day);
   const status=!unlocked?'locked':block??(today.has(a.id)?'done':budget.remaining<ac.slots?'time':(ac.cash<0&&budget.balance+ac.cash<0)?'funds':'ready');
   return {id:a.id,...ac,status};
  })};
 }),history:actions.slice(0,100).map(a=>({id:a.id,day:a.day,activityId:a.activityId,...a.snapshot as unknown as ActionSnapshot})),totalActions:actions.length,notice:'虚拟金额以 NZD 为游戏单位，价格、工资和租金均为设计参数，不代表现实行情。每模拟日6个时间单位；同一活动每天最多一次。进入下一日结算模拟租金；余额可出现欠款，仍可工作或休息。学习安排只记录虚拟时间，不自动计入真实学习时长或词汇掌握。'};
}
export async function getStoryLife(db:PrismaClient,level:PublishedLevel){return loadLife(db,level)}
export async function doStoryLifeAction(db:PrismaClient,level:PublishedLevel,input:{id:string;activityId:string;version:number}){
 try{return await db.$transaction(async tx=>{
  const prior=await tx.storyLifeAction.findUnique({where:{id:input.id}});
  if(prior){if(prior.level!==level||prior.activityId!==input.activityId)throw new ConflictException('请求标识已使用');return loadLife(tx,level)}
  const data=await loadLife(tx,level);
  if(data.version!==input.version)throw new ConflictException('世界状态已更新，请刷新');
  const place=data.places.find(p=>p.activities.some(a=>a.id===input.activityId));
  const activity=place?.activities.find(a=>a.id===input.activityId);
  if(!place||!activity||activity.status!=='ready')throw new BadRequestException('活动未解锁、今日已完成、时间不足或余额不足');
  const {id:_id,status:_status,...content}=activity;
  await tx.storyLifeAction.create({data:{id:input.id,activityId:activity.id,level,day:data.day,snapshot:{...content,placeId:place.id,placeTitle:place.title} as Prisma.InputJsonObject}});
  await tx.storyWorldState.upsert({where:{level},create:{level,day:data.day,version:1},update:{version:{increment:1}}});
  return loadLife(tx,level);
 },{isolationLevel:Prisma.TransactionIsolationLevel.Serializable})}catch(e){
  if(e instanceof Prisma.PrismaClientKnownRequestError&&['P2002','P2034'].includes(e.code))throw new ConflictException('世界状态已更新，请刷新');throw e
 }
}
