export function sameLearningDay(a:string,b:string){
 const day=(s:string)=>{const t=Date.parse(s);return Number.isFinite(t)?new Date(t+8*3600000).toISOString().slice(0,10):null};
 const x=day(a),y=day(b);return x!==null&&x===y&&Date.parse(b)>=Date.parse(a);
}
export function resumeJointReview(plan:{since:string;ids:readonly string[]},progress:{since:string;asOf:string;closed:boolean;reviews:readonly {wordId:string}[]},latest:{asOf:string;jointReview:{reinforcement:readonly string[];regular:readonly string[]}},left:number){
 const completed=new Set(progress.reviews.map(r=>r.wordId));
 const remaining=plan.ids.filter(id=>!completed.has(id));
 if(progress.closed||progress.since!==plan.since||!sameLearningDay(plan.since,latest.asOf)||Date.parse(latest.asOf)<Date.parse(progress.asOf))return {ids:[],remaining:remaining.length,unavailable:remaining.length,budgetDeferred:0,closed:true};
 const eligible=new Set([...latest.jointReview.reinforcement,...latest.jointReview.regular]);
 const ready=remaining.filter(id=>eligible.has(id));
 const capacity=Number.isFinite(left)?Math.min(10,Math.max(0,Math.floor(left))):0;
 return {ids:ready.slice(0,capacity),remaining:remaining.length,unavailable:remaining.length-ready.length,budgetDeferred:Math.max(0,ready.length-capacity),closed:false};
}
export function sameSnapshotRaw(expected:string|null,actual:string|null){return expected===actual}
