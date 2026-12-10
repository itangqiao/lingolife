export type JointReview={reinforcement:readonly string[];regular:readonly string[]};
export type JointAllocationOptions={sprintTargets?:Readonly<Record<number,number>>;mode?:'baseline'|'focus'|'balanced'|'steady'};
export const jointReviewSeconds=30;
const allowed=[5,10,20,30];
export function planJointLearning(minutes:number,reserveSprint:boolean,review:JointReview,remaining=10,secondsPerWord=jointReviewSeconds,options?:JointAllocationOptions){
 const seconds=Number.isFinite(secondsPerWord)&&secondsPerWord>=10?secondsPerWord:jointReviewSeconds;
 const total=allowed.includes(minutes)?minutes:10;
 const risk=[...new Set(review.reinforcement)],riskSet=new Set(risk),regular=[...new Set(review.regular)].filter(id=>!riskSet.has(id));
 const budget=Math.min(10,Number.isFinite(remaining)?Math.max(0,Math.floor(remaining)):0);
 const mode=options?.mode??'baseline';
 const target=(m:number)=>{const v=options?.sprintTargets?.[m];return typeof v==='number'&&Number.isSafeInteger(v)&&v>0?Math.min(100,v):0};
 const capacity=(sprint:number)=>Math.min(budget,Math.floor((total-sprint)*60/seconds),risk.length+regular.length);
 const baseline=reserveSprint?(total===30?20:total===20?10:5):0;
 let sprintMinutes=baseline;
 let allocation:'baseline'|'inventory'|'sprint'|'review'='baseline';
 if(reserveSprint&&options?.sprintTargets){
  const choices=allowed.filter(m=>m<=total&&target(m)>0);
  const initial=choices.includes(baseline)?baseline:choices.find(m=>m>=baseline)??choices[choices.length-1]??0;
  sprintMinutes=initial;
  if(!initial)allocation='inventory';
  else{
   // Never reduce the initial estimated new-word target or the initial feasible review count.
   const floorTarget=target(initial),floorReview=capacity(initial);
   const candidates=choices.filter(m=>target(m)>=floorTarget&&capacity(m)>=floorReview);
   candidates.sort((a,b)=>mode==='focus'?capacity(b)-capacity(a)||target(b)-target(a)||a-b:target(b)-target(a)||capacity(b)-capacity(a)||a-b);
   sprintMinutes=candidates[0]??initial;
   if(sprintMinutes!==baseline)allocation=sprintMinutes>baseline?'sprint':'review';
  }
 }
 const reviewMinutes=total-sprintMinutes;
 const count=capacity(sprintMinutes);
 const riskFirst=Math.min(risk.length,Math.ceil(count*(mode==='focus'?2/3:1/2)));
 const ordinaryFirst=Math.min(regular.length,count-riskFirst);
 const riskCount=Math.min(risk.length,count-ordinaryFirst),ordinaryCount=Math.min(regular.length,count-riskCount);
 const ids=[...risk.slice(0,riskCount),...regular.slice(0,ordinaryCount)];
 return {total,sprintMinutes,reviewMinutes,reinforcement:riskCount,regular:ordinaryCount,ids,secondsPerWord:seconds,estimatedReviewMinutes:ids.length*seconds/60,unusedReviewMinutes:reviewMinutes-ids.length*seconds/60,allocation,focus:mode==='focus'};
}
