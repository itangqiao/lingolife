export type FeedbackSample={assetId:string;documentId:string;createdAt:string;correct:number;total:number;wordCount:number;activeSeconds:number|null;lookupClicks:number|null};
export type FeedbackMode='insufficient'|'consolidate'|'maintain'|'stretch';
export function summarizeReadingFeedback(rows:readonly FeedbackSample[],since:string){
 const first=new Map<string,FeedbackSample>();
 for(const row of rows){
  const prior=first.get(row.assetId);
  if(!prior||row.createdAt<prior.createdAt||row.createdAt===prior.createdAt&&row.documentId<prior.documentId)first.set(row.assetId,row);
 }
 const samples=[...first.values()].filter(r=>r.createdAt>=since&&r.total>0&&r.correct>=0&&r.correct<=r.total).sort((a,b)=>b.createdAt.localeCompare(a.createdAt)||a.documentId.localeCompare(b.documentId)).slice(0,20);
 const correct=samples.reduce((n,r)=>n+r.correct,0),total=samples.reduce((n,r)=>n+r.total,0);
 const timed=samples.filter(r=>r.activeSeconds!==null&&r.activeSeconds>=10&&r.wordCount>0&&r.lookupClicks!==null);
 const words=timed.reduce((n,r)=>n+r.wordCount,0),seconds=timed.reduce((n,r)=>n+r.activeSeconds!,0),clicks=timed.reduce((n,r)=>n+r.lookupClicks!,0);
 const accuracy=total?Math.round(correct/total*1000)/10:null;
 const sufficient=samples.length>=3&&total>=10;
 const mode:FeedbackMode=!sufficient?'insufficient':correct/total<.6?'consolidate':correct/total>=.85?'stretch':'maintain';
 return {documents:samples.length,correct,total,accuracy,timedDocuments:timed.length,estimatedWpm:seconds?Math.round(words*60/seconds):null,lookupClicksPer100Words:words?Math.round(clicks/words*1000)/10:null,mode};
}
export type FeedbackSummary=ReturnType<typeof summarizeReadingFeedback>;
export function feedbackInstruction(level:string,mode:FeedbackMode){
 const guidance:Record<FeedbackMode,string>={
  insufficient:'继续使用该目标等级的标准篇幅与自然表达，设置主旨及信息定位题，收集更多实际阅读反馈。',
  consolidate:'保持目标等级，优先使用清晰的句法、显式衔接与熟悉搭配，减少同时引入的新目标词，安排旧词自然复现。',
  maintain:'保持目标等级与正常新增词量，提供连贯段落和信息定位、主旨理解题，逐步丰富表达。',
  stretch:'保持目标等级，在其范围内增加连贯段落、自然搭配和需要定位与推断的信息；避免人为提高至下一等级。'
 };
 return '本次阅读创作调整（目标 '+level+'）：'+guidance[mode]+' 以真实语境和高频词汇为主，保持内容充实。';
}
