export const STRATEGY_OBSERVATION_KEY='lingolife.strategy.observation.v1';
export type ObservationMarker={date:string;label:string};
export type ObservationDay={date:string;processed:number;promoted:number;reviewed:number;correct:number};
const DAY=86400000;
function dateMillis(date:string){const at=Date.parse(date+'T00:00:00Z');return Number.isFinite(at)&&new Date(at).toISOString().slice(0,10)===date?at:NaN}
export function decodeObservation(raw:string|null):ObservationMarker|null{
 try{const v=JSON.parse(raw??'null');if(v?.version!==1||typeof v.date!=='string'||!Number.isFinite(dateMillis(v.date))||typeof v.label!=='string'||!v.label.trim()||v.label.length>80)return null;return {date:v.date,label:v.label.trim()}}catch{return null}
}
function summarize(rows:readonly ObservationDay[]){
 const a=rows.reduce((s,r)=>({activeDays:s.activeDays+Number(r.processed>0||r.reviewed>0),processed:s.processed+r.processed,promoted:s.promoted+r.promoted,reviewed:s.reviewed+r.reviewed,correct:s.correct+r.correct}),{activeDays:0,processed:0,promoted:0,reviewed:0,correct:0});
 return {...a,recallRate:a.reviewed?Math.round(a.correct*1000/a.reviewed)/10:null};
}
export function compareObservation(rows:readonly ObservationDay[],marker:ObservationMarker){
 const anchor=dateMillis(marker.date),byDate=new Map(rows.map(r=>[r.date,r]));
 const date=(offset:number)=>new Date(anchor+offset*DAY).toISOString().slice(0,10);
 if(!Number.isFinite(anchor))return {state:'unavailable' as const};
 const before=Array.from({length:7},(_,i)=>byDate.get(date(i-7))),after=Array.from({length:7},(_,i)=>byDate.get(date(i+1)));
 const ranges={beforeStart:date(-7),beforeEnd:date(-1),afterStart:date(1),afterEnd:date(7)};
 if(before.some(r=>!r))return {state:'unavailable' as const,...ranges};
 const baseline=summarize(before as ObservationDay[]);
 if(after.some(r=>!r))return {state:'waiting' as const,...ranges,baseline,observedDays:after.filter(Boolean).length};
 const followup=summarize(after as ObservationDay[]);
 const recallComparable=baseline.reviewed>=20&&followup.reviewed>=20;
 const activityComparable=baseline.activeDays>=3&&followup.activeDays>=3;
 return {state:'complete' as const,...ranges,baseline,followup,recallComparable,activityComparable};
}
