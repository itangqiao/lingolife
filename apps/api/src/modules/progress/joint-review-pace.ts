export type PaceEvidence={samples:number;milliseconds:number;correct:number;p75:number|null};
export function jointReviewPace(evidence:PaceEvidence){
 const {samples,milliseconds,correct,p75}=evidence;
 const measured=samples>=10&&milliseconds>=120000&&p75!==null;
 return {seconds:measured?Math.max(10,Math.ceil(p75!/1000*1.2)):30,measured,samples,minutes:Math.round(milliseconds/6000)/10,accuracy:samples?Math.round(correct*1000/samples)/10:null};
}
