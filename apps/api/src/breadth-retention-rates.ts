export type RetentionCounts={days:number;cohort:number;eligible:number;tested:number;correct:number;awaiting:number;unobserved:number};
export function retentionRates(row:RetentionCounts){
 return {...row,notDue:row.cohort-row.eligible,missed:row.tested-row.correct,
  rate:row.tested?Math.round(row.correct*1000/row.tested)/10:null,
  coverage:row.eligible?Math.round(row.tested*1000/row.eligible)/10:null};
}
