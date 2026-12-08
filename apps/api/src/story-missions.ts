import { BadRequestException, ConflictException } from '@nestjs/common';
import { Prisma, type PrismaClient } from '@prisma/client';
import type { PublishedLevel } from './story-content';
import { progression } from './story-progression';

type Db=PrismaClient|Prisma.TransactionClient;
type Counts={chapters:number;correctChapters:number;reviews:number;choices:number;expressions:number;dialogues:number;events:number;places:number;activities:number;job:number;home:number};
type Category='learning'|'world';
type Definition={id:string;title:string;description:string;category:Category;period:'daily'|'lifetime'|'sim-day';metric:keyof Counts;target:number;points:number;after?:string};
export const missions:Definition[]=[
 {id:'daily-read',title:'今日阅读',description:'实际完成一章主线故事。',category:'learning',period:'daily',metric:'chapters',target:1,points:20},
 {id:'daily-review',title:'今日回忆',description:'实际评分三个不同义项的 FSRS 复习。',category:'learning',period:'daily',metric:'reviews',target:3,points:15},
 {id:'daily-choice',title:'今日语境理解',description:'正确还原两个不同义项的原句。',category:'learning',period:'daily',metric:'choices',target:2,points:10},
 {id:'daily-express',title:'今日表达',description:'提交一个义项的英文迁移表达。',category:'learning',period:'daily',metric:'expressions',target:1,points:15},
 {id:'daily-talk',title:'今日交流',description:'完成一次至少三轮本人回应的角色对话并保存复盘。',category:'learning',period:'daily',metric:'dialogues',target:1,points:25},
 {id:'first-chapter',title:'故事起点',description:'完成第一章主线故事。',category:'learning',period:'lifetime',metric:'chapters',target:1,points:30},
 {id:'three-chapters',title:'继续前行',description:'累计完成三章主线故事。',category:'learning',period:'lifetime',metric:'chapters',target:3,points:60,after:'first-chapter'},
 {id:'six-chapters',title:'持续阅读',description:'累计完成六章主线故事。',category:'learning',period:'lifetime',metric:'chapters',target:6,points:100,after:'three-chapters'},
 {id:'three-correct',title:'理解有据',description:'累计三章理解题正确。',category:'learning',period:'lifetime',metric:'correctChapters',target:3,points:50,after:'first-chapter'},
 {id:'review-ten',title:'记忆积累',description:'累计对十个不同义项提交 FSRS 评分。',category:'learning',period:'lifetime',metric:'reviews',target:10,points:50},
 {id:'express-five',title:'开始运用',description:'累计提交五个不同义项的英文表达。',category:'learning',period:'lifetime',metric:'expressions',target:5,points:60},
 {id:'talk-three',title:'交流习惯',description:'完成三次符合轮数要求且属于不同情境的角色对话。',category:'learning',period:'lifetime',metric:'dialogues',target:3,points:80},
 {id:'day-activity',title:'安排生活',description:'本模拟日确认两项不同活动。',category:'world',period:'sim-day',metric:'activities',target:2,points:10},
 {id:'day-event',title:'与人相遇',description:'本模拟日确认一次人物事件选择。',category:'world',period:'sim-day',metric:'events',target:1,points:10},
 {id:'first-event',title:'新的经历',description:'完成一次人物事件。',category:'world',period:'lifetime',metric:'events',target:1,points:20},
 {id:'events-five',title:'生活故事',description:'累计完成五个不同人物事件。',category:'world',period:'lifetime',metric:'events',target:5,points:50,after:'first-event'},
 {id:'explore-three',title:'城市探索',description:'在三个不同地点确认生活活动。',category:'world',period:'lifetime',metric:'places',target:3,points:40},
 {id:'new-job',title:'职业新篇章',description:'接受一个新职位。',category:'world',period:'lifetime',metric:'job',target:1,points:80},
 {id:'new-home',title:'新的住所',description:'完成一次住房升级。',category:'world',period:'lifetime',metric:'home',target:1,points:60}
];
const empty=():Counts=>({chapters:0,correctChapters:0,reviews:0,choices:0,expressions:0,dialogues:0,events:0,places:0,activities:0,job:0,home:0});
// A fixed UTC+08 application calendar, independent of simulated time and machine timezone.
export function missionDay(now:Date){
 const date=new Date(now.getTime()+8*3600000).toISOString().slice(0,10);
 const start=new Date(date+'T00:00:00+08:00');
 return {date,start,end:new Date(start.getTime()+86400000)};
}
type Claim={missionId:string;period:string;points:number;category:string;claimedAt:Date};
export function missionView(daily:Counts,lifetime:Counts,sim:Counts,claims:Claim[],date:string,day:number){
 const keys=new Set(claims.map(c=>c.missionId+'|'+c.period));
 const items=missions.map(m=>{
  const period=m.period==='daily'?date:m.period==='sim-day'?'day:'+day:'lifetime';
  const current=(m.period==='daily'?daily:m.period==='sim-day'?sim:lifetime)[m.metric];
  const claimed=keys.has(m.id+'|'+period);
  const status=claimed?'claimed':m.after&&!keys.has(m.after+'|lifetime')?'locked':current>=m.target?'ready':'in-progress';
  return {...m,periodKey:period,current,status};
 });
 return {date,day,items,points:{learning:claims.filter(c=>c.category==='learning').reduce((n,c)=>n+c.points,0),world:claims.filter(c=>c.category==='world').reduce((n,c)=>n+c.points,0)},recent:claims.slice(0,20),notice:'学习任务按真实 UTC+8 自然日计算；生活任务按模拟日。任务奖励为独立成就积分，无现金价值，不增加词汇星级、英语等级、模拟余额或 FSRS 评分。表达与对话完成次数仅代表完成练习。'};
}
export async function readMissions(db:Db,level:PublishedLevel,now=new Date()){
 const {date,start,end}=missionDay(now);
 const [state,chapters,reviews,usage,roles,events,actions,claims]=await Promise.all([
  db.storyWorldState.findUnique({where:{level},select:{day:true}}),
  db.storyChapterCompletion.findMany({where:{level},select:{chapterIndex:true,correct:true,createdAt:true}}),
  db.senseReviewLog.findMany({where:{level},select:{senseId:true,reviewedAt:true}}),
  db.senseUsageAttempt.findMany({where:{level},select:{senseId:true,kind:true,correct:true,createdAt:true}}),
  db.storyRoleSession.findMany({where:{level,status:'completed'},select:{scenarioId:true,turns:true,updatedAt:true}}),
  db.storyWorldDecision.findMany({where:{level},select:{eventId:true,day:true}}),
  db.storyLifeAction.findMany({where:{level},select:{id:true,activityId:true,day:true,snapshot:true,createdAt:true}}),
  db.storyMissionClaim.findMany({where:{level},orderBy:{claimedAt:'desc'},select:{missionId:true,period:true,points:true,category:true,claimedAt:true}})
 ]);
 const day=state?.day??1,within=(d:Date)=>d>=start&&d<end;
 const count=(cs:typeof chapters,rs:typeof reviews,us:typeof usage,ss:typeof roles)=>{
  const distinct=(xs:string[])=>new Set(xs).size;
  return {...empty(),chapters:new Set(cs.map(c=>c.chapterIndex)).size,correctChapters:cs.filter(c=>c.correct).length,reviews:distinct(rs.map(r=>r.senseId)),choices:distinct(us.filter(u=>u.kind==='choice'&&u.correct===true).map(u=>u.senseId)),expressions:distinct(us.filter(u=>u.kind==='expression').map(u=>u.senseId)),dialogues:distinct(ss.filter(s=>Array.isArray(s.turns)&&s.turns.filter(t=>t&&typeof t==='object'&&!Array.isArray(t)&&t.role==='user').length>=3).map(s=>s.scenarioId))};
 };
 const daily=count(chapters.filter(c=>within(c.createdAt)),reviews.filter(r=>within(r.reviewedAt)),usage.filter(u=>within(u.createdAt)),roles.filter(r=>within(r.updatedAt)));
 const lifetime=count(chapters,reviews,usage,roles),growth=progression(level,day,actions);
 lifetime.events=events.length;lifetime.activities=actions.length;lifetime.places=new Set(actions.flatMap(a=>{const s=a.snapshot as {placeId?:string};return typeof s.placeId==='string'?[s.placeId]:[]})).size;
 lifetime.job=growth.job?1:0;lifetime.home=growth.home?1:0;
 const sim={...empty(),events:events.filter(e=>e.day===day).length,activities:actions.filter(a=>a.day===day).length};
 return missionView(daily,lifetime,sim,claims,date,day);
}
export async function claimMission(db:PrismaClient,level:PublishedLevel,input:{id:string;missionId:string;period:string},now=new Date()){
 try{return await db.$transaction(async tx=>{
  const prior=await tx.storyMissionClaim.findUnique({where:{id:input.id}});
  if(prior){if(prior.level!==level||prior.missionId!==input.missionId||prior.period!==input.period)throw new ConflictException('请求标识已使用');return readMissions(tx,level,now)}
  const view=await readMissions(tx,level,now),mission=view.items.find(m=>m.id===input.missionId&&m.periodKey===input.period);
  if(!mission||mission.status!=='ready')throw new BadRequestException('任务尚未达成、已领取或周期已结束');
  await tx.storyMissionClaim.create({data:{id:input.id,level,missionId:mission.id,period:mission.periodKey,category:mission.category,points:mission.points,evidence:{metric:mission.metric,current:mission.current,target:mission.target,date:view.date,day:view.day}}});
  return readMissions(tx,level,now);
 },{isolationLevel:Prisma.TransactionIsolationLevel.Serializable})}catch(e){if(e instanceof Prisma.PrismaClientKnownRequestError&&['P2002','P2034'].includes(e.code))throw new ConflictException('任务状态已更新，请刷新');throw e}
}
