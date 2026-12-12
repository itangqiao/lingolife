export const LEVELS=['A1','A2','B1','B2','C1','C2'] as const;
export type ReadingMode='comfortable'|'growth'|'challenge';
export const READING_TARGETS={comfortable:{min:98,max:100,target:99},growth:{min:95,max:98,target:96.5},challenge:{min:90,max:95,target:92.5}} as const;
export type MatchItem={id:string;level:string;coverage:{tokens:number;exactPercent:number;withFormsPercent:number;recordedNew:number;unassessed:number};previous:{correct:number|null;total:number|null}|null};
export function readingFit(item:MatchItem,mode:ReadingMode){
 const c=item.coverage,t=READING_TARGETS[mode];
 if(!Number.isFinite(c.tokens)||c.tokens<=0||!Number.isFinite(c.withFormsPercent)||c.withFormsPercent<0||c.withFormsPercent>100)return {state:'unavailable' as const,distance:Infinity,unknown:null,unassessedRate:null};
 const distance=c.withFormsPercent<t.min?t.min-c.withFormsPercent:c.withFormsPercent>t.max?c.withFormsPercent-t.max:0;
 return {state:(distance===0?'match':c.withFormsPercent<t.min?'harder':'easier') as 'match'|'harder'|'easier',distance,unknown:c.recordedNew+c.unassessed,unassessedRate:Math.round(c.unassessed/c.tokens*1000)/10};
}
export function recommendReading<T extends MatchItem>(items:readonly T[],anchor:string,mode:ReadingMode,adjacent:boolean){
 const center=LEVELS.findIndex(l=>l===anchor),target=READING_TARGETS[mode].target;
 const rows=items.filter(item=>{
  const at=LEVELS.findIndex(l=>l===item.level);
  return at>=0&&(center<0||Math.abs(at-center)<=(adjacent?1:0));
 }).map(item=>({item,...readingFit(item,mode)}));
 const needsPractice=(p:MatchItem['previous'])=>!p||p.total===null||p.correct===null||p.total<=0?1:p.correct/p.total<.8?2:0;
 return rows.sort((a,b)=>{
  const bucket=(r:typeof a)=>r.state==='match'?0:r.state==='easier'?1:r.state==='harder'?2:3;
  return bucket(a)-bucket(b)||a.distance-b.distance||needsPractice(b.item.previous)-needsPractice(a.item.previous)||Math.abs(a.item.coverage.withFormsPercent-target)-Math.abs(b.item.coverage.withFormsPercent-target)||a.item.id.localeCompare(b.item.id);
 });
}

export type ReadingTargetHit={term:string;count:number};
export function recommendTargetReading<T extends MatchItem & {targetHits?:ReadingTargetHit[];unopened?:boolean|null}>(items:readonly T[],anchor:string,mode:ReadingMode,adjacent:boolean,unopenedOnly=false){
 const hits=(item:T)=>item.targetHits??[];
 const rows=recommendReading(items.filter(item=>hits(item).length>0&&(!unopenedOnly||item.unopened===true)),anchor,mode,adjacent);
 const bucket=(state:typeof rows[number]['state'])=>state==='match'?0:state==='easier'?1:state==='harder'?2:3;
 const occurrences=(item:T)=>hits(item).reduce((n,h)=>n+h.count,0);
 return rows.sort((a,b)=>bucket(a.state)-bucket(b.state)||a.distance-b.distance||hits(b.item).length-hits(a.item).length||occurrences(b.item)-occurrences(a.item));
}
