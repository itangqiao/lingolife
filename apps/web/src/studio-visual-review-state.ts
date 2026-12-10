import type {CanonAuditRow} from './studio-series-canon-rules.ts';
export type VisualReviewEntry={taskId:string;slot:number;path:string;fileVerified?:boolean;bodySnapshot:string|null;source:string;image:{paragraph:number;src:string;alt:string;caption:string};evidence:string|null;review:{status:string;categories:string[];note:string}|null;stale:boolean};
export function currentReview(entries:readonly VisualReviewEntry[],row:CanonAuditRow,image:CanonAuditRow['images'][number]){
 return entries.find(e=>e.taskId===row.id&&e.slot===image.paragraph&&e.source===row.source&&e.bodySnapshot===row.bodySnapshot&&e.path===image.src&&e.image.alt===image.alt&&e.image.caption===image.caption);
}
export function chapterReviewSummary(entries:readonly VisualReviewEntry[],row:CanonAuditRow){
 const decisions=row.images.map(i=>currentReview(entries,row,i));return {passed:decisions.filter(e=>e?.fileVerified&&e.review?.status==='passed').length,revision:decisions.filter(e=>e?.review?.status==='revision').length,stale:decisions.filter(e=>e?.stale).length,total:row.images.length};
}
