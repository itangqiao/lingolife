import type {StageAssessment} from './reading-stage';
const round=(n:number)=>Math.round(n*10)/10;
type Status='collect'|'comprehension'|'tradeoff'|'improved'|'slower'|'steady';
function summarize(rows:readonly StageAssessment[]){
 const speeds=rows.flatMap(r=>typeof r.wpm==='number'&&Number.isFinite(r.wpm)&&r.wpm>0?[r.wpm]:[]).sort((a,b)=>a-b);
 const middle=Math.floor(speeds.length/2);
 const median=speeds.length?(speeds.length%2?speeds[middle]:(speeds[middle-1]+speeds[middle])/2):null;
 const correct=rows.reduce((n,r)=>n+r.correct,0),total=rows.reduce((n,r)=>n+r.total,0);
 const coverage=rows.filter(r=>Number.isFinite(r.exactCoverage)&&r.exactCoverage>=0&&r.exactCoverage<=100);
 return {samples:rows.length,timed:speeds.length,medianWpm:median,correct,total,accuracy:round(100*correct/total),coverage:coverage.length===rows.length?round(coverage.reduce((n,r)=>n+r.exactCoverage,0)/rows.length):null};
}
export function readingAutomaticity(assessments:readonly StageAssessment[],level:string){
 const seen=new Set<string>();
 const rows=[...assessments].filter(a=>a.level===level&&a.strategy==='full'&&Number.isFinite(Date.parse(a.startedAt))&&Number.isSafeInteger(a.correct)&&Number.isSafeInteger(a.total)&&a.total>0&&a.correct>=0&&a.correct<=a.total).sort((a,b)=>Date.parse(b.startedAt)-Date.parse(a.startedAt)||a.id.localeCompare(b.id)).filter(a=>{if(seen.has(a.id))return false;seen.add(a.id);return true});
 const size=Math.min(5,Math.floor(rows.length/2));
 const before=size>=3?summarize(rows.slice(size,size*2)):null,after=size>=3?summarize(rows.slice(0,size)):null;
 const paired=before&&after&&before.timed===size&&after.timed===size&&before.medianWpm!==null&&after.medianWpm!==null;
 const speed=paired?(after.medianWpm!-before.medianWpm!)/before.medianWpm!*100:null;
 const accuracy=before&&after?100*(after.correct/after.total-before.correct/before.total):null;
 const coverage=before?.coverage!=null&&after?.coverage!=null?round(after.coverage-before.coverage):null;
 let status:Status='collect';
 if(before&&after&&speed!==null&&accuracy!==null&&before.total>=10&&after.total>=10){
  if(before.correct/before.total<0.8||after.correct/after.total<0.8)status='comprehension';
  else if(accuracy < -5-1e-9)status='tradeoff';
  else if(speed>=10-1e-9)status='improved';
  else if(speed<=-10+1e-9)status='slower';
  else status='steady';
 }
 return {available:rows.length,before,after,speedChange:speed===null?null:round(speed),accuracyChange:accuracy===null?null:round(accuracy),coverageChange:coverage,status};
}
