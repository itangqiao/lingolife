import type { CompositionSupport } from './collocation-composition';
type Sample={unitId:string;response:string;hits:number;total:number;answeredAt:Date};
type Availability=Record<CompositionSupport,number>;
const order:CompositionSupport[]=['full','meaning','independent'];
const norm=(s:string)=>s.normalize('NFKC').trim().replace(/\s+/gu,' ').toLocaleLowerCase('en-US');
export function recommendCompositionSupport(current:CompositionSupport,samples:readonly Sample[],available:Availability,now:Date){
 const cutoff=now.getTime()-30*86400000,topics=new Set<string>(),texts=new Set<string>();
 const recent=[...samples].filter(s=>s.answeredAt.getTime()>=cutoff&&s.answeredAt<=now&&s.total>=2&&s.total<=3&&s.hits>=0&&s.hits<=s.total&&s.response.trim()).sort((a,b)=>b.answeredAt.getTime()-a.answeredAt.getTime()).filter(s=>{
  const text=norm(s.response);if(topics.has(s.unitId)||texts.has(text))return false;topics.add(s.unitId);texts.add(text);return true;
 }).slice(0,3);
 const high=recent.filter(s=>s.hits===s.total).length,low=recent.filter(s=>s.hits/s.total<=1/3).length;
 const next=order[order.indexOf(current)+1],prev=order[order.indexOf(current)-1];
 let recommended:CompositionSupport=current,reason='collect-evidence';
 if(!available[current]){
  recommended=[...order].filter(s=>available[s]>0).sort((a,b)=>Math.abs(order.indexOf(a)-order.indexOf(current))-Math.abs(order.indexOf(b)-order.indexOf(current)))[0]??current;
  reason=available[recommended]?'availability':'unavailable';
 }else if(recent.length>=3&&high===recent.length&&next&&available[next]){
  recommended=next;reason='try-less-support';
 }else if(recent.length>=2&&low>=2&&prev&&available[prev]){
  recommended=prev;reason='try-more-support';
 }else if(recent.length>=3&&high===recent.length&&next&&!available[next]){
  reason='next-unavailable';
 }else if(recent.length>=3){
  reason='continue';
 }
 return {current,recommended,reason,available,sampleCount:recent.length,fullHitCount:high,lowHitCount:low,hitCount:recent.reduce((n,s)=>n+s.hits,0),targetCount:recent.reduce((n,s)=>n+s.total,0),windowDays:30,asOf:now};
}
