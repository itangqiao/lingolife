export type JointReview={reinforcement:readonly string[];regular:readonly string[]};
export const jointReviewSeconds=30;
const allowed=[5,10,20,30];
export function planJointLearning(minutes:number,reserveSprint:boolean,review:JointReview,remaining=10,secondsPerWord=jointReviewSeconds){
 const seconds=Number.isFinite(secondsPerWord)&&secondsPerWord>=10?secondsPerWord:jointReviewSeconds;
 const total=allowed.includes(minutes)?minutes:10;
 // Use supported sprint time choices; protect at least half when new-word work exists.
 const sprintMinutes=reserveSprint?(total===30?20:total===20?10:5):0;
 const reviewMinutes=total-sprintMinutes;
 const capacity=Math.min(10,Math.floor(reviewMinutes*60/seconds),Number.isFinite(remaining)?Math.max(0,Math.floor(remaining)):0);
 const risk=[...new Set(review.reinforcement)],riskSet=new Set(risk),regular=[...new Set(review.regular)].filter(id=>!riskSet.has(id));
 const riskFirst=Math.min(risk.length,Math.ceil(capacity/2));
 const ordinaryFirst=Math.min(regular.length,capacity-riskFirst);
 const riskCount=Math.min(risk.length,capacity-ordinaryFirst),ordinaryCount=Math.min(regular.length,capacity-riskCount);
 const ids=[...risk.slice(0,riskCount),...regular.slice(0,ordinaryCount)];
 return {total,sprintMinutes,reviewMinutes,reinforcement:riskCount,regular:ordinaryCount,ids,secondsPerWord:seconds,estimatedReviewMinutes:ids.length*seconds/60,unusedReviewMinutes:reviewMinutes-ids.length*seconds/60};
}
