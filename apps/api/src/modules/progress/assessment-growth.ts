export const vocabularySnapshotMethod='lexical-v1';
export function countKnownVocabulary(evidence:ReadonlyMap<string,{known:boolean}>,aliases:ReadonlyMap<string,string>){
 const forms=[...evidence].filter(([k,v])=>/^[a-z]+(?:[-'][a-z]+)*$/.test(k)&&v.known).map(([k])=>k);
 return {knownForms:forms.length,headwordEstimate:new Set(forms.map(k=>aliases.get(k)??k)).size};
}
export type AssessmentPoint={id:string;level:string;strategy:string;startedAt:Date;tokenCount:number;exactCoverage:number;wpm:number|null;correct:number;total:number;knownFormsAtStart:number|null;headwordsAtStart:number|null;vocabularyMethod:string|null};
export function assessmentGrowth(rows:readonly AssessmentPoint[]){
 const groups=new Map<string,AssessmentPoint[]>();
 for(const p of rows){
  if(p.vocabularyMethod!==vocabularySnapshotMethod||p.knownFormsAtStart===null||p.headwordsAtStart===null||!Number.isSafeInteger(p.knownFormsAtStart)||!Number.isSafeInteger(p.headwordsAtStart)||p.headwordsAtStart<0||p.knownFormsAtStart<p.headwordsAtStart||p.total<=0||p.correct<0||p.correct>p.total||p.tokenCount<=0||(p.strategy!=='scan'&&(p.wpm===null||!Number.isFinite(p.wpm)||p.wpm<=0))||!Number.isFinite(p.exactCoverage)||p.exactCoverage<0||p.exactCoverage>100)continue;
  const key=JSON.stringify([p.level,p.strategy,p.vocabularyMethod]),list=groups.get(key)??[];list.push({...p,wpm:p.strategy==='scan'?null:p.wpm});groups.set(key,list);
 }
 return [...groups].map(([key,points])=>{
  points.sort((a,b)=>a.startedAt.getTime()-b.startedAt.getTime()||a.id.localeCompare(b.id));
  const first=points[0],last=points[points.length-1],round=(n:number)=>Math.round(n*10)/10;
  return {key,level:first.level,strategy:first.strategy,method:first.vocabularyMethod,points:points.map(p=>({...p,accuracy:round(100*p.correct/p.total)})),delta:points.length<2?null:{knownForms:last.knownFormsAtStart!-first.knownFormsAtStart!,headwords:last.headwordsAtStart!-first.headwordsAtStart!,coverage:round(last.exactCoverage-first.exactCoverage),wpm:last.wpm===null||first.wpm===null?null:round(last.wpm-first.wpm),accuracy:round(100*(last.correct/last.total-first.correct/first.total))}};
 }).sort((a,b)=>a.level.localeCompare(b.level)||a.strategy.localeCompare(b.strategy));
}
