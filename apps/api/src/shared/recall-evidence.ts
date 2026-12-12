export type RecallAttempt={id:string;wordId:string;kind:string;correct:boolean;createdAt:Date};
export type RecallEvidence={days:number;missedDays:number;latestCorrect:boolean|null;latestAt:string|null;delayedSuccesses:number;latestGapDays:number|null;repeatMiss:boolean;flagged:boolean};
const day=(at:Date)=>new Date(at.getTime()+8*3600000).toISOString().slice(0,10);
export function recallEvidence(attempts:readonly RecallAttempt[],now:Date){
 const cutoff=now.getTime()-90*86400000;
 const byWord=new Map<string,Map<string,RecallAttempt>>();
 for(const a of attempts){
  const time=a.createdAt.getTime();
  if(a.kind!=='review'||!Number.isFinite(time)||time<cutoff||time>now.getTime())continue;
  const days=byWord.get(a.wordId)??new Map<string,RecallAttempt>();
  const key=day(a.createdAt),previous=days.get(key);
  // Keep the first recall of each day: immediate retries do not erase the initial result.
  if(!previous||time<previous.createdAt.getTime()||time===previous.createdAt.getTime()&&a.id.localeCompare(previous.id)<0)days.set(key,a);
  byWord.set(a.wordId,days);
 }
 const results=new Map<string,RecallEvidence>();
 for(const [id,days] of byWord){
  const rows=[...days.values()].sort((a,b)=>a.createdAt.getTime()-b.createdAt.getTime()||a.id.localeCompare(b.id));
  const latest=rows[rows.length-1],missedDays=rows.filter(r=>!r.correct).length;
  let delayedSuccesses=0,latestGapDays:number|null=null;
  for(let i=1;i<rows.length;i++){
   const gap=(rows[i].createdAt.getTime()-rows[i-1].createdAt.getTime())/86400000;
   if(rows[i].correct&&gap>=7)delayedSuccesses++;
   if(i===rows.length-1)latestGapDays=Math.floor(gap*10)/10;
  }
  const repeatMiss=missedDays>=2;
  results.set(id,{days:rows.length,missedDays,latestCorrect:latest.correct,latestAt:latest.createdAt.toISOString(),delayedSuccesses,latestGapDays,repeatMiss,flagged:repeatMiss||!latest.correct});
 }
 return (id:string):RecallEvidence=>results.get(id)??{days:0,missedDays:0,latestCorrect:null,latestAt:null,delayedSuccesses:0,latestGapDays:null,repeatMiss:false,flagged:false};
}
