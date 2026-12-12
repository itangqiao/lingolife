import { BadRequestException, ConflictException } from '@nestjs/common';
import { Prisma, type PrismaClient } from '@prisma/client';
import type { PublishedLevel } from './story-content';
import { publishedRevision } from './story-store';
import { loadLife } from './story-life';

type Db=PrismaClient|Prisma.TransactionClient;
export type WorldChoice={reply:string;outcome:string;trust:number;closeness:number;cooperation:number;relationship?:'friends'|'dating'|'study-partners'};
export type WorldEvent={id:string;chapterId:string;characterId:string;chapterIndex:number;title:string;category:string;message:string;choices:WorldChoice[];after?:{eventId:string;choices:number[];delayDays:number};minTrust?:number;optionalRomance?:boolean};
type DecisionSnapshot={characterId:string;characterName:string;title:string;category:string;reply:string;outcome:string;trust:number;closeness:number;cooperation:number;relationship?:WorldChoice['relationship']};
type Decision={id:string;eventId:string;day:number;choice:number;revisionId:string;snapshot:unknown};
export type Relationship={trust:number;closeness:number;cooperation:number;relationship:WorldChoice['relationship']|'acquaintance'|'familiar'|'collaborator';events:number};
type Character={id:string;name:string;profile:unknown};
type Completion={chapterIndex:number;revisionId:string|null};
export function relationshipFor(characterId:string,decisions:Decision[]):Relationship{
 const r:Relationship={trust:0,closeness:0,cooperation:0,relationship:'acquaintance',events:0};
 for(const d of decisions){const s=d.snapshot as DecisionSnapshot;if(s.characterId!==characterId)continue;r.events++;r.trust=Math.max(0,r.trust+s.trust);r.closeness=Math.max(0,r.closeness+s.closeness);r.cooperation=Math.max(0,r.cooperation+s.cooperation);if(s.relationship)r.relationship=s.relationship}
 if(r.relationship==='acquaintance'){if(r.trust>=4&&r.closeness>=4)r.relationship='friends';else if(r.trust>=4&&r.cooperation>=4)r.relationship='collaborator';else if(r.trust>=2)r.relationship='familiar';}
 return r;
}
export function eventStatus(event:WorldEvent,day:number,completions:Completion[],decisions:Decision[]){
 if(decisions.some(d=>d.eventId===event.id))return 'completed' as const;
 if(!completions.some(c=>c.chapterIndex===event.chapterIndex))return 'chapter-locked' as const;
 if(event.after){
  const prior=decisions.find(d=>d.eventId===event.after!.eventId);
  if(!prior)return 'choice-locked' as const;
  if(!event.after.choices.includes(prior.choice))return 'alternate-path' as const;
  if(day<prior.day+event.after.delayDays)return 'waiting' as const;
 }
 if(relationshipFor(event.characterId,decisions).trust<(event.minTrust||0))return 'relationship-locked' as const;
 return 'ready' as const;
}
async function loadWorld(db:Db,level:PublishedLevel){
 const [state,characters,events,completions,decisions]=await Promise.all([
  db.storyWorldState.findUnique({where:{level}}),
  db.storyWorldCharacter.findMany({where:{level},orderBy:{name:'asc'},select:{id:true,name:true,profile:true}}),
  db.storyWorldEvent.findMany({where:{chapter:{level},character:{level}},include:{chapter:{select:{chapterIndex:true}}},orderBy:[{chapter:{chapterIndex:'asc'}},{id:'asc'}]}),
  db.storyChapterCompletion.findMany({where:{level},select:{chapterIndex:true,revisionId:true}}),
  db.storyWorldDecision.findMany({where:{level},orderBy:[{day:'asc'},{createdAt:'asc'},{id:'asc'}]})
 ]);
 return {state:state||{day:1,version:0},characters,events:events.map(e=>({id:e.id,chapterId:e.chapterId,characterId:e.characterId,chapterIndex:e.chapter.chapterIndex,...e.content as unknown as Omit<WorldEvent,'id'|'chapterId'|'characterId'|'chapterIndex'>})),completions,decisions};
}
function worldView(data:Awaited<ReturnType<typeof loadWorld>>){
 const {state,characters,events,completions,decisions}=data;
 const statuses=events.map(e=>({event:e,status:eventStatus(e,state.day,completions,decisions)}));
 const completedChapters=new Set(completions.map(c=>c.chapterIndex));
 const known=new Set(events.filter(e=>completedChapters.has(e.chapterIndex)).map(e=>e.characterId));
 const ready=statuses.filter(e=>e.status==='ready').length;
 return {day:state.day,version:state.version,ready,canAdvance:statuses.some(e=>e.status==='waiting'),characters:characters.filter(c=>known.has(c.id)).map(c=>({...c,relationship:relationshipFor(c.id,decisions)})),events:statuses.map(({event:e,status})=>({id:e.id,characterId:e.characterId,chapterId:e.chapterId,chapterIndex:e.chapterIndex,title:e.title,category:e.category,status,optionalRomance:e.optionalRomance??false,...(status==='ready'?{message:e.message,choices:e.choices.map(c=>({reply:c.reply}))}:{})})),history:decisions.map(d=>({id:d.id,eventId:d.eventId,day:d.day,choice:d.choice,revisionId:d.revisionId,...d.snapshot as unknown as DecisionSnapshot})).reverse(),notice:'这是独立的虚构支线世界。故事完成解锁人物与事件；支线选择只影响本等级关系与后续事件，拒绝邀约受到尊重。模拟日期由你推进，不代表现实日期。'};
}
async function worldWithLife(db:Db,level:PublishedLevel){const data=await loadWorld(db,level),life=await loadLife(db,level),view=worldView(data);return {...view,canAdvance:view.canAdvance||life.hasActivityToday,life};}
export async function getStoryWorld(db:PrismaClient,level:PublishedLevel){return db.$transaction(tx=>worldWithLife(tx,level),{isolationLevel:Prisma.TransactionIsolationLevel.RepeatableRead})}
function checkVersion(state:{version:number},version:number){if(state.version!==version)throw new ConflictException('世界状态已更新，请刷新')}
function conflict(e:unknown):never{if(e instanceof Prisma.PrismaClientKnownRequestError&&['P2002','P2034'].includes(e.code))throw new ConflictException('世界状态已更新，请刷新');throw e}
export async function chooseWorldEvent(db:PrismaClient,level:PublishedLevel,input:{id:string;eventId:string;choice:number;version:number}){
 try{return await db.$transaction(async tx=>{
  const old=await tx.storyWorldDecision.findUnique({where:{id:input.id}});
  if(old){if(old.level!==level||old.eventId!==input.eventId||old.choice!==input.choice)throw new ConflictException('请求标识已使用');return worldWithLife(tx,level)}
  const data=await loadWorld(tx,level);checkVersion(data.state,input.version);
  const event=data.events.find(e=>e.id===input.eventId);
  if(!event||eventStatus(event,data.state.day,data.completions,data.decisions)!=='ready')throw new BadRequestException('事件未解锁或已经完成');
  const choice=event.choices[input.choice];if(!choice)throw new BadRequestException('选项不存在');
  const c=data.characters.find(c=>c.id===event.characterId)!;
  const completed=data.completions.find(c=>c.chapterIndex===event.chapterIndex)!;
  const revision=await publishedRevision(tx,event.chapterId,completed.revisionId||event.chapterId+':v1');
  const snapshot:DecisionSnapshot={characterId:c.id,characterName:c.name,title:event.title,category:event.category,...choice};
  await tx.storyWorldDecision.create({data:{id:input.id,eventId:event.id,level,revisionId:revision.revisionId,day:data.state.day,choice:input.choice,snapshot:JSON.parse(JSON.stringify(snapshot)) as Prisma.InputJsonObject}});
  await tx.storyWorldState.upsert({where:{level},create:{level,day:data.state.day,version:1},update:{version:{increment:1}}});
  return worldWithLife(tx,level);
 },{isolationLevel:Prisma.TransactionIsolationLevel.Serializable})}catch(e){return conflict(e)}
}
export async function advanceWorldDay(db:PrismaClient,level:PublishedLevel,version:number){
 try{return await db.$transaction(async tx=>{
  const data=await loadWorld(tx,level);checkVersion(data.state,version);
  const life=await loadLife(tx,level);
  if(!life.hasActivityToday&&!data.events.some(e=>eventStatus(e,data.state.day,data.completions,data.decisions)==='waiting'))throw new BadRequestException('今日还没有活动或等待下一天的事件');
  await tx.storyWorldState.upsert({where:{level},create:{level,day:2,version:1},update:{day:{increment:1},version:{increment:1}}});
  return worldWithLife(tx,level);
 },{isolationLevel:Prisma.TransactionIsolationLevel.Serializable})}catch(e){return conflict(e)}
}
export async function worldRoleMemory(db:Db,level:PublishedLevel,name:string,beforeIndex:number){
 const rows=await db.storyWorldDecision.findMany({where:{level,event:{character:{level,name},chapter:{chapterIndex:{lte:beforeIndex}}}},orderBy:{createdAt:'desc'},take:4,select:{snapshot:true}});
 return rows.reverse().map(r=>{const s=r.snapshot as unknown as DecisionSnapshot;return {event:s.title,reply:s.reply,outcome:s.outcome,relationship:s.relationship||null}});
}
