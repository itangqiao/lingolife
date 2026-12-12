export type PaceRow={days:number;activeDays:number;actions:number;uniqueWords:number;uniquePromoted:number;promotionEvents:number;dailyWords:number;perCalendarDay:number;perActiveDay:number|null};
export type ReadingSample={id:string;level:string;strategy:string;date:string;seconds?:number|null;correct:number;total:number;lookups?:number};
export type ReadingSeries={key:string;title:string;level:string;tokens:number;points:{id:string;exact:number;withForms:number}[]};
const round=(n:number)=>Math.round(n*10)/10;
const ratio=(n:number,d:number)=>d>0?round(n/d*100):null;
export function paceEfficiency(row:PaceRow){
 return {...row,uniqueYield:ratio(row.uniquePromoted,row.uniqueWords),promotionYield:ratio(row.promotionEvents,row.actions),activeRate:ratio(row.activeDays,row.days)};
}
export function readingEfficiency(samples:readonly ReadingSample[],series:readonly ReadingSeries[],level:string,strategy:string){
 const tokensById=new Map(series.flatMap(s=>s.points.map(p=>[p.id,s.tokens] as const)));
 const rows=[...new Map(samples.map(s=>[s.id,s])).values()].filter(s=>(level==='all'||s.level===level)&&(strategy==='all'||s.strategy===strategy));
 let seconds=0,tokens=0,correct=0,total=0,lookups=0,timed=0,lookupTokens=0,lookupSamples=0;
 for(const row of rows){
  const count=tokensById.get(row.id)??0;
  if(Number.isInteger(row.total)&&row.total>0&&Number.isInteger(row.correct)&&row.correct>=0&&row.correct<=row.total){correct+=row.correct;total+=row.total}
  if(Number.isFinite(row.seconds)&&row.seconds!>0&&count>0){seconds+=row.seconds!;tokens+=count;timed++}
  if(Number.isInteger(row.lookups)&&row.lookups!>=0&&count>0){lookups+=row.lookups!;lookupTokens+=count;lookupSamples++}
 }
 return {attempts:rows.length,timed,minutes:timed?round(seconds/60):null,tokens,wpm:seconds?round(tokens*60/seconds):null,correct,total,accuracy:ratio(correct,total),lookupPer100:lookupTokens?round(lookups*100/lookupTokens):null,lookupSamples};
}
export function repeatedCoverage(series:readonly ReadingSeries[]){
 return series.filter(s=>s.tokens>0&&s.points.length>=2).map(s=>{
  const first=s.points[0],last=s.points[s.points.length-1];
  return {key:s.key,title:s.title,level:s.level,attempts:s.points.length,before:first.exact,after:last.exact,delta:round(last.exact-first.exact),withFormsDelta:round(last.withForms-first.withForms)};
 });
}
