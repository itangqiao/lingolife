import type { PrismaClient } from '@prisma/client';
import { analyzeMorphology, morphologyKeys, type MorphToken } from './english-morphology';
import { normalizeStoryTerm } from './story-forms';

type LearnerWord={text:string;mastery:string;lexemeKey?:string|null};
export function learnerDifficulty(text:string,words:LearnerWord[],tokens:MorphToken[]=analyzeMorphology(text)){
 const entries=new Map<string,Set<string>>();
 for(const w of words){
  const k=w.lexemeKey||normalizeStoryTerm(w.text);
  const statuses=entries.get(k)||new Set<string>();statuses.add(w.mastery);entries.set(k,statuses);
 }
 const counts={recognized:0,newTokens:0,unassessed:0,inferredRecognized:0,inferredNew:0,conflicting:0};
 const review=new Map<string,{text:string;count:number;kind:'new'|'inferred-new'|'unassessed'|'conflicting';lemma:string|null}>();
 for(const t of tokens){
  const direct=entries.get(t.text),inferred=!direct&&t.lemma?entries.get(t.lemma):undefined;
  const statuses=direct||inferred;
  let kind:'new'|'inferred-new'|'unassessed'|'conflicting'|null=null;
  if(!statuses?.size){counts.unassessed++;kind='unassessed'}
  else if(statuses.size>1){counts.conflicting++;kind='conflicting'}
  else if(statuses.has('NEW')){if(direct){counts.newTokens++;kind='new'}else{counts.inferredNew++;kind='inferred-new'}}
  else if(['PASSIVE','LEARNING','ACTIVE'].some(s=>statuses.has(s))){if(direct)counts.recognized++;else counts.inferredRecognized++}
  else {counts.unassessed++;kind='unassessed'}
  if(kind){const key=JSON.stringify([t.text,kind,t.lemma]);const old=review.get(key);if(old)old.count++;else review.set(key,{text:t.text,count:1,kind,lemma:inferred?t.lemma:null})}
 }
 const total=tokens.length,percent=(n:number)=>total?Math.round(1000*n/total)/10:0;
 const exactRecorded=counts.recognized+counts.newTokens;
 const estimatedRecorded=exactRecorded+counts.inferredRecognized+counts.inferredNew;
 const unknown=counts.unassessed+counts.conflicting;
 const recommendations:string[]=[];
 if(!total)recommendations.push('正文为空，请先添加内容。');
 else{
  if(counts.newTokens/total>.05)recommendations.push('已标记生词超过正文词次的 5%，建议先预习或减少新增目标词。');
  if(counts.inferredNew)recommendations.push('推断词形可能对应个人生词，请检查具体语境。');
  if((unknown+counts.inferredRecognized+counts.inferredNew)/total>.1)recommendations.push('仍有较多词次缺少精确掌握证据，先抽查未评估词再判断是否适合 i+1。');
  if(!recommendations.length)recommendations.push('现有词汇记录显示可尝试阅读；仍需结合句法、语境和阅读理解自评。');
 }
 return {total,...counts,recordedPercent:percent(exactRecorded),recognizedPercent:percent(counts.recognized),newPercent:percent(counts.newTokens),unassessedPercent:percent(counts.unassessed),estimatedRecordedPercent:percent(estimatedRecorded),inferredPercent:percent(counts.inferredRecognized+counts.inferredNew),conflictingPercent:percent(counts.conflicting),review:[...review.values()].sort((a,b)=>Number(b.kind==='new')-Number(a.kind==='new')||Number(b.kind==='inferred-new')-Number(a.kind==='inferred-new')||b.count-a.count||a.text.localeCompare(b.text)).slice(0,20),recommendations,notice:'按个人词级记录计算精确匹配与推断匹配，认识记录并非语境中真正理解；未评估词不算生词。建议阈值为产品启发式，非已测得的 i+1 或 CEFR 等级。'};
}
export async function auditLearnerDifficulty(db:PrismaClient,text:string){
 const tokens=analyzeMorphology(text),keys=morphologyKeys(tokens);
 // Query all relevant records, not a recent 500-word sample; no model call or write.
 const words=keys.length?await db.word.findMany({where:{OR:[{lexemeKey:{in:keys}},{normalized:{in:keys}}]},select:{text:true,mastery:true,lexemeKey:true}}):[];
 return learnerDifficulty(text,words,tokens);
}
