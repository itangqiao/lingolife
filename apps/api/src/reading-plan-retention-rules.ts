export const retentionDays=[7,14,30] as const;
const dayMs=86400000;
export const retentionWindowDays=7;
const windowDays=retentionWindowDays;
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
function firstWindowHits(cohort:readonly RetentionMember[],hits:readonly RetentionHit[],now:Date){
 const windows=retentionWindows(cohort,now),byKey=new Map(windows.map(w=>[w.wordId+':'+w.days,w])),first=new Map<string,RetentionHit>();
 for(const hit of hits){
  const key=hit.wordId+':'+hit.days,w=byKey.get(key),at=hit.at.getTime();
  if(!w||!Number.isFinite(at)||hit.at<w.start||hit.at>=w.end||hit.at>now||typeof hit.correct!=='boolean')continue;
  const old=first.get(key);if(!old||hit.at<old.at)first.set(key,hit);
 }
 return {windows,first};
}
export function summarizeRetention(cohort:readonly RetentionMember[],hits:readonly RetentionHit[],now:Date){
 const {windows,first}=firstWindowHits(cohort,hits,now);
 const rows=retentionDays.map(days=>{
  const due=windows.filter(w=>w.days===days);
  let correct=0,missed=0,awaiting=0,unobserved=0;
  for(const w of due){const hit=first.get(w.wordId+':'+days);if(hit){if(hit.correct)correct++;else missed++}else if(now>=w.end)unobserved++;else awaiting++}
  const tested=correct+missed;
  return {days,windowDays,eligible:due.length,notDue:cohort.length-due.length,tested,correct,missed,awaiting,unobserved,rate:tested?Math.round(correct*1000/tested)/10:null};
 });
 return {asOf:now.toISOString(),cohort:cohort.length,rows};
}

export type RetentionFailure={wordId:string;days:number[];lastMiss:Date};
export type Retest={wordId:string;at:Date;correct:boolean};
export const retestGapMs=86400000;
export function retentionFailures(cohort:readonly RetentionMember[],hits:readonly RetentionHit[],now:Date){
 const {first}=firstWindowHits(cohort,hits,now),byWord=new Map<string,RetentionFailure>();
 for(const h of first.values()){
  if(h.correct)continue;
  const f=byWord.get(h.wordId)??{wordId:h.wordId,days:[],lastMiss:h.at};
  f.days.push(h.days);if(h.at>f.lastMiss)f.lastMiss=h.at;byWord.set(h.wordId,f);
 }
 return [...byWord.values()].map(f=>({...f,days:f.days.sort((a,b)=>a-b)}));
}
export function reinforcementSummary(cohort:readonly RetentionMember[],failures:readonly RetentionFailure[],retests:readonly Retest[],words:readonly {id:string;text:string;meaning:string}[],now:Date,lastReviews:readonly {wordId:string;at:Date}[]=[]){
 const recent=new Map<string,Date>();
 for(const review of lastReviews){if(!Number.isFinite(review.at.getTime())||review.at>now)continue;const old=recent.get(review.wordId);if(!old||review.at>old)recent.set(review.wordId,review.at)}
 const beijingDay=(at:Date)=>new Date(at.getTime()+8*3600000).toISOString().slice(0,10);
 const today=beijingDay(now);
 const members=new Map(cohort.map(w=>[w.id,w])),live=new Map(words.map(w=>[w.id,w])),failed=new Map(failures.map(f=>[f.wordId,f])),latest=new Map<string,Retest>();
 for(const r of retests){
  const f=failed.get(r.wordId);
  if(!f||!Number.isFinite(r.at.getTime())||r.at.getTime()<f.lastMiss.getTime()+retestGapMs||r.at>now||typeof r.correct!=='boolean')continue;
  const prev=latest.get(r.wordId);if(!prev||r.at>prev.at)latest.set(r.wordId,r);
 }
 const rows=failures.flatMap(f=>{
  const w=members.get(f.wordId);if(!w)return [];
  const current=live.get(f.wordId),r=latest.get(f.wordId);
  const status=r?(r.correct?'retested-success' as const:'retested-miss' as const):'awaiting-retest' as const;
  const availability=!current?'missing' as const:current.meaning.trim()?'ready' as const:'needs-meaning' as const;
  const observed=recent.get(w.id),lastReview=observed&&observed>f.lastMiss?observed:null;
  const nextEligible=new Date(Math.max(f.lastMiss.getTime(),lastReview?.getTime()??0)+retestGapMs);
  const timing=f.lastMiss.getTime()+retestGapMs>now.getTime()?'wait-interval' as const:nextEligible>now?(lastReview&&beijingDay(lastReview)===today?'reviewed-today' as const:'review-cooldown' as const):'eligible' as const;
  return [{id:w.id,text:current?.text??w.text,days:f.days,lastMiss:f.lastMiss.toISOString(),retestAt:r?.at.toISOString()??null,lastReviewAt:lastReview?.toISOString()??null,nextEligibleAt:nextEligible.toISOString(),status,availability,timing}];
 }).sort((a,b)=>Number(a.status==='retested-success')-Number(b.status==='retested-success')||Number(b.availability==='ready')-Number(a.availability==='ready')||Number(b.timing==='eligible')-Number(a.timing==='eligible')||Number(!!a.lastReviewAt)-Number(!!b.lastReviewAt)||(a.lastReviewAt??'').localeCompare(b.lastReviewAt??'')||b.days.length-a.days.length||a.lastMiss.localeCompare(b.lastMiss)||a.id.localeCompare(b.id));
 const pending=rows.filter(r=>r.status!=='retested-success'),ready=pending.filter(r=>r.availability==='ready');
 const eligible=ready.filter(r=>r.timing==='eligible');
 const nextBatchAt=ready.filter(r=>r.timing!=='eligible').map(r=>r.nextEligibleAt).sort()[0]??null;
 return {pendingIds:pending.map(r=>r.id),eligibleIds:eligible.map(r=>r.id),nextBatchAt,failed:rows.length,confirmed:rows.length-pending.length,pending:pending.length,ready:ready.length,eligible:eligible.length,waitingInterval:ready.filter(r=>r.timing==='wait-interval').length,reviewedToday:ready.filter(r=>r.timing==='reviewed-today').length,reviewCooldown:ready.filter(r=>r.timing==='review-cooldown').length,needsMeaning:pending.filter(r=>r.availability==='needs-meaning').length,missing:pending.filter(r=>r.availability==='missing').length,batch:eligible.slice(0,10).map(r=>r.id),items:rows.slice(0,20)};
}

export function mergeRetentionFailures(groups:readonly (readonly RetentionFailure[])[]){
 const merged=new Map<string,RetentionFailure>();
 for(const group of groups)for(const f of group){
  const old=merged.get(f.wordId);
  merged.set(f.wordId,{wordId:f.wordId,days:[...new Set([...(old?.days??[]),...f.days])].sort((a,b)=>a-b),lastMiss:old&&old.lastMiss>f.lastMiss?old.lastMiss:f.lastMiss});
 }
 return [...merged.values()].sort((a,b)=>a.wordId.localeCompare(b.wordId));
}

export function jointReviewCandidates(risk:readonly string[],ordinary:readonly string[]){
 const reinforcement=[...new Set(risk)].slice(0,10),riskSet=new Set(risk);
 const regular=[...new Set(ordinary)].filter(id=>!riskSet.has(id)).slice(0,10);
 return {reinforcement,regular};
}

export const suggestedDailyReviewGoal=20;
export function dailyJointReviewBudget(processed:number,goal=suggestedDailyReviewGoal){
 const count=Math.max(0,Math.floor(processed));
 return {goal,processed:count,left:Math.max(0,goal-count)};
}
