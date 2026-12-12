type Card={id:string;version:number;fingerprint:string;senseFingerprint:string};
type Round={id:string;savedAt:Date;items:unknown};
const day=86400000;
const object=(value:unknown):value is Record<string,unknown>=>!!value&&typeof value==='object'&&!Array.isArray(value);
// The incoming queue is already restricted to current, due/new FSRS cards.
export function recognitionOrder<T extends Card>(queue:readonly T[],rounds:readonly Round[],now:Date,limit:number){
 const cards=new Map(queue.map(row=>[row.id,row]));
 const latest=new Map<string,{at:number;known:boolean}>();
 const time=now.getTime();
 for(const round of [...rounds].sort((a,b)=>b.savedAt.getTime()-a.savedAt.getTime()||a.id.localeCompare(b.id))){
  const at=round.savedAt.getTime();
  if(!Number.isFinite(at)||at>time||at<time-7*day||!Array.isArray(round.items))continue;
  for(const item of round.items){
   if(!object(item)||typeof item.id!=='string'||typeof item.known!=='boolean'||latest.has(item.id))continue;
   const card=cards.get(item.id);
   if(!card||card.version!==item.version||card.fingerprint!==item.collocationFingerprint||card.senseFingerprint!==item.senseFingerprint)continue;
   latest.set(item.id,{at,known:item.known});
  }
 }
 const reinforce:T[]=[],other:T[]=[];let cooling=0;
 for(const card of queue){
  const prior=latest.get(card.id);
  if(prior&&time-prior.at<(prior.known?7*day:day)){cooling++;continue}
  if(prior&&!prior.known)reinforce.push(card);else other.push(card);
 }
 reinforce.sort((a,b)=>latest.get(a.id)!.at-latest.get(b.id)!.at);
 return {items:[...reinforce,...other].slice(0,limit),ready:reinforce.length+other.length,reinforce:reinforce.length,cooling};
}
