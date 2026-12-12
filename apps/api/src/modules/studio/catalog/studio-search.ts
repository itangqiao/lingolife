import {BadRequestException} from '@nestjs/common';
import type {PrismaClient} from '@prisma/client';
import {trainingRows,trainingModules} from '../studio-training';
export const searchKinds=['banks','words','dictionary','senses','examples','collocations','stories','reading','training','assets'] as const;
export type SearchKind=typeof searchKinds[number];
export type SearchHit={id:string;kind:SearchKind;title:string;subtitle:string;excerpt:string;target:{type:'dictionary'|'bank'|'story'|'training'|'word'|'assets'|'reading';id:string;extra?:string}|null};
const limit=20;
export function parseStudioSearch(query:{q?:unknown;kind?:unknown}){
 if(typeof query.q!=='string'||!query.q.trim()||query.q.length>100)throw new BadRequestException('请输入 1–100 字符的搜索关键词');
 if(query.kind!==undefined&&query.kind!==''&&!searchKinds.includes(query.kind as SearchKind))throw new BadRequestException('无效资源类型');
 const q=query.q.trim();
 return {q,kind:query.kind&&query.kind!==''?query.kind as SearchKind:null,pattern:q.replace(/[\\%_]/g,'\\$&')};
}
export function excerpt(text:string,q:string,max=240){
 const normalized=text.replace(/\s+/gu,' ').trim(),i=normalized.toLowerCase().indexOf(q.toLowerCase());
 const start=Math.max(0,i-60),end=start+max;
 return (start?'…':'')+normalized.slice(start,end)+(normalized.length>end?'…':'');
}
export function searchTraining(q:string):SearchHit[]{
 return trainingRows().filter(r=>[r.id,r.title,r.prompt,r.reference,r.explanation,...r.options].some(v=>v.toLowerCase().includes(q.toLowerCase()))).slice(0,limit+1).map(r=>({id:r.module+':'+r.id,kind:'training',title:r.title,subtitle:[trainingModules.find(m=>m.id===r.module)?.label,r.level||'未标注等级',r.kind].join(' · '),excerpt:excerpt(r.prompt+' '+r.reference+' '+r.explanation,q),target:{type:'training',id:r.id,extra:r.module}}));
}
export async function studioSearch(db:PrismaClient,query:{q?:unknown;kind?:unknown}){
 const {q,kind,pattern}=parseStudioSearch(query);
 const match={contains:pattern,mode:'insensitive' as const};
 const take=limit+1;
 const wants=(k:SearchKind)=>!kind||kind===k;
 const word={id:true,text:true,lexemeKey:true} as const;
 const results=await Promise.all([
  wants('banks')?db.bank.findMany({where:{name:match},orderBy:[{name:'asc'},{id:'asc'}],take,select:{id:true,name:true}}):[],
  wants('words')?db.word.findMany({where:{OR:[{text:match},{meaning:match},{example:match}]},orderBy:[{text:'asc'},{id:'asc'}],take,select:{...word,meaning:true,part:true,example:true}}):[],
  wants('dictionary')?db.lexeme.findMany({where:{OR:[{text:match},{senses:{some:{meaning:match}}}]},orderBy:{normalized:'asc'},take,select:{normalized:true,text:true,senses:{where:{meaning:match},take:3,orderBy:{id:'asc'},select:{meaning:true,cefr:true}}}}):[],
  wants('senses')?db.wordSense.findMany({where:{archivedAt:null,OR:[{meaning:match},{example:match},{word:{text:match}}]},orderBy:{id:'asc'},take,select:{id:true,part:true,meaning:true,example:true,word:{select:word}}}):[],
  wants('examples')?db.wordSenseExample.findMany({where:{archivedAt:null,sense:{archivedAt:null},OR:[{text:match},{sourceLabel:match},{sense:{word:{text:match}}}]},orderBy:{id:'asc'},take,select:{id:true,text:true,sourceLabel:true,senseFingerprint:true,sense:{select:{fingerprint:true,part:true,meaning:true,word:{select:word}}}}}):[],
  wants('collocations')?db.wordSenseCollocation.findMany({where:{archivedAt:null,sense:{archivedAt:null},OR:[{phrase:match},{meaning:match},{sense:{word:{text:match}}}]},orderBy:{id:'asc'},take,select:{id:true,phrase:true,meaning:true,senseFingerprint:true,sense:{select:{fingerprint:true,word:{select:word}}}}}):[],
  wants('stories')?db.storyRevision.findMany({where:{OR:[{title:match},{zh:match},{topic:match},{chapterId:match}]},orderBy:[{createdAt:'desc'},{id:'asc'}],take,select:{id:true,chapterId:true,title:true,zh:true,topic:true,version:true,publishedAt:true,chapter:{select:{level:true}}}}):[],
  wants('reading')?db.readingDocument.findMany({where:{name:match},orderBy:[{name:'asc'},{id:'asc'}],take,select:{id:true,name:true}}):[],
  wants('assets')?db.storyAsset.findMany({where:{OR:[{key:match},{locator:match}]},orderBy:{key:'asc'},take,select:{key:true,locator:true,kind:true}}):[]
 ]);
 const [banks,words,dictionary,senses,examples,collocations,stories,reading,assets]=results;
 const wordTarget=(w:{id:string;text:string}):SearchHit['target']=>({type:'word',id:w.id,extra:w.text});
 const groups:Record<SearchKind,SearchHit[]>={
  banks:banks.map(r=>({id:r.id,kind:'banks',title:r.name,subtitle:'目标词库',excerpt:'',target:{type:'bank',id:r.id}})),
  words:words.map(r=>({id:r.id,kind:'words',title:r.text,subtitle:r.part,excerpt:excerpt(r.meaning+' '+r.example,q),target:wordTarget(r)})),
  dictionary:dictionary.map(r=>({id:r.normalized,kind:'dictionary',title:r.text,subtitle:'共享词典',excerpt:excerpt(r.senses.map(s=>s.meaning+(s.cefr?' · '+s.cefr:'')).join('；'),q),target:{type:'dictionary',id:r.normalized}})),
  senses:senses.map(r=>({id:r.id,kind:'senses',title:r.word.text,subtitle:r.part+' · '+r.meaning,excerpt:excerpt(r.example,q),target:wordTarget(r.word)})),
  examples:examples.map(r=>({id:r.id,kind:'examples',title:r.sense.word.text,subtitle:[r.sense.part,r.sense.meaning,r.sourceLabel,r.senseFingerprint===r.sense.fingerprint?'':'旧义项语境'].filter(Boolean).join(' · '),excerpt:excerpt(r.text,q),target:wordTarget(r.sense.word)})),
  collocations:collocations.map(r=>({id:r.id,kind:'collocations',title:r.phrase,subtitle:r.sense.word.text+(r.senseFingerprint===r.sense.fingerprint?'':' · 旧义项搭配'),excerpt:excerpt(r.meaning,q),target:wordTarget(r.sense.word)})),
  stories:stories.map(r=>({id:r.id,kind:'stories',title:r.title,subtitle:[r.chapter.level,'V'+r.version,r.publishedAt?'已发布':'草稿'].join(' · '),excerpt:excerpt(r.zh+' '+r.topic,q),target:{type:'story',id:r.chapterId,extra:r.id}})),
  reading:reading.map(r=>({id:r.id,kind:'reading',title:r.name,subtitle:'个人阅读材料 · 标题匹配',excerpt:'',target:{type:'reading',id:r.id}})),
  training:wants('training')?searchTraining(q):[],
  assets:assets.map(r=>({id:r.key,kind:'assets',title:r.key,subtitle:r.kind,excerpt:r.locator,target:{type:'assets',id:r.key}}))
 };
 return {q,groups:searchKinds.filter(wants).map(kind=>({kind,items:groups[kind].slice(0,limit),limited:groups[kind].length>limit}))};
}
