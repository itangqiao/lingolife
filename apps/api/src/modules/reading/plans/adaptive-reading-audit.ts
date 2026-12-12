import type { PrismaClient } from '@prisma/client';
import type { TopicUnit } from '../../immersion/topic-vocabulary-content';
import { adaptiveReadingUnits } from './adaptive-reading-content';
import { normalizeStoryTerm } from '../../story/story-forms';
import { includesExpression } from '../../core/core-vocabulary-growth';
type WordEvidence={text:string;mastery:string;meaning:string};
type ProfileEvidence={headword:string;cefr:string;sourceId:string};
const levels=['A1','A2','B1','B2','C1','C2'];
const states=['active','developing','new','unassessed'] as const;
type State=typeof states[number];
const tokenize=(text:string)=>(text.match(/[A-Za-z]+(?:['’-][A-Za-z]+)*/g)||[]).map(normalizeStoryTerm);
export function analyzeCoreReading(unit:TopicUnit,words:WordEvidence[],profiles:ProfileEvidence[]=[]){
 const paragraphs=unit.series?.reading||[];
 const tokens=paragraphs.flatMap(p=>tokenize(p.en));
 const frequency=new Map<string,number>();
 for(const t of tokens)frequency.set(t,(frequency.get(t)||0)+1);
 const evidence=new Map<string,Set<State>>();
 for(const word of words){
  const key=normalizeStoryTerm(word.text);
  if(!frequency.has(key))continue;
  // An imported headword with a blank definition is still unassessed, including NEW.
  const state:State=!word.meaning.trim()?'unassessed':word.mastery==='ACTIVE'?'active':['PASSIVE','LEARNING'].includes(word.mastery)?'developing':word.mastery==='NEW'?'new':'unassessed';
  const set=evidence.get(key)||new Set<State>();set.add(state);evidence.set(key,set);
 }
 const profileByWord=new Map<string,ProfileEvidence[]>();
 for(const p of profiles){const key=normalizeStoryTerm(p.headword);if(!frequency.has(key)||!levels.includes(p.cefr))continue;const list=profileByWord.get(key)||[];list.push(p);profileByWord.set(key,list)}
 const counts={active:0,developing:0,new:0,unassessed:0},unique={active:0,developing:0,new:0,unassessed:0};
 const rows=[...frequency].map(([text,count])=>{
  const records=evidence.get(text);
  // Ambiguous normalized aliases cannot support a stronger positive claim.
  const state:State=records?.size===1?[...records][0]:'unassessed';
  counts[state]+=count;unique[state]++;
  const entries=profileByWord.get(text)||[];
  const profileLevels=[...new Set(entries.map(p=>p.cefr))].sort((a,b)=>levels.indexOf(a)-levels.indexOf(b));
  return {text,count,state,profileLevels,profileSources:[...new Set(entries.map(p=>p.sourceId))]};
 }).sort((a,b)=>b.count-a.count||a.text.localeCompare(b.text));
 const total=tokens.length;
 const percent=(n:number)=>total?Math.round(n*1000/total)/10:0;
 // Basic sentence-length indicators, not a syntactic parser or a CEFR classifier.
 const sentenceLengths=paragraphs.flatMap(p=>p.en.split(/[.!?]+(?:\s|$)/u).map(tokenize).map(t=>t.length).filter(n=>n>0));
 const targetOccurrences=unit.items.map(i=>({id:i.id,phrase:i.phrase,paragraphs:paragraphs.flatMap((p,n)=>includesExpression(p.en,i.phrase)?[n+1]:[])}));
 const targetCount=targetOccurrences.filter(t=>t.paragraphs.length>0).length;
 const profileCount=rows.filter(r=>r.profileLevels.length).reduce((n,r)=>n+r.count,0);
 const above=rows.filter(r=>r.profileLevels.length&&r.profileLevels.every(l=>levels.indexOf(l)>levels.indexOf(unit.level)));
 return {total,uniqueTotal:frequency.size,counts,unique,percentages:{active:percent(counts.active),developing:percent(counts.developing),new:percent(counts.new),unassessed:percent(counts.unassessed)},recordedPercent:percent(total-counts.unassessed),profilePercent:percent(profileCount),aboveLevelTokens:above.reduce((n,r)=>n+r.count,0),sentenceCount:sentenceLengths.length,averageSentenceLength:sentenceLengths.length?Math.round(total/sentenceLengths.length*10)/10:0,longestSentence:Math.max(0,...sentenceLengths),targetCount,targetTotal:unit.items.length,targets:targetOccurrences,words:rows,notice:'按实际拼写统计全文词次；ACTIVE 为个人词头主动使用标记，不能确认具体义项。空释义、未录入词及冲突记录均未评估。CEFR-J 等词头等级为参考，非文章定级；句长是粗略指标。'};
}
export async function readCoreReadingAudits(db:PrismaClient,level:string){
 const units=adaptiveReadingUnits.filter(u=>u.level===level);
 const tokens=[...new Set(units.flatMap(u=>u.series!.reading.flatMap(p=>tokenize(p.en))))];
 const [words,profiles]=await Promise.all([
  db.word.findMany({where:{OR:[{normalized:{in:tokens}},{lexemeKey:{in:tokens}}]},select:{text:true,mastery:true,meaning:true}}),
  db.lexemeProfile.findMany({where:{lexemeKey:{in:tokens}},select:{headword:true,cefr:true,sourceId:true}})
 ]);
 return Object.fromEntries(units.map(u=>[u.id,analyzeCoreReading(u,words,profiles)]));
}
