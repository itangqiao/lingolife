import {dailyVocabularyBatch,type DailyVocabularyBatch} from '../../learning/model/learning-task.ts';
export type WeeklyActivity={date:string;words:number;promoted:number;later:number;known:number;actions:number};
export type WeeklyReading={date:string;level:string;attempts:number};
export type WeeklyTiming={id:string;createdAt:string;milliseconds:number};
export type WeeklyPlan={date:string;budget:number;left:number;reviewTarget:number;newTarget:number;due:number;fresh:number;missing:number;adaptive:boolean;priorDays:number};
const DAY=86400000;
const shift=(date:string,days:number)=>new Date(Date.parse(date+'T00:00:00Z')+days*DAY).toISOString().slice(0,10);
const round=(n:number)=>Math.round(n*10)/10;
export function weeklyReview(plan:WeeklyPlan,activity:readonly WeeklyActivity[],reading:readonly WeeklyReading[]|null,timing:readonly WeeklyTiming[]|null){
 const days=new Map(activity.map(a=>[a.date,a]));
 const samples=timing===null?null:[...new Map(timing.filter(s=>Number.isFinite(Date.parse(s.createdAt))&&Number.isInteger(s.milliseconds)&&s.milliseconds>=1000&&s.milliseconds<=3600000).map(s=>[s.id,s])).values()];
 function period(offset:number){
  const start=shift(plan.date,-offset-7),end=shift(plan.date,-offset-1);
  const dates=Array.from({length:7},(_,i)=>shift(start,i));
  const rows=dates.flatMap(date=>days.has(date)?[days.get(date)!]:[]);
  const complete=rows.length===7,activeDays=rows.filter(r=>r.words>0).length,words=rows.reduce((n,r)=>n+r.words,0),promoted=rows.reduce((n,r)=>n+r.promoted,0),later=rows.reduce((n,r)=>n+r.later,0),actions=rows.reduce((n,r)=>n+r.actions,0);
  const levelCounts=reading===null?null:new Map<string,number>();
  if(levelCounts)for(const r of reading!)if(r.date>=start&&r.date<=end&&r.attempts>0)levelCounts.set(r.level,(levelCounts.get(r.level)??0)+r.attempts);
  const read=levelCounts===null?null:[...levelCounts].sort(([a],[b])=>a.localeCompare(b)).map(([level,attempts])=>({level,attempts}));
  const local=samples?.filter(s=>{const at=Date.parse(s.createdAt);return at>=Date.parse(start+'T00:00:00Z')-8*3600000&&at<Date.parse(shift(end,1)+'T00:00:00Z')-8*3600000})??null;
  const ms=local?.reduce((n,s)=>n+s.milliseconds,0)??0;
  return {start,end,observedDays:rows.length,activeDays:complete?activeDays:null,wordDays:complete?words:null,promotedDays:complete?promoted:null,laterDays:complete?later:null,actions:complete?actions:null,perActiveDay:complete&&activeDays?round(words/activeDays):null,reading:read,readingAttempts:read===null?null:read.reduce((n,r)=>n+r.attempts,0),timing:local===null?null:{samples:local.length,minutes:round(ms/60000),secondsPerAction:local.length>=10&&ms>=120000?ms/local.length/1000:null}};
 }
 const recent=period(0),previous=period(7);
 const change=recent.wordDays===null||previous.wordDays===null?null:{words:recent.wordDays-previous.wordDays,promoted:recent.promotedDays!-previous.promotedDays!,activeDays:recent.activeDays!-previous.activeDays!};
 const seconds=recent.timing?.secondsPerAction??null;
 const timeBudget=seconds===null||!plan.budget?null:Math.ceil(plan.budget*seconds/60/.8);
 const time=timeBudget===null?null:{minutes:timeBudget,batches:Math.ceil(timeBudget/30)};
 const priorities:(DailyVocabularyBatch|{kind:'cadence'|'fill'|'reading'|'done';count?:number})[]=[];
 const batch=dailyVocabularyBatch(plan);if(batch)priorities.push(batch);
 // A short-start suggestion is useful only when it does not duplicate an available batch.
 if(!batch&&recent.activeDays!==null&&recent.activeDays<3&&plan.left>0)priorities.push({kind:'cadence'});
 if(plan.missing>0)priorities.push({kind:'fill',count:plan.missing});
 if(recent.readingAttempts!==null&&recent.readingAttempts===0)priorities.push({kind:'reading'});
 if(!priorities.length)priorities.push({kind:'done'});
 return {recent,previous,change,time,priorities};
}
