import {readingWpm} from './reading-speed';
import {buildPortfolio,portfolioLevels,portfolioThresholds,type PortfolioCandidate} from '../reading-portfolio';
export const timeChoices=[5,10,20,30] as const;
export type PaceSample={bodyKey:string;strategy:string;tokenCount:number;readingSeconds:number|null;scanMillis?:readonly number[];correct:number;total:number;finishedAt:Date};
export function readingPace(samples:readonly PaceSample[],now:Date){
 const from=new Date(now.getTime()-30*86400000),unique=new Map<string,PaceSample>();
 for(const s of [...samples].sort((a,b)=>b.finishedAt.getTime()-a.finishedAt.getTime())){
  if(!s.bodyKey||unique.has(s.bodyKey)||s.strategy!=='full'||s.finishedAt<from||s.finishedAt>now||!Number.isFinite(s.finishedAt.getTime())||!Number.isSafeInteger(s.tokenCount)||s.tokenCount<100||!Number.isSafeInteger(s.readingSeconds)||s.readingSeconds!<20||s.readingSeconds!>3600||!Number.isSafeInteger(s.total)||s.total<=0||!Number.isSafeInteger(s.correct)||s.correct<0||s.correct>s.total)continue;
  const wpm=readingWpm(s);if(wpm===null||wpm<20||wpm>350)continue;
  unique.set(s.bodyKey,s);
 }
 const rows=[...unique.values()],seconds=rows.reduce((n,s)=>n+s.readingSeconds!,0),tokens=rows.reduce((n,s)=>n+s.tokenCount,0),questions=rows.reduce((n,s)=>n+s.total,0),correct=rows.reduce((n,s)=>n+s.correct,0);
 const sufficient=rows.length>=3&&seconds>=300;
 const accuracy=questions?Math.round(correct*1000/questions)/10:null;
 const measuredWpm=sufficient?Math.round(tokens*600/seconds)/10:null;
 const adjusted=sufficient?Math.floor(measuredWpm!*(correct/questions<0.8?0.75:1)):60;
 return {source:sufficient?'observed' as const:'fallback' as const,samples:rows.length,seconds,accuracy,measuredWpm,planningWpm:Math.max(15,adjusted),readingShare:0.6,from:from.toISOString(),asOf:now.toISOString()};
}
export function timedPortfolios(candidates:readonly PortfolioCandidate[],pace:ReturnType<typeof readingPace>){
 return portfolioLevels.flatMap(level=>portfolioThresholds.flatMap(minCoverage=>timeChoices.map(minutes=>{
  const budget=Math.min(4000,Math.floor(minutes*pace.readingShare*pace.planningWpm));
  const plan=buildPortfolio(candidates,budget,level,minCoverage);
  return {...plan,minutes,estimatedReadingSeconds:Math.ceil(plan.tokens*60/pace.planningWpm),reservedSeconds:Math.round(minutes*60*(1-pace.readingShare))};
 })));
}
