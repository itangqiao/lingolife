export const REVIEW_GOAL_KEY='lingolife.joint.review-goal.v1';
export const reviewGoals=[10,15,20,25,30] as const;
export type ReviewGoal='auto'|typeof reviewGoals[number];
export function decodeReviewGoal(raw:unknown):ReviewGoal{
 if(typeof raw!=='string')return 'auto';
 return reviewGoals.find(goal=>String(goal)===raw)??'auto';
}
export function effectiveReviewBudget<T extends {goal:number;processed:number;left:number}>(budget:T,preference:ReviewGoal){
 const goal=preference==='auto'?budget.goal:preference;
 return {...budget,goal,left:Math.max(0,goal-budget.processed)};
}
