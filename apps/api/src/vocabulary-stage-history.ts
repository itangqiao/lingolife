export const vocabularyStageGoals=[2000,3000,5000,8000,10000] as const;
export type StageSnapshot={date:string;capturedAt:Date;headwordEstimate:number;recorded:number;senseTotal:number|null;senseKnown:number|null;wordsWithSenses:number|null};
export function vocabularyStageResult(goal:number,current:number,first:StageSnapshot|null){
 const status=current>=goal?(first?'reached':'current-only'):first?'previously-observed':'pending';
 return {goal,known:Math.min(goal,current),remaining:Math.max(0,goal-current),status,firstObserved:first};
}
