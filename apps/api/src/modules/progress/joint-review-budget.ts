export type ReviewDay={tested:number;correct:number};
export const defaultReviewGoal=20;
export function jointReviewPolicy(history:readonly ReviewDay[]){
 const days=history.filter(d=>Number.isSafeInteger(d.tested)&&d.tested>0&&Number.isSafeInteger(d.correct)&&d.correct>=0&&d.correct<=d.tested);
 const tested=days.reduce((n,d)=>n+d.tested,0),correct=days.reduce((n,d)=>n+d.correct,0);
 const rate=tested?Math.round(correct*1000/tested)/10:null;
 if(days.length<3||tested<30)return {goal:defaultReviewGoal,mode:'baseline' as const,activeDays:days.length,tested,correct,rate,median:null};
 const sorted=days.map(d=>d.tested).sort((a,b)=>a-b),middle=Math.floor(sorted.length/2);
 const median=sorted.length%2?sorted[middle]:(sorted[middle-1]+sorted[middle])/2;
 const mode=correct/tested<.6?'focus' as const:correct/tested>=.85?'steady' as const:'balanced' as const;
 const cap=mode==='focus'?15:mode==='balanced'?20:30;
 const goal=Math.min(cap,Math.max(10,Math.floor(median/5)*5));
 return {goal,mode,activeDays:days.length,tested,correct,rate,median};
}
