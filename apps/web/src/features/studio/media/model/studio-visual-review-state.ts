import type {CanonAuditRow} from '../../reading/model/studio-series-canon-rules.ts';
export function localReviewSnapshots(rows:readonly (CanonAuditRow&{localState?:string})[]){return rows.filter(r=>r.source==='original'&&r.localState==='local'&&r.bodySnapshot).map(r=>({taskId:r.id,bodySnapshot:r.bodySnapshot,images:r.images}));}
export type VisualReviewEntry={taskId:string;slot:number;path:string;fileVerified?:boolean;bodySnapshot:string|null;source:string;image:{paragraph:number;src:string;alt:string;caption:string};evidence:string|null;review:{status:string;categories:string[];note:string}|null;stale:boolean};
export function currentReview(entries:readonly VisualReviewEntry[],row:CanonAuditRow,image:CanonAuditRow['images'][number]){
 return entries.find(e=>e.taskId===row.id&&e.slot===image.paragraph&&e.source===row.source&&e.bodySnapshot===row.bodySnapshot&&e.path===image.src&&e.image.alt===image.alt&&e.image.caption===image.caption);
}
export function chapterReviewSummary(entries:readonly VisualReviewEntry[],row:CanonAuditRow){
 const decisions=row.images.map(i=>currentReview(entries,row,i));return {passed:decisions.filter(e=>e?.fileVerified&&e.review?.status==='passed').length,revision:decisions.filter(e=>e?.review?.status==='revision').length,stale:decisions.filter(e=>e?.stale).length,total:row.images.length};
}

export type VisualReviewStatus='passed'|'revision'|'stale'|'pending'|'unsynced';
export function visualReviewStatus(entry:VisualReviewEntry|undefined):VisualReviewStatus{if(!entry)return 'unsynced';if(entry.stale)return 'stale';if(entry.review?.status==='revision')return 'revision';if(entry.review?.status==='passed'&&entry.fileVerified)return 'passed';return 'pending'}
export type VisualHistoryRow={id:string;taskId:string;slot:number;status:string;categories:string[];note:string;createdAt:string;current:boolean;chapterTitle:string};
