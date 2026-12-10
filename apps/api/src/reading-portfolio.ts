export type PortfolioSource='lab'|'story'|'document';
export type PortfolioCandidate={id:string;title:string;level:string|null;kind:PortfolioSource;tokens:number;coverage:number;ready:readonly string[];targets:readonly string[]};
export const portfolioBudgets=[1000,2000,4000] as const;
export const portfolioLevels=['core','all'] as const;
export const portfolioThresholds=[95,90] as const;
export type PortfolioLevel=typeof portfolioLevels[number];
type PlanRow=Omit<PortfolioCandidate,'ready'|'targets'>&{added:number;repeated:number;newTargets:number;examples:string[]};
function summarize(selected:readonly PortfolioCandidate[]){
 const ready=new Set<string>(),targets=new Set<string>();let tokens=0,repeat=0;
 const rows:PlanRow[]=selected.map(({ready:words,targets:expressions,...item})=>{
  const fresh=[...new Set(words)].filter(w=>!ready.has(w)),overlap=new Set(words).size-fresh.length;
  const newTargets=[...new Set(expressions)].filter(t=>!targets.has(t));
  words.forEach(w=>ready.add(w));expressions.forEach(t=>targets.add(t));tokens+=item.tokens;repeat+=overlap;
  return {...item,added:fresh.length,repeated:overlap,newTargets:newTargets.length,examples:fresh.slice(0,8)};
 });
 return {tokens,distinctReady:ready.size,repeated:repeat,coveredTargets:[...targets].sort(),rows};
}
export function buildPortfolio(candidates:readonly PortfolioCandidate[],budget:number,level:PortfolioLevel,minCoverage:number){
 const scope=candidates.filter(c=>level==='all'||['A2','B1','B2'].includes(c.level??''));
 const byId=new Map<string,PortfolioCandidate>();
 for(const c of scope)if(Number.isSafeInteger(c.tokens)&&c.tokens>0&&c.tokens<=budget&&Number.isFinite(c.coverage)&&c.coverage>=minCoverage&&c.coverage<=100&&(c.ready.length||c.targets.length))byId.set(c.kind+':'+c.id,c);
 const pool=[...byId.values()].map(c=>({...c,ready:[...new Set(c.ready)],targets:[...new Set(c.targets)]}));
 const seen=new Set<string>(),covered=new Set<string>(),chosen:PortfolioCandidate[]=[];
 let remaining=budget;
 while(chosen.length<6){
  const possible=pool.filter(c=>!chosen.includes(c)&&c.tokens<=remaining).map(c=>({c,newWords:c.ready.filter(w=>!seen.has(w)).length,newTargets:c.targets.filter(t=>!covered.has(t)).length})).filter(r=>r.newWords||r.newTargets);
  possible.sort((a,b)=>b.newWords/b.c.tokens-a.newWords/a.c.tokens||b.newTargets/b.c.tokens-a.newTargets/a.c.tokens||b.newWords-a.newWords||b.c.coverage-a.c.coverage||a.c.tokens-b.c.tokens||(a.c.kind+':'+a.c.id).localeCompare(b.c.kind+':'+b.c.id));
  const next=possible[0]?.c;if(!next)break;
  chosen.push(next);remaining-=next.tokens;next.ready.forEach(w=>seen.add(w));next.targets.forEach(t=>covered.add(t));
 }
 const greedy=summarize(chosen);
 // A dense short selection can block a more valuable single long article.
 const singles=pool.map(c=>summarize([c]));
 const best=[greedy,...singles].sort((a,b)=>b.distinctReady-a.distinctReady||b.coveredTargets.length-a.coveredTargets.length||a.tokens-b.tokens)[0];
 return {budget,level,minCoverage,scopeCount:scope.length,eligibleCount:pool.length,...best};
}
export function readingPortfolios(candidates:readonly PortfolioCandidate[]){
 return portfolioLevels.flatMap(level=>portfolioThresholds.flatMap(minCoverage=>portfolioBudgets.map(budget=>buildPortfolio(candidates,budget,level,minCoverage))));
}
