import { Prisma, type PrismaClient } from '@prisma/client';
import type { PublishedLevel } from './story-content';
import { storyBoard } from './story-store';
import { readMissions } from './story-missions';
import { senseDueQueue } from '../vocabulary/senses/sense-srs';
import { usageQueue } from '../vocabulary/senses/sense-usage';
import { roleCatalog } from './story-role';
import { readAdaptivePlan } from './story-adaptive';
import { listeningCatalog } from './story-listening';

type Destination='reading'|'review'|'listening'|'usage'|'role'|'world'|'missions';
type Input={nextChapter:boolean;due:number;fresh:number;availableUsage:number;unlockedRoles:number;activeRoles:number;dailyRead:boolean;dailyReview:boolean;dailyChoice:boolean;dailyExpress:boolean;dailyTalk:boolean;listeningAvailable:number;listeningToday:number;rewards:number};
export function buildDailyRoute(i:Input){
 const steps:{id:Destination;title:string;detail:string;status:'ready'|'done'|'waiting';priority:number}[]=[
  {id:'review',title:'先回忆',detail:i.due?i.due+' 个到期义项，先处理一组。':i.fresh?i.fresh+' 个待首次复习义项。':'暂时没有可复习义项，阅读后积累。',status:i.due?'ready':i.dailyReview?'done':i.fresh?'ready':'waiting',priority:i.due?0:2},
  {id:'reading',title:'继续主线',detail:i.nextChapter?'阅读一章、回答理解题并完成表达。':'当前已发布主线读完，可回顾旧章节。',status:i.dailyRead?'done':i.nextChapter?'ready':'waiting',priority:1},
  {id:'listening',title:'听力理解',detail:i.listeningAvailable?'听一段故事配套对话并完成理解题。':'暂无已解锁听力材料。',status:i.listeningToday?'done':i.listeningAvailable?'ready':'waiting',priority:2.5},
  {id:'usage',title:'迁移运用',detail:i.availableUsage?'练习原句还原和英文表达。':'先阅读并留下理解或回忆反馈。',status:i.dailyChoice&&i.dailyExpress?'done':i.availableUsage?'ready':'waiting',priority:3},
  {id:'role',title:'角色交流',detail:i.activeRoles?'可继续已经保存的对话。':i.unlockedRoles?'选择一个已解锁角色情境。':'完成主线后解锁交流任务。',status:i.dailyTalk?'done':i.unlockedRoles?'ready':'waiting',priority:4},
 ];
 steps.sort((a,b)=>a.priority-b.priority);
 return {steps:steps.map(({priority,...s})=>s),next:steps.find(s=>s.status==='ready')?.id??null,rewards:i.rewards};
}
export async function readStoryDashboard(db:PrismaClient,level:PublishedLevel,now=new Date()){
 return db.$transaction(async tx=>{
 const [board,missions,review,usage,roles,adaptive,listening]=await Promise.all([
  storyBoard(tx,level),readMissions(tx,level,now),senseDueQueue(tx,level,now),usageQueue(tx,level),roleCatalog(tx,level),readAdaptivePlan(tx,level),listeningCatalog(tx,level,now)
 ]);
 const daily=missions.items.filter(m=>m.period==='daily'),done=(id:string)=>daily.some(m=>m.id===id&&m.current>=m.target);
 const nextChapter=board.chapters.find(c=>c.status==='ready')??null;
 const unlockedRoles=roles.scenarios.filter(s=>s.unlocked).length,activeRoles=roles.sessions.filter(s=>s.status==='active').length;
 const rewards=missions.items.filter(m=>m.status==='ready').length;
 return {level,date:missions.date,day:missions.day,story:{title:board.title,summary:board.summary,completed:board.completed,total:board.chapters.length,nextChapter},daily:{completed:daily.filter(m=>m.current>=m.target).length,total:daily.length,items:daily.map(m=>({id:m.id,title:m.title,current:m.current,target:m.target,status:m.status}))},review:{due:review.due,newCount:review.newCount,upcoming:review.upcoming,nextDueAt:review.nextDueAt},usage:{available:usage.available,choiceAttempts:usage.choiceAttempts,choiceCorrect:usage.choiceCorrect,expressionAttempts:usage.expressionAttempts},role:{unlocked:unlockedRoles,activeRecent:activeRoles},listening:{completed:listening.completed,total:listening.total,today:listening.today,correct:listening.correct,questions:listening.questions},adaptive:adaptive.plan,points:missions.points,route:buildDailyRoute({nextChapter:!!nextChapter,due:review.due,fresh:review.newCount,availableUsage:usage.available,unlockedRoles,activeRoles,dailyRead:done('daily-read'),dailyReview:done('daily-review'),dailyChoice:done('daily-choice'),dailyExpress:done('daily-express'),dailyTalk:done('daily-talk'),listeningAvailable:listening.items.filter(l=>l.unlocked).length,listeningToday:listening.today,rewards}),notice:'推荐路线根据当前真实记录与可用练习计算；已完成任务仍可主动复习。角色对话需你主动调用模型；生活积分和模拟活动不计入真实学习。'};
 },{isolationLevel:Prisma.TransactionIsolationLevel.RepeatableRead,timeout:20000});
}
