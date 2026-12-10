export const retentionDays=[7,14,30] as const;
const dayMs=86400000,windowDays=7;
export type RetentionMember={id:string;text:string;promotionAt:string};
export type RetentionWindow={wordId:string;days:number;start:Date;end:Date};
export type RetentionHit={wordId:string;days:number;at:Date;correct:boolean};
export function parseRetentionCohort(raw:unknown,promoted:unknown,archivedAt:Date):RetentionMember[]|null{
 if(!Array.isArray(raw)||raw.length>200||raw.length!==promoted)return null;
 const seen=new Set<string>(),members:RetentionMember[]=[];
 for(const value of raw){
  if(!value||typeof value!=='object'||typeof value.id!=='string'||!value.id||value.id.length>200||seen.has(value.id)||typeof value.text!=='string'||!value.text||value.text.length>200||typeof value.promotionAt!=='string')return null;
  const at=new Date(value.promotionAt);
  if(!Number.isFinite(at.getTime())||at.toISOString()!==value.promotionAt||at>archivedAt)return null;
  seen.add(value.id);members.push({id:value.id,text:value.text,promotionAt:value.promotionAt});
 }
 return members;
}
export function retentionWindows(cohort:readonly RetentionMember[],now:Date):RetentionWindow[]{
 return cohort.flatMap(w=>retentionDays.flatMap(days=>{
  const start=new Date(Date.parse(w.promotionAt)+days*dayMs),end=new Date(start.getTime()+windowDays*dayMs);
  return start<=now?[{wordId:w.id,days,start,end}]:[];
 }));
}
export function summarizeRetention(cohort:readonly RetentionMember[],hits:readonly RetentionHit[],now:Date){
 const windows=retentionWindows(cohort,now),byKey=new Map(windows.map(w=>[w.wordId+':'+w.days,w])),first=new Map<string,RetentionHit>();
 for(const hit of hits){
  const key=hit.wordId+':'+hit.days,w=byKey.get(key),at=hit.at.getTime();
  if(!w||!Number.isFinite(at)||hit.at<w.start||hit.at>=w.end||hit.at>now||typeof hit.correct!=='boolean')continue;
  const old=first.get(key);if(!old||hit.at<old.at)first.set(key,hit);
 }
 const rows=retentionDays.map(days=>{
  const due=windows.filter(w=>w.days===days);
  let correct=0,missed=0,awaiting=0,unobserved=0;
  for(const w of due){const hit=first.get(w.wordId+':'+days);if(hit){if(hit.correct)correct++;else missed++}else if(now>=w.end)unobserved++;else awaiting++}
  const tested=correct+missed;
  return {days,windowDays,eligible:due.length,notDue:cohort.length-due.length,tested,correct,missed,awaiting,unobserved,rate:tested?Math.round(correct*1000/tested)/10:null};
 });
 return {asOf:now.toISOString(),cohort:cohort.length,rows};
}
