import type { PrismaClient } from '@prisma/client';
import type { TopicUnit,TopicLevel } from '../immersion/topic-vocabulary-content';
import { coreReadingUnits } from './materials/core-reading-content';
import { adaptiveReadingUnits } from './plans/adaptive-reading-content';
import { normalizeStoryTerm } from '../story/story-forms';
import { widerLevelUnits } from '../immersion/wider-level-content';
import { spiralCafeUnits } from '../practice/spiral-cafe-content';
const units=[...coreReadingUnits,...adaptiveReadingUnits,...widerLevelUnits,...spiralCafeUnits];
type Capture={id:string;wordId:string;unitId:string;level:string;paragraph:number;surface:string;meaning:string;context:string;createdAt:Date;word:{text:string;meaning:string;mastery:string;reviewSchedule:{dueAt:Date|null}|null}};
type State='due'|'new'|'upcoming'|'missing';
export function exactReadingOccurrence(text:string,surface:string){
 const target=normalizeStoryTerm(surface),parts=target.split(' ');
 if(!target||!parts.every(p=>/^[a-z]+(?:['-][a-z]+)*$/.test(p)))return false;
 // Preserve phrase boundaries and punctuation rather than combining adjacent unrelated tokens.
 const escaped=parts.map(p=>p.replace(/[.*+?^${}()|[\]\\]/g,'\\$&')).join('\\s+');
 return new RegExp('(?:^|[^A-Za-z0-9_\'’-])'+escaped+'(?=$|[^A-Za-z0-9_\'’-])','iu').test(normalizeStoryTerm(text));
}
export function planReadingRecurrence(level:TopicLevel,captures:Capture[],now=new Date(),catalog:TopicUnit<TopicLevel>[]=units){
 const byWord=new Map<string,Capture[]>();
 for(const c of captures){
  if(c.level!==level||!exactReadingOccurrence(c.context,c.surface))continue;
  const list=byWord.get(c.wordId)||[];list.push(c);byWord.set(c.wordId,list);
 }
 const priority:Record<State,number>={due:0,new:1,missing:2,upcoming:3};
 const result=[...byWord].map(([wordId,rows])=>{
  const history=rows.slice().sort((a,b)=>b.createdAt.getTime()-a.createdAt.getTime()||a.id.localeCompare(b.id));
  const first=history[0],word=first.word,dueAt=word.reviewSchedule?.dueAt;
  const state:State=!word.meaning.trim()?'missing':!dueAt?'new':dueAt<=now?'due':'upcoming';
  const originalKeys=new Set(history.map(h=>h.unitId+':'+h.paragraph));
  const surfaces=[...new Set(history.map(h=>normalizeStoryTerm(h.surface)))];
  const otherContexts=catalog.filter(u=>u.level===level&&u.series).flatMap(u=>u.series!.reading.flatMap((p,i)=>{
   if(originalKeys.has(u.id+':'+(i+1)))return [];
   const matched=surfaces.filter(s=>exactReadingOccurrence(p.en,s));
   return matched.length?[{unitId:u.id,title:u.title,zh:u.zh,paragraph:i+1,surfaces:matched,text:p.en}]:[];
  }));
  return {wordId,text:word.text,meaning:word.meaning,mastery:word.mastery,state,dueAt:dueAt?.toISOString()??null,lastCapture:first.createdAt.toISOString(),capturedContexts:originalKeys.size,captures:history.slice(0,5).map(h=>({id:h.id,unitId:h.unitId,paragraph:h.paragraph,surface:h.surface,meaning:h.meaning,context:h.context})),otherContexts:otherContexts.slice(0,6),otherContextCount:otherContexts.length};
 }).sort((a,b)=>priority[a.state]-priority[b.state]||(a.dueAt||'').localeCompare(b.dueAt||'')||b.otherContextCount-a.otherContextCount||a.lastCapture.localeCompare(b.lastCapture)||a.wordId.localeCompare(b.wordId));
 const summary={total:result.length,due:result.filter(w=>w.state==='due').length,new:result.filter(w=>w.state==='new').length,missing:result.filter(w=>w.state==='missing').length,upcoming:result.filter(w=>w.state==='upcoming').length,withOtherContexts:result.filter(w=>w.otherContextCount>0).length};
 return {level,summary,items:result,notice:'按个人词卡复习计划和实际收藏记录排序。相同拼写的其他正文只表示可能的复现机会，需核对具体含义；没有其他场景的词保留原文回顾。未生成新的文章、对话或复习成绩。'};
}
export async function readReadingRecurrence(db:PrismaClient,level:TopicLevel,now=new Date()){
 const rows=await db.coreReadingCapture.findMany({where:{level},include:{word:{select:{text:true,meaning:true,mastery:true,reviewSchedule:{select:{dueAt:true}}}}}});
 return planReadingRecurrence(level,rows,now);
}
