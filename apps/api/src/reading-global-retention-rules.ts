export type GlobalRetentionMember={id:string;text:string;promotionAt:string};
export type GlobalRetentionFailure={wordId:string;days:number[];lastMiss:Date};
const firstObservationDelay=7*86400000;
export const globalRetentionPlanLimit=10,globalRetentionEpisodeLimit=200;
export function selectRetentionEpisodes(cohorts:readonly (readonly GlobalRetentionMember[])[],now:Date,limit=globalRetentionEpisodeLimit){
 const unique=new Map<string,GlobalRetentionMember>();
 for(const cohort of cohorts)for(const member of cohort){
  const key=JSON.stringify([member.id,member.promotionAt]);
  if(!unique.has(key))unique.set(key,member);
 }
 const eligible=[...unique.entries()].filter(([,member])=>Date.parse(member.promotionAt)+firstObservationDelay<=now.getTime())
  .sort((a,b)=>b[1].promotionAt.localeCompare(a[1].promotionAt)||a[1].id.localeCompare(b[1].id));
 const episodes=eligible.slice(0,Math.min(globalRetentionEpisodeLimit,Math.max(0,Math.floor(limit)))).map(([key,member])=>({key,member}));
 return {episodes,uniqueEpisodes:unique.size,eligibleEpisodes:eligible.length,omittedEligibleEpisodes:eligible.length-episodes.length};
}
export function mergeRetentionFailures(failures:readonly GlobalRetentionFailure[]):GlobalRetentionFailure[]{
 const byWord=new Map<string,{days:Set<number>;lastMiss:Date}>();
 for(const failure of failures){
  const row=byWord.get(failure.wordId)??{days:new Set<number>(),lastMiss:failure.lastMiss};
  for(const day of failure.days)row.days.add(day);
  if(failure.lastMiss>row.lastMiss)row.lastMiss=failure.lastMiss;
  byWord.set(failure.wordId,row);
 }
 return [...byWord].map(([wordId,row])=>({wordId,days:[...row.days].sort((a,b)=>a-b),lastMiss:row.lastMiss})).sort((a,b)=>a.wordId.localeCompare(b.wordId));
}
