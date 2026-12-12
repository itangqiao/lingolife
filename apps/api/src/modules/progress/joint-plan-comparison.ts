export type PlanComparisonPoint={sprintTarget:number;reviewTarget:number;processed:number;promoted:number;reviewed:number;correct:number;minutes:number};
const rate=(n:number,d:number)=>d?Math.round(n*1000/d)/10:null;
export function summarizePlanComparison(points:readonly PlanComparisonPoint[]){
 return (['sprint','mixed','review'] as const).map(kind=>{
  const selected=points.filter(p=>(p.sprintTarget>0?(p.reviewTarget>0?'mixed':'sprint'):'review')===kind);
  const totals=selected.reduce((a,p)=>({plans:a.plans+1,minutes:a.minutes+p.minutes,sprintTarget:a.sprintTarget+p.sprintTarget,sprintCompleted:a.sprintCompleted+Math.min(p.sprintTarget,p.processed),promoted:a.promoted+p.promoted,reviewTarget:a.reviewTarget+p.reviewTarget,reviewed:a.reviewed+p.reviewed,correct:a.correct+p.correct,activePlans:a.activePlans+Number(p.processed>0||p.reviewed>0)}),{plans:0,minutes:0,sprintTarget:0,sprintCompleted:0,promoted:0,reviewTarget:0,reviewed:0,correct:0,activePlans:0});
  return {kind,...totals,sprintCompletion:rate(totals.sprintCompleted,totals.sprintTarget),reviewCompletion:rate(totals.reviewed,totals.reviewTarget),recallRate:rate(totals.correct,totals.reviewed)};
 });
}
