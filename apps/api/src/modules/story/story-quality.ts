import { Prisma, type PrismaClient } from '@prisma/client';
import { decodeRevision, revisionInclude } from './story-store';
import { isPublishedLevel, levelRules } from './story-seasons';
import { storyText, wordCount, type Chapter, type PublishedLevel } from './story-content';
import { matchVocabulary } from '../../shared/recurrence';

type AuditChapter={id:string;level:PublishedLevel;index:number;revisionId:string;chapter:Chapter;targets:{surface:string;senseId:string;kind:string;graded:boolean}[]};
type Listening={id:string;revisionId:string;content:unknown};
type Role={chapterId:string;content:unknown};
type Issue={kind:'review-without-prior'|'new-already-seen'|'target-absent'|'length'|'target-count'|'sequence'|'recall-reference'|'listening-evidence'|'listening-structure'|'missing-listening'|'missing-role'|'role-target';detail:string};
type Seen={index:number;chapterId:string};
export function auditCurriculum(rows:AuditChapter[],lessons:Listening[],roles:Role[]){
 const ordered=[...rows].sort((a,b)=>a.level.localeCompare(b.level)||a.index-b.index);
 const seen=new Map<string,Seen>(),seenChapter=new Set<string>();
 const chapters=ordered.map(r=>{
  const issues:Issue[]=[];const flag=(kind:Issue['kind'],detail:string)=>issues.push({kind,detail});
  const text=storyText(r.chapter),words=wordCount(text),rule=levelRules[r.level];
  const sentenceLengths=text.split(/(?<=[.!?])\s+/u).map(wordCount).filter(n=>n>0);
  if(words<rule.minWords||words>rule.maxWords)flag('length','正文 '+words+' 词，目标 '+rule.minWords+'–'+rule.maxWords);
  if(r.targets.length<rule.minTargets||r.targets.length>rule.maxTargets)flag('target-count','目标词 '+r.targets.length+' 项');
  if(r.index>0&&!seenChapter.has(r.level+':'+(r.index-1)))flag('sequence','前一章未发布');
  for(const recall of r.chapter.recalls)if(!seenChapter.has(r.level+':'+recall.from)||recall.choices.length!==2)flag('recall-reference','前章回顾引用 '+(recall.from+1)+' 无效');
  const gaps:number[]=[];let reviews=0,verifiedReviews=0,ungraded=0;
  for(const target of r.targets){
   const key=r.level+'|'+target.senseId,prior=seen.get(key);
   if(!target.graded)ungraded++;
   if(!matchVocabulary(text,target.surface))flag('target-absent',target.surface);
   if(target.kind==='review'){reviews++;if(!prior)flag('review-without-prior',target.surface+' · '+(r.chapter.targets.find(t=>t.text===target.surface)?.meaning??''));else{verifiedReviews++;gaps.push(r.index-prior.index)}}
   else if(target.kind==='new'&&prior)flag('new-already-seen',target.surface+' · 已在 '+prior.chapterId+' 出现');
  }
  for(const t of r.targets)seen.set(r.level+'|'+t.senseId,{index:r.index,chapterId:r.id});
  seenChapter.add(r.level+':'+r.index);
  const related=lessons.filter(l=>l.revisionId.startsWith(r.id+':v'));
  if(!related.length)flag('missing-listening','暂无关联听力');
  let listeningQuestions=0;
  for(const l of related){
   const c=l.content as {turns?:{text?:string}[];questions?:{question?:string;options?:string[];correct?:number;evidence?:string;explanation?:string}[]};
   if(!Array.isArray(c?.turns)||!c.turns.length||!Array.isArray(c.questions)||!c.questions.length){flag('listening-structure',l.id);continue}
   listeningQuestions+=c.questions.length;
   for(const [i,q] of c.questions.entries()){
    if(!q?.question||!Array.isArray(q.options)||q.options.length!==3||!Number.isInteger(q.correct)||!q.options[q.correct!]||!q.explanation){flag('listening-structure',l.id+' 第 '+(i+1)+' 题');continue}
    if(typeof q.evidence!=='string'||!q.evidence.trim()||!c.turns.some(t=>typeof t?.text==='string'&&t.text.includes(q.evidence!)))flag('listening-evidence',l.id+' 第 '+(i+1)+' 题：'+(q.evidence??'缺少依据'));
   }
  }
  const scenario=roles.filter(role=>role.chapterId===r.id);
  if(!scenario.length)flag('missing-role','暂无关联角色任务');
  for(const role of scenario){const c=role.content as {targets?:string[]};for(const t of c.targets??[])if(!r.targets.some(x=>x.surface===t))flag('role-target','角色提示未出现在当前发布版本：'+t)}
  return {id:r.id,title:r.chapter.title,zh:r.chapter.zh,level:r.level,index:r.index,revisionId:r.revisionId,words,targets:r.targets.length,reviews,verifiedReviews,ungraded,gaps,listeningQuestions,averageSentenceWords:sentenceLengths.length?Math.round(words/sentenceLengths.length*10)/10:0,longestSentenceWords:Math.max(0,...sentenceLengths),issues};
 });
 const levels=(['A2','B1','B2'] as const).map(level=>{
  const list=chapters.filter(c=>c.level===level),sum=(k:'words'|'targets'|'reviews'|'verifiedReviews'|'ungraded'|'listeningQuestions')=>list.reduce((n,c)=>n+c[k],0);
  const gaps=list.flatMap(c=>c.gaps);
  return {level,chapters:list.length,words:sum('words'),targets:sum('targets'),reviews:sum('reviews'),verifiedReviews:sum('verifiedReviews'),ungraded:sum('ungraded'),listeningQuestions:sum('listeningQuestions'),flagged:list.filter(c=>c.issues.length).length,gaps:{adjacent:gaps.filter(g=>g===1).length,twoToThree:gaps.filter(g=>g>=2&&g<=3).length,fourOrMore:gaps.filter(g=>g>=4).length,mean:gaps.length?Math.round(gaps.reduce((n,g)=>n+g,0)/gaps.length*10)/10:null}};
 });
 return {levels,chapters,notice:'审核基于每章最新发布版本及同等级前章中的具体义项 ID。发布校验允许历史已发布版本作为复现依据，因此历史版本差异须人工核对。篇幅和句长为结构指标，句子按标点近似切分；待分级表示缺少完整义项来源，不等于超纲。复现间隔按章节差计算，不代表真实记忆间隔。听力引文检查不代替语义审核。'};
}
export async function readCurriculumAudit(db:PrismaClient){
 return db.$transaction(async tx=>{
  const [identities,listening,roles]=await Promise.all([
   tx.storyChapter.findMany({include:{revisions:{where:{publishedAt:{not:null}},orderBy:{version:'desc'},take:1,include:revisionInclude}}}),
   tx.storyListeningLesson.findMany({select:{id:true,revisionId:true,content:true}}),
   tx.storyRoleScenario.findMany({select:{chapterId:true,content:true}})
  ]);
  const rows:AuditChapter[]=identities.flatMap(c=>{
   const r=c.revisions[0];if(!r||!isPublishedLevel(c.level))return [];
   return [{id:c.id,level:c.level,index:c.chapterIndex,revisionId:r.id,chapter:decodeRevision(r),targets:r.targets.map(t=>({surface:t.surface,senseId:t.senseId,kind:t.kind,graded:!!(t.sense.cefr&&t.sense.evidence&&t.sense.source)}))}];
  });
  return auditCurriculum(rows,listening,roles);
 },{isolationLevel:Prisma.TransactionIsolationLevel.RepeatableRead,timeout:20000});
}
