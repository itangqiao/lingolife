import type {FeedbackMode,FeedbackSummary} from '../../reading/model/studio-reading-feedback-rules';
export type AllocationPolicy={count:number;reviewRatio:number};
export type FeedbackEvidence={since:string;limited:boolean;summary:FeedbackSummary;instruction:string};
export type ReadingStrategy=AllocationPolicy&{level:string;mode:FeedbackMode;documents:number;correct:number;total:number;accuracy:number|null;since:string;limited:boolean;instruction:string};
export function buildReadingStrategy(level:string,cap:number,feedback:FeedbackEvidence):ReadingStrategy{
 if(!Number.isInteger(cap)||cap<4||cap>10)throw Error('每篇目标词上限须为4–10');
 const s=feedback.summary;
 const mode=feedback.limited||s.documents<3||s.total<10?'insufficient':s.mode;
 const count=mode==='consolidate'?Math.max(4,cap-2):cap;
 const reviewRatio=mode==='consolidate'?.5:mode==='stretch'?.2:.3;
 const guidance=mode==='insufficient'?'保持当前目标等级及标准篇幅，优先自然表达与信息定位题。':feedback.instruction;
 return {level,mode,count,reviewRatio,documents:s.documents,correct:s.correct,total:s.total,accuracy:s.accuracy,since:feedback.since,limited:feedback.limited,instruction:guidance+' 本篇目标词上限 '+count+' 项，约 '+Math.round(reviewRatio*100)+'% 用于复现或巩固；以实际分配为准。'};
}
