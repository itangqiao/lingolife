import { ConflictException, NotFoundException } from '@nestjs/common';
import { Mastery, Prisma, PrismaClient } from '@prisma/client';
import { dailyBudget } from './breadth-plan';
const DAY=86400000,OFFSET=8*3600000;
export type BreadthAction='known'|'later';
export function dayWindow(now:Date){
 const shifted=new Date(now.getTime()+OFFSET),date=shifted.toISOString().slice(0,10);
 const start=new Date(Date.parse(date+'T00:00:00Z')-OFFSET);
 return {date,start,end:new Date(start.getTime()+DAY)};
}
export function nextDefer(previous:number,now:Date){
 const deferCount=Math.min(3,Math.max(0,previous)+1);
 return {deferCount,dueAt:new Date(now.getTime()+[1,3,7][deferCount-1]*DAY)};
}
export function duePriority(dueAt:Date|null|undefined,now:Date){
 return !dueAt?1:dueAt<=now?0:2;
}
type Event={wordId:string;action:string;before:Mastery;after:Mastery};
export function summarizeBreadth(events:Event[]){
 const words=new Set<string>(),known=new Set<string>(),later=new Set<string>(),promoted=new Set<string>();
 for(const e of events){
  words.add(e.wordId);
  if(e.action==='known'){known.add(e.wordId);if(e.before==='NEW'&&e.after==='PASSIVE')promoted.add(e.wordId)}
  else if(e.action==='later')later.add(e.wordId);
 }
 return {actions:events.length,words:words.size,known:known.size,later:later.size,promoted:promoted.size};
}
export async function recordBreadthDecision(db:PrismaClient,wordId:string,input:{id:string;action:BreadthAction},now=new Date()){
 return db.$transaction(async tx=>{
  await tx.$queryRaw`SELECT id FROM "Word" WHERE id = ${wordId} FOR UPDATE`;
  const word=await tx.word.findUnique({where:{id:wordId},select:{mastery:true,meaning:true}});
  if(!word)throw new NotFoundException('词汇不存在');
  const existing=await tx.wordBreadthDecision.findUnique({where:{id:input.id}});
  if(existing){
   if(existing.wordId!==wordId||existing.action!==input.action)throw new ConflictException('学习记录标识已被使用');
   return {decision:existing,mastery:word.mastery,replayed:true};
  }
  if(!word.meaning.trim())throw new ConflictException('词汇释义已变化，请重新读取');
  const old=await tx.wordBreadthState.findUnique({where:{wordId}});
  let after=word.mastery,dueAt:Date|null=null;
  if(input.action==='known'){
   if(after===Mastery.NEW){after=Mastery.PASSIVE;await tx.word.update({where:{id:wordId},data:{mastery:after}})}
   await tx.wordBreadthState.deleteMany({where:{wordId}});
  }else{
   if(after!==Mastery.NEW)throw new ConflictException('词汇已经掌握，请重新读取');
   if(old?.dueAt&&old.dueAt>now)throw new ConflictException('该词仍处于暂缓期，请开始新批次');
   const next=nextDefer(old?.deferCount??0,now);
   dueAt=next.dueAt;
   await tx.wordBreadthState.upsert({where:{wordId},create:{wordId,...next},update:next});
  }
  const decision=await tx.wordBreadthDecision.create({data:{id:input.id,wordId,action:input.action,before:word.mastery,after,dueAt,createdAt:now}});
  return {decision,mastery:after,replayed:false};
 });
}
export async function readBreadthStatus(db:PrismaClient,now=new Date()){
 const {date,start,end}=dayWindow(now);
 return db.$transaction(async tx=>{
  const history=await tx.wordBreadthDecision.findMany({where:{createdAt:{gte:new Date(start.getTime()-7*DAY),lte:now,lt:end}},select:{wordId:true,action:true,before:true,after:true,createdAt:true,activeMillis:true}});
  const timed=history.filter(e=>e.createdAt.getTime()>=start.getTime()-6*DAY&&['known','later'].includes(e.action)&&e.activeMillis!==null);
  const milliseconds=timed.reduce((n,e)=>n+(e.activeMillis??0),0);
  const promoted=timed.filter(e=>e.action==='known'&&e.before==='NEW'&&e.after==='PASSIVE').length;
  const pace={samples:timed.length,minutes:Math.round(milliseconds/6000)/10,promoted,recognition:timed.length?Math.round(promoted/timed.length*100):null,secondsPerAction:timed.length>=10&&milliseconds>=120000?milliseconds/timed.length/1000:null};
  const events=history.filter(e=>e.createdAt>=start);
  const {budget,left,handled}=dailyBudget(history,now);
  const states=await tx.wordBreadthState.findMany({where:{dueAt:{not:null},word:{mastery:'NEW'}},select:{wordId:true,dueAt:true,deferCount:true}});
  return {date,timeZone:'Asia/Shanghai',asOf:now,today:summarizeBreadth(events),pace,recommended:{budget,left,handledIds:[...handled]},deferred:states.filter(s=>s.dueAt&&s.dueAt>now).length,due:states.filter(s=>s.dueAt&&s.dueAt<=now).length,states};
 },{isolationLevel:Prisma.TransactionIsolationLevel.RepeatableRead});
}
