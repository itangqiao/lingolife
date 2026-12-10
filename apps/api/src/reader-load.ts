// Product heuristics, separate from contextual sense and CEFR certification.
export const readerLoadModes=['comfortable','balanced','intensive'] as const;
export type ReaderLoadMode=typeof readerLoadModes[number];
export type ReaderLoadStatus='high-load'|'limited-evidence'|'within-budget';
const readerLoadPolicy:Record<ReaderLoadMode,{factor:number;maxNew:number;maxUncertain:number}>={"comfortable":{"factor":0.65,"maxNew":3,"maxUncertain":15},"balanced":{"factor":1,"maxNew":5,"maxUncertain":25},"intensive":{"factor":1.25,"maxNew":8,"maxUncertain":35}};
type Counts={total:number;recognized:number;newTokens:number;inferredRecognized:number;inferredNew:number;unrecorded:number;unassessed:number;conflicting:number};
type LexicalCounts={atOrBelow:number;above:number;mixed:number;unlisted:number};
export function readerBudget(base:number,mode:ReaderLoadMode,previous?:ReaderLoadStatus){
 const p=readerLoadPolicy[mode];
 const reduced=previous==="high-load";
 return {mode,targetLimit:Math.max(3,Math.round(base*p.factor*(reduced?.7:1))),maxNew:p.maxNew,maxUncertain:p.maxUncertain,reduced};
}
export function summarizeReaderLoad(counts:Counts,lexical:LexicalCounts,budget:ReturnType<typeof readerBudget>){
 const total=counts.total,percent=(n:number)=>total?Math.round(n*1000/total)/10:0;
 const uncertain=counts.unassessed+counts.unrecorded+counts.conflicting+counts.inferredRecognized+counts.inferredNew;
 const highNew=total>0&&counts.newTokens*100>budget.maxNew*total;
 const highGrade=total>0&&lexical.above*100>2*total;
 const missing=total===0||uncertain*100>budget.maxUncertain*total||(lexical.mixed+lexical.unlisted)*100>35*total;
 return {status:(highNew||highGrade?"high-load":missing?"limited-evidence":"within-budget") as ReaderLoadStatus,total,knownPercent:percent(counts.recognized),newPercent:percent(counts.newTokens),inferredKnownPercent:percent(counts.inferredRecognized),inferredNewPercent:percent(counts.inferredNew),unrecordedPercent:percent(counts.unrecorded),unassessedPercent:percent(counts.unassessed),conflictingPercent:percent(counts.conflicting),uncertainPercent:percent(uncertain),lexical:{atOrBelowPercent:percent(lexical.atOrBelow),abovePercent:percent(lexical.above),mixedPercent:percent(lexical.mixed),unlistedPercent:percent(lexical.unlisted)},flags:{highNew,highGrade,missing},budget};
}
export function scanReaderLevels(tokens:{text:string}[],grades:Map<string,Set<string>>,level:string){
 const order=["A1","A2","B1","B2","C1","C2"],ceiling=order.indexOf(level);
 const result={atOrBelow:0,above:0,mixed:0,unlisted:0};
 for(const token of tokens){
  const levels=[...(grades.get(token.text)||[])].map(l=>order.indexOf(l)).filter(i=>i>=0);
  if(!levels.length)result.unlisted++;
  else if(levels.every(i=>i<=ceiling))result.atOrBelow++;
  else if(levels.every(i=>i>ceiling))result.above++;
  else result.mixed++;
 }
 return result;
}
