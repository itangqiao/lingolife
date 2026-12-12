export const readingHistoryLimit=5000;
type Entry={id:string;senseId:string;senseFingerprint:string;bodyHash:string;result:string;createdAt:Date};
const DAY=86400000,OFFSET=8*3600000;
const dateKey=(t:number)=>new Date(t+OFFSET).toISOString().slice(0,10);
const version=(r:Entry)=>JSON.stringify([r.senseId,r.senseFingerprint]);
export function summarizeReadingSenseHistory(rows:readonly Entry[],now:Date){
 const today=dateKey(now.getTime()),start=Date.parse(today+'T00:00:00Z')-OFFSET;
 const recent=rows.filter(r=>Number.isFinite(r.createdAt.getTime())&&r.createdAt.getTime()>=start-89*DAY&&r.createdAt<=now).sort((a,b)=>b.createdAt.getTime()-a.createdAt.getTime()||b.id.localeCompare(a.id));
 const limited=recent.length>readingHistoryLimit;
 const valid=recent.slice(0,readingHistoryLimit).filter(r=>r.senseId&&r.senseFingerprint&&/^[0-9a-f]{64}$/.test(r.bodyHash)&&['recognized','reinforce'].includes(r.result));
 function summarize(sample:Entry[]){
  const pairs=new Map<string,Entry>();
  for(const r of sample){const key=JSON.stringify([version(r),r.bodyHash]);if(!pairs.has(key))pairs.set(key,r)}
  const bySense=new Map<string,{bodies:number;recognized:number}>();
  let recognized=0;
  for(const r of pairs.values()){
   const key=version(r),v=bySense.get(key)??{bodies:0,recognized:0};v.bodies++;
   if(r.result==='recognized'){recognized++;v.recognized++}bySense.set(key,v);
  }
  return {records:sample.length,versions:bySense.size,pairs:pairs.size,recognized,reinforce:pairs.size-recognized,multiRecognized:[...bySense.values()].filter(v=>v.recognized>=2).length};
 }
 const periods=[7,30,90].map(days=>({days,...summarize(valid.filter(r=>r.createdAt.getTime()>=start-(days-1)*DAY))}));
 const dates=new Map<string,Entry[]>();
 for(const r of valid){const date=dateKey(r.createdAt.getTime()),group=dates.get(date)??[];group.push(r);dates.set(date,group)}
 return {through:today,limited,scanned:Math.min(recent.length,readingHistoryLimit),periods,points:[...dates].sort(([a],[b])=>a.localeCompare(b)).map(([date,group])=>({date,...summarize(group)}))};
}
