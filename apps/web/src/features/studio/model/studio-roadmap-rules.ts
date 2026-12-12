export type RoadmapWord={id:string;level:string;role:'new'|'review';matchable:boolean;bodyAssets:number;listedAssets:number;generated:boolean};
export type StagePolicy={level:string;count:number;reviewRatio:number;mode:string};
export type ProductionEvidence={attempts:number;validCandidates:number;limited:boolean};
export function buildRoadmap(words:readonly RoadmapWord[],policies:readonly StagePolicy[],weekly:number,production:ProductionEvidence){
 if(!Number.isInteger(weekly)||weekly<1||weekly>30)throw Error('每周生产篇数须为1–30');
 const seen=new Set<string>(),stages=policies.map(p=>{
  if(!Number.isInteger(p.count)||p.count<4||p.count>10||!Number.isFinite(p.reviewRatio)||p.reviewRatio<0||p.reviewRatio>=1)throw Error('分级策略无效');
  const rows=words.filter(w=>w.level===p.level&&!seen.has(w.id)&&(seen.add(w.id),true));
  const matched=rows.filter(w=>w.matchable),gaps=matched.filter(w=>!w.bodyAssets),candidateOnly=gaps.filter(w=>w.generated),fresh=gaps.filter(w=>!w.generated);
  const slots=Math.max(1,p.count-Math.max(1,Math.floor(p.count*p.reviewRatio)));
  const articles=Math.ceil(fresh.length/slots);
  return {...p,eligible:rows.length,matchable:matched.length,unsupported:rows.length-matched.length,newWords:rows.filter(w=>w.role==='new').length,reviewWords:rows.filter(w=>w.role==='review').length,bodyCovered:matched.length-gaps.length,listedCovered:matched.filter(w=>w.listedAssets>0).length,uncovered:gaps.length,candidateOnly:candidateOnly.length,freshGaps:fresh.length,newSlots:slots,articles,weeks:Math.ceil(articles/weekly)};
 });
 const total=stages.reduce((a,s)=>({eligible:a.eligible+s.eligible,matchable:a.matchable+s.matchable,unsupported:a.unsupported+s.unsupported,bodyCovered:a.bodyCovered+s.bodyCovered,uncovered:a.uncovered+s.uncovered,candidateOnly:a.candidateOnly+s.candidateOnly,freshGaps:a.freshGaps+s.freshGaps,articles:a.articles+s.articles}),{eligible:0,matchable:0,unsupported:0,bodyCovered:0,uncovered:0,candidateOnly:0,freshGaps:0,articles:0});
 const usable=!production.limited&&production.attempts>=8&&production.validCandidates>0&&production.validCandidates<=production.attempts;
 return {stages,total:{...total,weeks:Math.ceil(total.articles/weekly),attemptEstimate:usable?Math.ceil(total.articles*production.attempts/production.validCandidates):null},weekly};
}
export function milestoneProgress(headwords:number|null){
 return [2000,3000,5000,8000,10000].map(goal=>({goal,remaining:headwords===null?null:Math.max(0,goal-headwords),percent:headwords===null?null:Math.min(100,Math.round(1000*headwords/goal)/10)}));
}
export type RoadmapReport=ReturnType<typeof buildRoadmap>;
