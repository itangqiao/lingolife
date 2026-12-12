import { levelRules } from './story-seasons';
import type { PublishedLevel, Target } from './story-content';
type WordEvidence={text:string;mastery:string};
const normalize=(s:string)=>s.normalize('NFKC').replace(/[’‘]/g,"'").toLowerCase().trim();
export function lexicalEvidence(text:string,words:WordEvidence[]){
 const tokens=(text.match(/[A-Za-z]+(?:['’-][A-Za-z]+)*/g)||[]).map(normalize);
 const bank=new Map<string,string>();
 for(const w of words){const key=normalize(w.text);if(/^[a-z]+(?:['-][a-z]+)*$/.test(key))bank.set(key,w.mastery)}
 let recognized=0,newTokens=0,unassessed=0;
 const unassessedCounts=new Map<string,number>();
 const newCounts=new Map<string,number>();
 for(const token of tokens){
  const status=bank.get(token);
  if(status==='ACTIVE'||status==='LEARNING'||status==='PASSIVE')recognized++;
  else if(status==='NEW'){newTokens++;newCounts.set(token,(newCounts.get(token)||0)+1)}
  else{unassessed++;unassessedCounts.set(token,(unassessedCounts.get(token)||0)+1)}
 }
 const top=(m:Map<string,number>)=>[...m].sort((a,b)=>b[1]-a[1]||a[0].localeCompare(b[0])).slice(0,12).map(([text,count])=>({text,count}));
 const total=tokens.length;
 return {total,recognized,newTokens,unassessed,recordedPercent:total?Math.round((recognized+newTokens)*1000/total)/10:0,recognizedPercent:total?Math.round(recognized*1000/total)/10:0,newPercent:total?Math.round(newTokens*1000/total)/10:0,unassessedPercent:total?Math.round(unassessed*1000/total)/10:0,topNew:top(newCounts),topUnassessed:top(unassessedCounts)};
}
export function textAudit(text:string,targets:Target[],match:(text:string,word:string)=>boolean,level:PublishedLevel='A2'){
 const rule=levelRules[level];
 const count=(text.match(/[A-Za-z]+(?:['’-][A-Za-z]+)*/g)||[]).length;
 const missing=targets.filter(t=>!match(text,t.text)).map(t=>t.text);
 const evidence=targets.filter(t=>t.evidence);
 return {wordCount:count,lengthPass:count>=rule.minWords&&count<=rule.maxWords,minWords:rule.minWords,maxWords:rule.maxWords,targetCount:targets.length,targetCountPass:targets.length>=rule.minTargets&&targets.length<=rule.maxTargets,minTargets:rule.minTargets,maxTargets:rule.maxTargets,missing,sourceCheckedTargets:evidence.length,sourceUncheckedTargets:targets.length-evidence.length,reviewStatus:'editorial-draft' as const};
}
