import type { Prisma, PrismaClient } from '@prisma/client';
import { normalizeStoryTerm } from '../../story/story-forms';
import { topicUnits } from '../../immersion/topic-vocabulary-content';
import { dayWindow, summarizeBreadth } from '../../breadth/breadth-learning';
import { paceSummary } from '../../breadth/breadth-analytics';
import { planBreadth } from '../../breadth/breadth-plan';
import { frequencyMap } from '../imports/frequency-map';
import {countKnownVocabulary,vocabularySnapshotMethod} from '../../progress/assessment-growth';
import {vocabularyStockTrend} from './vocabulary-stock-trend';
import {vocabularyStageGoals,vocabularyStageResult} from './vocabulary-stage-history';
import {readingHistoryLimit,summarizeReadingSenseHistory} from '../../reading/assessment/reading-sense-history';
export const singleWord=(text:string)=>/^[a-z]+(?:[-'][a-z]+)*$/.test(text);
export const tokenize=(text:string)=>(text.match(/[A-Za-z]+(?:['’\-][A-Za-z]+)*/g)||[]).map(normalizeStoryTerm);
type WordEvidence={normalized:string;mastery:string;meaning:string};
type FormEvidence={normalized:string;forms:string[]};
type ExchangeEvidence={normalized:string;exchange:string};
export function formIndex(lexemes:FormEvidence[],references:ExchangeEvidence[]){
 const claims=new Map<string,Set<string>>();
 const add=(rawForm:string,rawBase:string)=>{
  const form=normalizeStoryTerm(rawForm),base=normalizeStoryTerm(rawBase);
  if(!singleWord(form)||!singleWord(base)||form===base)return;
  const list=claims.get(form)??new Set<string>();list.add(base);claims.set(form,list);
 };
 for(const l of lexemes)for(const form of l.forms)add(form,l.normalized);
 for(const r of references){
  const fields=r.exchange.split('/').map(s=>{const n=s.indexOf(':');return n<0?['','']:[s.slice(0,n),s.slice(n+1)]});
  const bases=[...new Set(fields.filter(([tag,v])=>tag==='0'&&v).map(([,v])=>normalizeStoryTerm(v)))];
  if(bases.length===1&&fields.some(([tag,v])=>tag==='1'&&/^[pdi3srt]$/.test(v)))add(r.normalized,bases[0]);
  if(!bases.length)for(const [tag,value] of fields)if(/^[pdi3srt]$/.test(tag))add(value,r.normalized);
 }
 const aliases=new Map<string,string>(),ambiguous=new Set<string>();
 for(const [form,bases] of claims){
  if(bases.size!==1){ambiguous.add(form);continue}
  const base=[...bases][0];
  // Do not follow chains, loops or competing roots.
  if(claims.has(base)){ambiguous.add(form);continue}
  aliases.set(form,base);
 }
 return {aliases,ambiguous};
}
export function wordEvidence(words:WordEvidence[]){
 const map=new Map<string,{known:boolean;meaning:boolean}>();
 for(const w of words){
  const key=normalizeStoryTerm(w.normalized),known=['PASSIVE','LEARNING','ACTIVE'].includes(w.mastery),meaning=!!w.meaning.trim(),old=map.get(key);
  map.set(key,old?{known:old.known&&known,meaning:old.meaning&&meaning}:{known,meaning});
 }
 return map;
}
export function analyzeCoverage(text:string,words:Map<string,{known:boolean;meaning:boolean}>,aliases:Map<string,string>,unknownLimit=50){
 const tokens=tokenize(text),freq=new Map<string,number>();
 for(const t of tokens)freq.set(t,(freq.get(t)??0)+1);
 let exactKnown=0,mappedKnown=0,recordedNew=0,unassessed=0;
 const unknown:{token:string;count:number;state:string;lemma:string|null}[]=[];
 for(const [token,count] of freq){
  const record=words.get(token),lemma=aliases.get(token)??null;
  if(record?.known){exactKnown+=count;continue}
  // An explicit NEW record takes precedence over inferred knowledge.
  if(record?.meaning){recordedNew+=count;unknown.push({token,count,state:'new',lemma});continue}
  if(!record&&lemma&&words.get(lemma)?.known){mappedKnown+=count;continue}
  unassessed+=count;unknown.push({token,count,state:'unassessed',lemma});
 }
 return {tokens:tokens.length,unique:freq.size,exactKnown,mappedKnown,recordedNew,unassessed,exactPercent:tokens.length?Math.round(exactKnown/tokens.length*1000)/10:0,withFormsPercent:tokens.length?Math.round((exactKnown+mappedKnown)/tokens.length*1000)/10:0,unknown:unknown.sort((a,b)=>b.count-a.count||a.token.localeCompare(b.token)).slice(0,unknownLimit)};
}
export async function loadLexicalEvidence(db:Prisma.TransactionClient|PrismaClient){
 const [words,lexemes,refs]=await Promise.all([
  db.word.findMany({select:{id:true,normalized:true,mastery:true,meaning:true}}),
  db.lexeme.findMany({where:{NOT:{forms:{isEmpty:true}}},select:{normalized:true,forms:true}}),
  db.dictionaryEntryReference.findMany({where:{exchange:{not:''}},select:{normalized:true,exchange:true}})
 ]);
 return {words,evidence:wordEvidence(words),...formIndex(lexemes,refs)};
}
// Read-only editorial membership snapshot; ten groups mirror PR #82's
// project-v1 seed migration (e03470cd), plus explicit pairs in core-relations.
// Keep each member independent; this does not create another mutable family table.
export const editorialFamilies:Record<string,string[]>={
 develop:['develop','development','developer','developed'],
 decide:['decide','decision','decisive','indecisive'],
 communicate:['communicate','communication','communicative'],
 educate:['educate','education','educational','educator'],
 employ:['employ','employment','employee','employer','unemployed'],
 improve:['improve','improvement','improved'],
 respond:['respond','response','responsive'],
 produce:['produce','production','producer','productive'],
 analyse:['analyse','analysis','analytical','analyst'],
 compete:['compete','competition','competitive','competitor'],
 access:['access','accessible'],measure:['measure','measurement'],
 apply:['apply','application'],permit:['permit','permission'],
 adjust:['adjust','adjustment'],exploit:['exploit','exploitation']
};
export function countFamilies(keys:Set<string>){
 const groups=Object.entries(editorialFamilies).map(([root,members])=>({root,members,known:members.filter(m=>keys.has(m))}));
 const covered=groups.filter(g=>g.known.length);
 return {coveredGroups:covered.length,totalGroups:groups.length,multipleKnownMembers:covered.filter(g=>g.known.length>1).length,knownMembers:new Set(covered.flatMap(g=>g.known)).size,groups};
}
export function themeCoverage(evidence:Map<string,{known:boolean;meaning:boolean}>){
 const groups=new Map<string,{title:string;levels:Set<string>;headwords:Set<string>;expressions:Set<string>}>();
 for(const unit of topicUnits){
  const title=unit.series?.title||unit.zh;
  const group=groups.get(title)??{title,levels:new Set<string>(),headwords:new Set<string>(),expressions:new Set<string>()};
  group.levels.add(unit.level);
  for(const item of unit.items){
   if(item.core?.headword)group.headwords.add(normalizeStoryTerm(item.core.headword));
   group.expressions.add(normalizeStoryTerm(item.phrase));
  }
  groups.set(title,group);
 }
 return [...groups.values()].map(g=>({title:g.title,levels:[...g.levels].sort(),headwords:g.headwords.size,knownHeadwords:[...g.headwords].filter(t=>evidence.get(t)?.known).length,expressions:g.expressions.size,knownExpressions:[...g.expressions].filter(t=>evidence.get(t)?.known).length})).sort((a,b)=>b.headwords-a.headwords||a.title.localeCompare(b.title));
}
const snapshotMethod=vocabularySnapshotMethod;
export async function captureVocabularySnapshot(db:PrismaClient,now=new Date()){
 const data=await db.$transaction(async tx=>{
  const {words,evidence,aliases}=await loadLexicalEvidence(tx);
  const senses=await tx.wordSense.findMany({where:{archivedAt:null},select:{wordId:true,mastery:true}});
  return {date:dayWindow(now).date,capturedAt:now,method:snapshotMethod,recorded:words.length,...countKnownVocabulary(evidence,aliases),knownPhrases:[...evidence].filter(([k,v])=>v.known&&k.includes(' ')).length,senseTotal:senses.length,senseKnown:senses.filter(s=>['PASSIVE','LEARNING','ACTIVE'].includes(s.mastery)).length,wordsWithSenses:new Set(senses.map(s=>s.wordId)).size};
 },{isolationLevel:'RepeatableRead',timeout:30000});
 // Keep the most recent successful observation on each UTC+8 day, including decreases.
 await db.$executeRaw`INSERT INTO "VocabularyDailySnapshot" ("date","capturedAt","method","recorded","knownForms","headwordEstimate","knownPhrases","senseTotal","senseKnown","wordsWithSenses") VALUES (${data.date},${data.capturedAt},${data.method},${data.recorded},${data.knownForms},${data.headwordEstimate},${data.knownPhrases},${data.senseTotal},${data.senseKnown},${data.wordsWithSenses}) ON CONFLICT ("date") DO UPDATE SET "capturedAt"=EXCLUDED."capturedAt","method"=EXCLUDED."method","recorded"=EXCLUDED."recorded","knownForms"=EXCLUDED."knownForms","headwordEstimate"=EXCLUDED."headwordEstimate","knownPhrases"=EXCLUDED."knownPhrases","senseTotal"=EXCLUDED."senseTotal","senseKnown"=EXCLUDED."senseKnown","wordsWithSenses"=EXCLUDED."wordsWithSenses" WHERE "VocabularyDailySnapshot"."capturedAt" < EXCLUDED."capturedAt"`;
 return {ok:true};
}
export async function readVocabularyMilestones(db:PrismaClient,now=new Date()){
 return db.$transaction(async tx=>{
  const {words,evidence,aliases,ambiguous}=await loadLexicalEvidence(tx);
  const known=new Set([...evidence].filter(([k,v])=>singleWord(k)&&v.known).map(([k])=>k));
  const headwords=new Set([...known].map(k=>aliases.get(k)??k));
  const [snapshots,senses,collocations,decisions,imports,states,history]=await Promise.all([
   tx.vocabularyFrequencySnapshot.findMany({orderBy:[{importedAt:'desc'},{id:'asc'}],select:{id:true,sourceKey:true,unit:true,entries:{select:{lexemeKey:true,rank:true},orderBy:{rank:'asc'}}}}),
   tx.wordSense.findMany({where:{archivedAt:null},select:{id:true,fingerprint:true,mastery:true}}),
   tx.wordSenseCollocation.findMany({where:{archivedAt:null,sense:{archivedAt:null}},select:{senseId:true,senseFingerprint:true,mastery:true}}),
   tx.wordBreadthDecision.findMany({where:{createdAt:{gte:new Date(dayWindow(now).start.getTime()-29*86400000),lte:now}},select:{wordId:true,action:true,before:true,after:true,createdAt:true}}),
   tx.knownVocabularyImport.findMany({where:{createdAt:{lte:now}},orderBy:{createdAt:'desc'},take:10,select:{id:true,sourceName:true,itemCount:true,createdAt:true}}),
   tx.wordBreadthState.findMany({where:{word:{mastery:'NEW'}},select:{wordId:true,dueAt:true}}),
   tx.vocabularyDailySnapshot.findMany({where:{date:{lte:dayWindow(now).date},capturedAt:{lte:now},method:snapshotMethod},orderBy:{date:'desc'},take:90})
  ]);
  const readingRows=await tx.readingSenseRecognition.findMany({where:{createdAt:{gte:new Date(dayWindow(now).start.getTime()-89*86400000),lte:now}},orderBy:[{createdAt:'desc'},{id:'desc'}],take:readingHistoryLimit+1,select:{id:true,senseId:true,senseFingerprint:true,bodyHash:true,result:true,createdAt:true}});
  const readingSenseHistory=summarizeReadingSenseHistory(readingRows,now);
  const milestones=await Promise.all(vocabularyStageGoals.map(async goal=>{
   const first=await tx.vocabularyDailySnapshot.findFirst({where:{method:snapshotMethod,date:{lte:dayWindow(now).date},capturedAt:{lte:now},headwordEstimate:{gte:goal}},orderBy:{date:'asc'},select:{date:true,capturedAt:true,headwordEstimate:true,recorded:true,senseTotal:true,senseKnown:true,wordsWithSenses:true}});
   return vocabularyStageResult(goal,headwords.size,first);
  }));
  const active=new Map(senses.map(s=>[s.id,s.fingerprint])),valid=collocations.filter(c=>active.get(c.senseId)===c.senseFingerprint);
  const latest=new Map<string,typeof snapshots[number]>();
  for(const s of snapshots)if(!latest.has(s.sourceKey))latest.set(s.sourceKey,s);
  const bands=[...latest.values()].map(s=>({id:s.id,sourceKey:s.sourceKey,unit:s.unit,total:s.entries.length,bands:Array.from({length:Math.ceil(s.entries.length/1000)},(_,i)=>{
   const rows=s.entries.filter(r=>r.rank>i*1000&&r.rank<=(i+1)*1000);
   return {band:i+1,total:rows.length,known:rows.filter(r=>known.has(r.lexemeKey)).length,mapped:s.unit==='lemma'?rows.filter(r=>!known.has(r.lexemeKey)&&headwords.has(r.lexemeKey)).length:0};
  })}));
  const days=Array.from({length:30},(_,i)=>{const date=dayWindow(new Date(now.getTime()-(29-i)*86400000)).date;return {date,...summarizeBreadth(decisions.filter(d=>dayWindow(d.createdAt).date===date))}});
  const dueByWord=new Map(states.map(s=>[s.wordId,s.dueAt]));
  const maps=[...latest.values()].filter(s=>s.unit==='lemma').map(s=>({snapshotId:s.id,sourceKey:s.sourceKey,...frequencyMap(s.entries,words.map(w=>({normalized:w.normalized,mastery:w.mastery,meaning:w.meaning,dueAt:dueByWord.get(w.id)??null})),now)}));
  const plan=planBreadth(decisions,words.map(w=>{const key=normalizeStoryTerm(w.normalized);return {id:w.id,mastery:w.mastery,meaning:w.meaning,root:singleWord(key)?aliases.get(key)??key:null,dueAt:dueByWord.get(w.id)??null}}),headwords,now);
  return {maps,plan,readingSenseHistory,stockTrend:vocabularyStockTrend(history,dayWindow(now).date,headwords.size,plan.availableRoots,imports.map(i=>i.createdAt),now),history:history.reverse(),recorded:words.length,knownForms:known.size,knownPhrases:[...evidence].filter(([k,v])=>v.known&&k.includes(' ')).length,headwordEstimate:headwords.size,ambiguousForms:ambiguous.size,families:countFamilies(known),themes:themeCoverage(evidence),senses:{total:senses.length,known:senses.filter(s=>s.mastery!=='NEW').length},collocations:{total:valid.length,known:valid.filter(s=>s.mastery!=='NEW').length},milestones,bands,days,pace:[7,30].map(n=>paceSummary(decisions,now,n)),imports,notice:'归并词头是有来源的近似口径：仅使用共享词形与 ECDICT 明确屈折关系；歧义/链式映射保持分开。词族覆盖使用现有编辑词族的固定成员快照，逐词确认，不代表所有英语词族。熟词由用户自评，具体义项、搭配和文章理解独立统计。'};
 },{isolationLevel:'RepeatableRead',timeout:30000});
}
