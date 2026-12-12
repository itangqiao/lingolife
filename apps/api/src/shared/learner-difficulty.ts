import type { PrismaClient } from '@prisma/client';
import { analyzeMorphology, morphologyKeys, type MorphToken } from './english-morphology';
import { normalizeStoryTerm } from '../modules/story/story-forms';

type LearnerWord={id?:string;text:string;mastery:string;lexemeKey?:string|null;meaning?:string;part?:string};
type ReviewKind='new'|'inferred-new'|'unassessed'|'unrecorded'|'conflicting';
type DifficultyOptions={strictEvidence?:boolean};
function compatiblePart(part:string|undefined,predicted:string|null){
 if(!part?.trim()||!predicted)return false;
 const value=part.toLowerCase(),labels:string[]=[];
 if(/(?:^|\W)(?:n\.|noun)(?:$|\W)/.test(value))labels.push('noun');
 if(/(?:^|\W)(?:v\.|verb)(?:$|\W)/.test(value))labels.push('verb');
 if(/(?:^|\W)(?:adj\.|adjective)(?:$|\W)/.test(value))labels.push('adjective');
 if(/(?:^|\W)(?:adv\.|adverb)(?:$|\W)/.test(value))labels.push('adverb');
 return labels.includes(predicted)||(predicted==='be-verb'&&labels.includes('verb'));
}
function uniqueRows(rows:LearnerWord[]){
 return [...new Map(rows.map(w=>[w.id||JSON.stringify([normalizeStoryTerm(w.text),w.mastery,w.part||'',w.meaning??null]),w])).values()];
}
export function learnerDifficulty(text:string,words:LearnerWord[],tokens:MorphToken[]=analyzeMorphology(text),options:DifficultyOptions={}){
 const strict=options.strictEvidence===true;
 const legacy=new Map<string,LearnerWord[]>(),surfaces=new Map<string,LearnerWord[]>(),lemmas=new Map<string,LearnerWord[]>();
 for(const w of words){
  const surface=normalizeStoryTerm(w.text),root=w.lexemeKey?normalizeStoryTerm(w.lexemeKey):'';
  if(!strict){
   const key=root||surface;if(key){const list=legacy.get(key)||[];list.push(w);legacy.set(key,list)}
   continue;
  }
  if(surface){const list=surfaces.get(surface)||[];list.push(w);surfaces.set(surface,list)}
  if(root&&root!==surface){const list=lemmas.get(root)||[];list.push(w);lemmas.set(root,list)}
 }
 const counts={recognized:0,newTokens:0,unassessed:0,unrecorded:0,inferredRecognized:0,inferredNew:0,conflicting:0};
 const reviewMap=new Map<string,{text:string;count:number;kind:ReviewKind;lemma:string|null}>();
 for(const t of tokens){
  let matched:LearnerWord[]=[],isInferred=false;
  if(strict){
   const direct=surfaces.get(t.text)||[];
   const inferred=direct.length?[]:uniqueRows([...(surfaces.get(t.lemma||'')||[]),...(lemmas.get(t.lemma||'')||[])].filter(w=>compatiblePart(w.part,t.pos)));
   matched=direct.length?direct:inferred;isInferred=!direct.length&&inferred.length>0;
  }else{
   const direct=legacy.get(t.text)||[],inferred=!direct.length&&t.lemma?legacy.get(t.lemma)||[]:[];
   matched=direct.length?direct:inferred;isInferred=!direct.length&&inferred.length>0;
  }
  const statuses=new Set(matched.map(w=>strict&&w.meaning!==undefined&&!w.meaning.trim()?'UNASSESSED':w.mastery));
  let kind:ReviewKind|null=null;
  if(!matched.length){if(strict){counts.unrecorded++;kind='unrecorded'}else{counts.unassessed++;kind='unassessed'}}
  else if(statuses.size>1){counts.conflicting++;kind='conflicting'}
  else if(statuses.has('UNASSESSED')){counts.unassessed++;kind='unassessed'}
  else if(statuses.has('NEW')){if(isInferred){counts.inferredNew++;kind='inferred-new'}else{counts.newTokens++;kind='new'}}
  else if(['PASSIVE','LEARNING','ACTIVE'].some(s=>statuses.has(s))){if(isInferred)counts.inferredRecognized++;else counts.recognized++}
  else{counts.unassessed++;kind='unassessed'}
  if(kind){const key=JSON.stringify([t.text,kind,t.lemma]);const old=reviewMap.get(key);if(old)old.count++;else reviewMap.set(key,{text:t.text,count:1,kind,lemma:isInferred?t.lemma:null})}
 }
 const total=tokens.length,percent=(n:number)=>total?Math.round(1000*n/total)/10:0;
 const exactRecorded=counts.recognized+counts.newTokens;
 const estimatedRecorded=exactRecorded+counts.inferredRecognized+counts.inferredNew;
 const unknown=counts.unassessed+counts.unrecorded+counts.conflicting;
 const recommendations:string[]=[];
 if(!total)recommendations.push('正文为空，请先添加内容。');
 else{
  if(counts.newTokens/total>.05)recommendations.push('已标记生词超过正文词次的 5%，建议先预习或减少新增目标词。');
  if(counts.inferredNew)recommendations.push('推断词形可能对应个人生词，请检查具体语境。');
  if((unknown+counts.inferredRecognized+counts.inferredNew)/total>.1)recommendations.push('仍有较多词次缺少精确掌握证据，先抽查未评估词再判断是否适合 i+1。');
  if(!recommendations.length)recommendations.push('现有词汇记录显示可尝试阅读；仍需结合句法、语境和阅读理解自评。');
 }
 const reviewOrder:Record<ReviewKind,number>={new:0,'inferred-new':1,unassessed:2,conflicting:3,unrecorded:4};
 const review=[...reviewMap.values()].sort((a,b)=>reviewOrder[a.kind]-reviewOrder[b.kind]||b.count-a.count||a.text.localeCompare(b.text)).slice(0,20);
 return {total,...counts,recordedPercent:percent(exactRecorded),recognizedPercent:percent(counts.recognized),newPercent:percent(counts.newTokens),unassessedPercent:percent(counts.unassessed),unrecordedPercent:percent(counts.unrecorded),estimatedRecordedPercent:percent(estimatedRecorded),inferredPercent:percent(counts.inferredRecognized+counts.inferredNew),conflictingPercent:percent(counts.conflicting),review,recommendations,notice:strict?'精确词形优先；推断词形须有词性兼容的个人词条。空释义、未收录词与冲突记录分开统计，均不自动判为生词。认识记录不等于已理解当前语境义项。建议阈值是产品启发式，不是实测 i+1 或 CEFR 等级。':'按个人词级记录计算精确匹配与词形推断；认识记录不等于已理解当前语境义项。'};
}
export async function auditLearnerDifficulty(db:PrismaClient,text:string,options:DifficultyOptions={},tokens=analyzeMorphology(text)){
 const keys=morphologyKeys(tokens);
 // Query all relevant records, not a recent 500-word sample; no model call or write.
 const words=keys.length?await db.word.findMany({where:{OR:[{lexemeKey:{in:keys}},{normalized:{in:keys}}]},select:{id:true,text:true,mastery:true,lexemeKey:true,meaning:true,part:true}}):[];
 return learnerDifficulty(text,words,tokens,options);
}
