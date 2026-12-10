export const REVIEW_TIMING_PREFIX='lingolife.review.timing.v1:';
export type ReviewTimingSample={id:string;wordId:string;createdAt:string;milliseconds:number;correct:boolean};
export const fallbackReviewSeconds=30;
export function reviewTimingSample(value:unknown):ReviewTimingSample|null{
 if(!value||typeof value!=='object')return null;
 const v=value as Partial<ReviewTimingSample>;
 if(typeof v.id!=='string'||!/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(v.id)||typeof v.wordId!=='string'||!v.wordId.trim()||v.wordId.length>200||typeof v.createdAt!=='string'||!Number.isFinite(Date.parse(v.createdAt))||!Number.isSafeInteger(v.milliseconds)||v.milliseconds!<1000||v.milliseconds!>3600000||typeof v.correct!=='boolean')return null;
 if(new Date(v.createdAt).toISOString()!==v.createdAt)return null;
 return v as ReviewTimingSample;
}
export function readReviewTiming(storage:Storage,now=Date.now(),prune=false){
 const rows:ReviewTimingSample[]=[],expired:string[]=[];
 for(let i=0;i<storage.length;i++){
  const key=storage.key(i);if(!key?.startsWith(REVIEW_TIMING_PREFIX))continue;
  let s:ReviewTimingSample|null=null;try{s=reviewTimingSample(JSON.parse(storage.getItem(key)??'null'))}catch{}
  if(s&&key===REVIEW_TIMING_PREFIX+s.id&&Date.parse(s.createdAt)>=now-31*86400000&&Date.parse(s.createdAt)<=now)rows.push(s);
  else if(!s||key!==REVIEW_TIMING_PREFIX+s.id||Date.parse(s.createdAt)<now-31*86400000)expired.push(key);
 }
 if(prune)for(const key of expired)storage.removeItem(key);
 return rows;
}
export function saveReviewTiming(storage:Storage,value:unknown){
 const s=reviewTimingSample(value);if(!s)return false;
 const key=REVIEW_TIMING_PREFIX+s.id;
 if(storage.getItem(key)!==null)return false;
 storage.setItem(key,JSON.stringify(s));return true;
}
export function reviewPace(samples:readonly ReviewTimingSample[],now:number){
 const since=now-7*86400000;
 const distinct=new Map<string,ReviewTimingSample>(),seen=new Set<string>();
 for(const raw of [...samples].sort((a,b)=>b.createdAt.localeCompare(a.createdAt)||a.id.localeCompare(b.id))){
  const s=reviewTimingSample(raw);
  if(!s||seen.has(s.id)||Date.parse(s.createdAt)<since||Date.parse(s.createdAt)>now)continue;
  seen.add(s.id);if(!distinct.has(s.wordId))distinct.set(s.wordId,s);
 }
 const rows=[...distinct.values()],ms=rows.reduce((n,s)=>n+s.milliseconds,0);
 const sorted=rows.map(s=>s.milliseconds).sort((a,b)=>a-b);
 const measured=rows.length>=10&&ms>=120000;
 const seconds=measured?Math.max(10,Math.ceil(sorted[Math.ceil(sorted.length*.75)-1]/1000*1.2)):fallbackReviewSeconds;
 return {seconds,measured,samples:rows.length,minutes:Math.round(ms/6000)/10,accuracy:rows.length?Math.round(rows.filter(s=>s.correct).length/rows.length*1000)/10:null};
}

export type ReviewPace=ReturnType<typeof reviewPace>;
export function selectReviewPace(server:ReviewPace|undefined,local:ReviewPace){
 return server?.measured?{...server,source:'server' as const}:local.measured?{...local,source:'local' as const}:{...(server??local),source:'baseline' as const};
}

// Preserve the original idempotent payload and timing across uncertain network failures.
export function captureReviewSubmission(pending:ReviewTimingSample|null,id:string,wordId:string,correct:boolean,take:()=>number,now=()=>new Date().toISOString()):ReviewTimingSample{
 if(pending?.id===id&&pending.wordId===wordId)return pending;
 return {id,wordId,correct,createdAt:now(),milliseconds:take()};
}
