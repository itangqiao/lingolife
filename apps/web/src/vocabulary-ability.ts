export type GapBand={band:number;start:number;end:number;total:number;known:number;ready:number;due:number;cooling:number;missingMeaning:number;unrecorded:number;unranked:number};
export type GapTheme={title:string;levels:string[];headwords:number;knownHeadwords:number;expressions:number;knownExpressions:number};
export function frequencyGaps(bands:readonly GapBand[]){
 return [...bands].filter(b=>b.total>0).sort((a,b)=>a.band-b.band);
}
export function nextFrequencyGap(bands:readonly GapBand[]){
 const rows=frequencyGaps(bands);
 const due=rows.find(b=>b.due>0);
 if(due)return {band:due,reason:'due' as const,count:due.due};
 const ready=rows.find(b=>b.ready>0);
 if(ready)return {band:ready,reason:'ready' as const,count:ready.ready};
 const fill=rows.find(b=>b.missingMeaning+b.unrecorded>0);
 return fill?{band:fill,reason:'fill' as const,count:fill.missingMeaning+fill.unrecorded}:null;
}
export function themeGaps(themes:readonly GapTheme[],level:string){
 return themes.filter(t=>level==='all'||t.levels.includes(level)).map(t=>({...t,headwordGap:Math.max(0,t.headwords-t.knownHeadwords),expressionGap:Math.max(0,t.expressions-t.knownExpressions)})).sort((a,b)=>b.headwordGap-a.headwordGap||b.expressionGap-a.expressionGap||a.title.localeCompare(b.title,'zh-CN'));
}
export function coveragePercent(known:number,total:number){return total>0?Math.round(1000*known/total)/10:null}
