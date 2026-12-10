export type RetentionDecision={wordId:string;action:string;before:string;after:string;createdAt:Date};
export type RetentionLookup={wordId:string;count:number;latestAt:Date|null};
export type RetentionSignals={deferDays:number;promotions:number;returnedNew:boolean;repeatDefer:boolean;repeatLookup:boolean;lookupAfterPromotion:boolean;flagged:boolean};
export function retentionEvidence(decisions:readonly RetentionDecision[],lookups:readonly RetentionLookup[],now:Date){
 const cutoff=now.getTime()-30*86400000;
 const history=new Map<string,{days:Set<string>;promotions:number;latest:Date|null}>();
 for(const d of decisions){
  if(d.createdAt.getTime()<cutoff||d.createdAt>now)continue;
  const h=history.get(d.wordId)??{days:new Set<string>(),promotions:0,latest:null};
  if(d.action==='later')h.days.add(new Date(d.createdAt.getTime()+8*3600000).toISOString().slice(0,10));
  if(d.action==='known'&&d.before==='NEW'&&d.after==='PASSIVE'){h.promotions++;if(!h.latest||d.createdAt>h.latest)h.latest=d.createdAt}
  history.set(d.wordId,h);
 }
 const lookupMap=new Map(lookups.map(l=>[l.wordId,l]));
 return (word:{id:string;mastery:string}):RetentionSignals=>{
  const h=history.get(word.id),l=lookupMap.get(word.id),deferDays=h?.days.size??0,promotions=h?.promotions??0;
  const returnedNew=word.mastery==='NEW'&&promotions>0,repeatDefer=deferDays>=2,repeatLookup=(l?.count??0)>=3;
  const lookupAfterPromotion=!!(h?.latest&&l?.latestAt&&l.latestAt>h.latest&&l.latestAt<=now);
  return {deferDays,promotions,returnedNew,repeatDefer,repeatLookup,lookupAfterPromotion,flagged:returnedNew||repeatDefer||repeatLookup||lookupAfterPromotion};
 };
}
