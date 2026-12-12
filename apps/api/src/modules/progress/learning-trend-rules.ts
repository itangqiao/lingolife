export type LearningTrendDay={date:string;processed:number;promoted:number;reviewed:number;correct:number};
const dayMs=86400000;
export function fillLearningTrend(endDate:string,days:number,rows:readonly LearningTrendDay[]):LearningTrendDay[]{
 const end=Date.parse(endDate+'T00:00:00Z');
 const byDay=new Map(rows.map(r=>[r.date,r]));
 return Array.from({length:days},(_,i)=>{
  const date=new Date(end-(days-i)*dayMs).toISOString().slice(0,10);
  return byDay.get(date)??{date,processed:0,promoted:0,reviewed:0,correct:0};
 });
}
export function summarizeLearningTrend(rows:readonly LearningTrendDay[]){
 const counts=rows.reduce((a,r)=>({processed:a.processed+r.processed,promoted:a.promoted+r.promoted,reviewed:a.reviewed+r.reviewed,correct:a.correct+r.correct,activeDays:a.activeDays+Number(r.processed>0||r.reviewed>0)}),{processed:0,promoted:0,reviewed:0,correct:0,activeDays:0});
 return {...counts,days:rows.length,recallRate:counts.reviewed?Math.round(counts.correct*1000/counts.reviewed)/10:null,promotionsPerActiveDay:counts.activeDays?Math.round(counts.promoted*10/counts.activeDays)/10:null};
}

export type TimingCounts={events:number;timed:number;milliseconds:number;successes:number};
export type TimingDay={date:string;breadth:TimingCounts;review:TimingCounts};
export function summarizeTimedActivity(rows:readonly TimingCounts[]){
 const counts=rows.reduce((a,r)=>({events:a.events+r.events,timed:a.timed+r.timed,milliseconds:a.milliseconds+r.milliseconds,successes:a.successes+r.successes}),{events:0,timed:0,milliseconds:0,successes:0});
 const sufficient=counts.timed>=5&&counts.milliseconds>=60000;
 return {...counts,coverage:counts.events?Math.round(counts.timed*1000/counts.events)/10:null,
  activeMinutes:counts.timed?Math.round(counts.milliseconds/6000)/10:null,
  secondsPerEvent:counts.timed?Math.round(counts.milliseconds/counts.timed/100)/10:null,
  eventsPerHour:sufficient?Math.round(counts.timed*36000000/counts.milliseconds)/10:null,
  successesPerHour:sufficient?Math.round(counts.successes*36000000/counts.milliseconds)/10:null};
}

export function summarizeLearningWindow(rows:readonly LearningTrendDay[],timing:readonly (TimingCounts&{date:string;kind:'breadth'|'review'})[]){
 const start=rows[0]?.date??null,end=rows.at(-1)?.date??null;
 const selected=start&&end?timing.filter(r=>r.date>=start&&r.date<=end):[];
 return {start,end,...summarizeLearningTrend(rows),timing:{breadth:summarizeTimedActivity(selected.filter(r=>r.kind==='breadth')),review:summarizeTimedActivity(selected.filter(r=>r.kind==='review'))}};
}
export function summarizeLearningWeeks(rows:readonly LearningTrendDay[],timing:readonly (TimingCounts&{date:string;kind:'breadth'|'review'})[]){
 return {recent:summarizeLearningWindow(rows.slice(-7),timing),previous:summarizeLearningWindow(rows.slice(-14,-7),timing)};
}

export function summarizeStrategyWindow(rows:readonly LearningTrendDay[],timing:readonly (TimingCounts&{date:string;kind:'breadth'|'review'})[]){
 if(rows.length!==15)throw Error('Strategy observation requires exactly 15 complete days');
 return {baseline:summarizeLearningWindow(rows.slice(0,7),timing),followup:summarizeLearningWindow(rows.slice(8),timing)};
}
export function strategyWindowEnd(date:string){
 // Beijing midnight after the seventh complete day following the adjustment.
 const at=Date.parse(date+'T00:00:00Z');
 if(!Number.isFinite(at)||new Date(at).toISOString().slice(0,10)!==date)throw Error('Invalid strategy date');
 return new Date(at+8*dayMs-8*3600000);
}
