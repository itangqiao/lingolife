export type DailyActivity={date:string;words:number;promoted:number;later:number;known:number;actions:number};
export type DailySnapshot={date:string;capturedAt:string;method:string;headwordEstimate:number;knownForms:number};
export type DailyReading={date:string;level:string;attempts:number;wpm:number|null;accuracy:number;lookupPer100:number};
export type DailyTiming={id:string;createdAt:string;milliseconds:number;promoted:boolean};
export type DailyBudget={date:string;budget:number;processed:number;left:number;due:number;missing:number};
export function dailyReview(date:string,activity:readonly DailyActivity[],snapshots:readonly DailySnapshot[],reading:readonly DailyReading[]|null,timing:readonly DailyTiming[]|null,budget:DailyBudget,now:number){
 const start=Date.parse(date+'T00:00:00Z')-8*3600000,dayEnd=start+86400000,timingEnd=Math.min(now,dayEnd-1);
 const day=activity.find(a=>a.date===date)??null;
 const ordered=[...snapshots].filter(s=>s.date<=date&&Number.isFinite(Date.parse(s.capturedAt))&&Date.parse(s.capturedAt)<dayEnd).sort((a,b)=>b.date.localeCompare(a.date)||Date.parse(b.capturedAt)-Date.parse(a.capturedAt));
 const current=ordered.find(s=>s.date===date)??null,previous=current?ordered.find(s=>s.date<date&&s.method===current.method)??null:null;
 const change=current&&previous?{from:previous.date,to:current.date,headwords:current.headwordEstimate-previous.headwordEstimate,forms:current.knownForms-previous.knownForms}:null;
 const read=reading===null?null:reading.filter(r=>r.date===date&&r.attempts>0).sort((a,b)=>a.level.localeCompare(b.level));
 const samples=timing===null?null:[...new Map(timing.filter(t=>{const at=Date.parse(t.createdAt);return at>=start&&at<=timingEnd&&Number.isFinite(t.milliseconds)&&t.milliseconds>=1000&&t.milliseconds<=3600000}).map(t=>[t.id,t])).values()];
 const local=samples===null?null:{samples:samples.length,minutes:Math.round(samples.reduce((n,s)=>n+s.milliseconds,0)/6000)/10,promoted:samples.filter(s=>s.promoted).length};
 const currentBudget=budget.date===date?budget:null;
 return {date,activity:day,snapshot:current,change,reading:read,readingAttempts:read===null?null:read.reduce((n,r)=>n+r.attempts,0),timing:local,budget:currentBudget};
}
