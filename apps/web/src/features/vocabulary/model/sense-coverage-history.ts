export type SenseObservation={date:string;recorded:number;senseTotal?:number|null;senseKnown?:number|null;wordsWithSenses?:number|null};
type Point={date:string;recorded:number;senseTotal:number;senseKnown:number;wordsWithSenses:number;coverage:number|null};
const valid=(n:unknown):n is number=>typeof n==='number'&&Number.isSafeInteger(n)&&n>=0;
const day=(date:string)=>Date.parse(date+'T00:00:00Z');
const round=(n:number)=>Math.round(n*10)/10;
export function senseCoverageHistory(history:readonly SenseObservation[]){
 const points:Point[]=history.flatMap(row=>{
  const {date,recorded,senseTotal,senseKnown,wordsWithSenses}=row;
  if(!/^\d{4}-\d{2}-\d{2}$/.test(date)||!Number.isFinite(day(date))||!valid(recorded)||!valid(senseTotal)||!valid(senseKnown)||!valid(wordsWithSenses)||senseKnown>senseTotal||wordsWithSenses>recorded||wordsWithSenses>senseTotal)return [];
  return [{date,recorded,senseTotal,senseKnown,wordsWithSenses,coverage:recorded?round(100*wordsWithSenses/recorded):null}];
 }).sort((a,b)=>a.date.localeCompare(b.date));
 const latest=points.at(-1)??null;
 const periods=[7,30,90].map(days=>{
  const window=latest?points.filter(p=>day(p.date)>=day(latest.date)-(days-1)*86400000):[];
  const first=window[0]??null;
  const comparable=first&&latest&&first.date!==latest.date;
  return {days,observations:window.length,from:first?.date??null,through:latest?.date??null,delta:comparable?{total:latest.senseTotal-first.senseTotal,known:latest.senseKnown-first.senseKnown,covered:latest.wordsWithSenses-first.wordsWithSenses,coverage:first.coverage===null||latest.coverage===null?null:round(latest.coverage-first.coverage)}:null};
 });
 return {points,latest,periods,unavailable:history.length-points.length};
}
