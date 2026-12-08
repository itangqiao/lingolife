import type { PrismaClient } from '@prisma/client';
import { normalizeStoryTerm } from './story-forms';
import { cefrLevels } from './shared-lexicon';
import type { PublishedLevel } from './story-content';

type Profile={lexemeKey:string;cefr:string;pos:string;sourceId:string};
export function profileText(text:string,profiles:Profile[],level:PublishedLevel){
 const tokens=(text.match(/[A-Za-z]+(?:['’-][A-Za-z]+)*/g)||[]).map(normalizeStoryTerm);
 const byWord=new Map<string,Profile[]>();
 for(const p of profiles){if(!cefrLevels.some(l=>l===p.cefr))continue;const list=byWord.get(p.lexemeKey)||[];list.push(p);byWord.set(p.lexemeKey,list)}
 const threshold=cefrLevels.indexOf(level),counts={atOrBelow:0,above:0,ambiguous:0,unlisted:0};
 const flagged=new Map<string,{text:string;count:number;status:'above'|'ambiguous'|'unlisted';levels:string[];pos:string[]}>();
 for(const token of tokens){
  const rows=byWord.get(token)||[],levels=[...new Set(rows.map(r=>r.cefr))].sort((a,b)=>cefrLevels.indexOf(a as typeof cefrLevels[number])-cefrLevels.indexOf(b as typeof cefrLevels[number]));
  const indices=levels.map(l=>cefrLevels.indexOf(l as typeof cefrLevels[number]));
  const status=!indices.length?'unlisted':indices.every(i=>i>threshold)?'above':indices.some(i=>i>threshold)?'ambiguous':'atOrBelow';
  counts[status]++;
  if(status!=='atOrBelow'){const current=flagged.get(token);if(current)current.count++;else flagged.set(token,{text:token,count:1,status,levels,pos:[...new Set(rows.map(r=>r.pos).filter(Boolean))]})}
 }
 return {total:tokens.length,...counts,matched:tokens.length-counts.unlisted,top:[...flagged.values()].sort((a,b)=>Number(b.status==='above')-Number(a.status==='above')||Number(b.status==='ambiguous')-Number(a.status==='ambiguous')||b.count-a.count||a.text.localeCompare(b.text)).slice(0,24),method:'exact-surface-word-pos' as const,notice:'按词形精确匹配词条/词性表；未进行语境词性判别、词形还原或义项消歧。未收录不等于超纲，多个等级跨越目标等级时标记待判断。'};
}
export async function auditVocabularyProfile(db:PrismaClient,text:string,level:PublishedLevel){
 const keys=[...new Set((text.match(/[A-Za-z]+(?:['’-][A-Za-z]+)*/g)||[]).map(normalizeStoryTerm))];
 const [sources,profiles]=await Promise.all([
  db.vocabularyProfileSource.findMany({select:{id:true,title:true,version:true,sourceUrl:true,license:true,attribution:true},orderBy:{id:'asc'}}),
  db.lexemeProfile.findMany({where:{lexemeKey:{in:keys}},select:{lexemeKey:true,cefr:true,pos:true,sourceId:true}})
 ]);
 return {...profileText(text,profiles,level),sources,available:sources.length>0};
}
