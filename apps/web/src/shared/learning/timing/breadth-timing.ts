export const TIMING_PREFIX='lingolife.breadth.timing.v1:';
export const IDLE_MS=60_000;
export type Clock={last:number;interaction:number;eligible:boolean;elapsed:number};
export function newClock(now:number):Clock{return {last:now,interaction:now,eligible:false,elapsed:0}}
export function tickClock(clock:Clock,now:number,eligible:boolean,interaction=false):Clock{
 const gap=now-clock.last;
 // Long scheduler gaps are unobserved (sleep, throttling, suspension).
 const elapsed=clock.elapsed+(clock.eligible&&gap>0&&gap<=2500?Math.max(0,Math.min(now,clock.interaction+IDLE_MS)-clock.last):0);
 return {last:now,interaction:interaction||eligible&&!clock.eligible?now:clock.interaction,eligible,elapsed};
}
export function takeClock(clock:Clock){return {milliseconds:Math.floor(clock.elapsed),clock:{...clock,elapsed:0}}}
export type TimingSample={id:string;wordId:string;createdAt:string;milliseconds:number;promoted:boolean};
export function timingSample(value:unknown):TimingSample|null{
 if(!value||typeof value!=='object')return null;
 const v=value as Partial<TimingSample>;
 return typeof v.id==='string'&&/^[a-f0-9-]{36}$/i.test(v.id)&&typeof v.wordId==='string'&&v.wordId.length>0&&typeof v.createdAt==='string'&&Number.isFinite(Date.parse(v.createdAt))&&Number.isSafeInteger(v.milliseconds)&&v.milliseconds!>=1000&&v.milliseconds!<=3600000&&typeof v.promoted==='boolean'?v as TimingSample:null;
}
export function summarizeTiming(input:readonly TimingSample[],now:number,days:number){
 const today=new Date(now+8*3600000).toISOString().slice(0,10);
 const start=Date.parse(today+'T00:00:00Z')-8*3600000-(days-1)*86400000;
 const rows=[...new Map(input.map(s=>[s.id,s])).values()].filter(s=>Date.parse(s.createdAt)>=start&&Date.parse(s.createdAt)<=now);
 const ms=rows.reduce((n,s)=>n+s.milliseconds,0),promoted=rows.filter(s=>s.promoted).length;
 return {samples:rows.length,minutes:Math.round(ms/6000)/10,promoted,uniquePromoted:new Set(rows.filter(s=>s.promoted).map(s=>s.wordId)).size,perHour:ms>=60000&&rows.length>=5?Math.round(promoted*3600000/ms*10)/10:null};
}
export function readTiming(storage:Storage,now=Date.now(),prune=false){
 const rows:TimingSample[]=[],expired:string[]=[];
 for(let i=0;i<storage.length;i++){
  const key=storage.key(i);if(!key?.startsWith(TIMING_PREFIX))continue;
  let sample:TimingSample|null=null;
  try{sample=timingSample(JSON.parse(storage.getItem(key)??'null'))}catch{}
  if(sample&&key===TIMING_PREFIX+sample.id&&Date.parse(sample.createdAt)>=now-31*86400000)rows.push(sample);else expired.push(key);
 }
 if(prune)for(const key of expired)storage.removeItem(key);
 return rows;
}
