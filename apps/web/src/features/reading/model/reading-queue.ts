export const readingQueueKey='lingolife.reading.queue.v1';
export type QueueKind='lab'|'story'|'document';
export type QueueRow={id:string;title:string;level:string|null;kind:QueueKind;tokens:number;coverage:number;added:number;selfReportedAt:string|null};
export type Queue={version:1;id:string;createdAt:string;budget:number;minutes:number|null;rows:QueueRow[]};
export type QueueEvidence={kind:QueueKind;id:string;source:'lab'|'story'|'document'|'studio';at:string;seconds:number|null;correct:number|null;total:number|null;tokens?:number;strategy?:string;lookupForms?:number;captureForms?:number;lookupClicks?:number|null};
const iso=(x:unknown):x is string=>typeof x==='string'&&Number.isFinite(Date.parse(x))&&new Date(x).toISOString()===x;
const rowKey=(r:{kind:QueueKind;id:string})=>r.kind+':'+r.id;
function validRow(x:unknown):x is QueueRow{
 if(!x||typeof x!=='object')return false;
 const r=x as Partial<QueueRow>;
 return typeof r.id==='string'&&r.id.length>0&&r.id.length<=200&&typeof r.title==='string'&&r.title.length>0&&r.title.length<=1000&&(r.level===null||typeof r.level==='string'&&['A1','A2','B1','B2','C1','C2'].includes(r.level))&&['lab','story','document'].includes(r.kind??'')&&Number.isSafeInteger(r.tokens)&&r.tokens!>0&&r.tokens!<=4000&&typeof r.coverage==='number'&&Number.isFinite(r.coverage)&&r.coverage>=90&&r.coverage<=100&&Number.isSafeInteger(r.added)&&r.added!>=0&&r.added!<=r.tokens!&&(r.selfReportedAt===null||r.kind!=='lab'&&iso(r.selfReportedAt));
}
export function decodeQueue(raw:string|null):Queue|null{
 if(raw===null)return null;
 let x:unknown;try{x=JSON.parse(raw)}catch{throw Error('本地阅读计划格式损坏')}
 if(!x||typeof x!=='object')throw Error('本地阅读计划格式无效');
 const q=x as Partial<Queue>;
 if(q.version!==1||typeof q.id!=='string'||!q.id||!iso(q.createdAt)||!Number.isSafeInteger(q.budget)||q.budget!<=0||q.budget!>4000||!(q.minutes===null||[5,10,20,30].includes(q.minutes??0))||!Array.isArray(q.rows)||q.rows.length<1||q.rows.length>6||!q.rows.every(validRow)||new Set(q.rows.map(rowKey)).size!==q.rows.length||q.rows.reduce((n,r)=>n+r.tokens,0)>q.budget!||q.rows.some(r=>r.selfReportedAt!==null&&r.selfReportedAt<q.createdAt!))throw Error('本地阅读计划格式无效');
 return q as Queue;
}
export function queueStatus(q:Queue,evidence:readonly QueueEvidence[]){
 return q.rows.map(r=>{
  const record=evidence.find(e=>rowKey(e)===rowKey(r)&&iso(e.at)&&e.at>q.createdAt);
  return {row:r,record:record??null,status:record?'recorded' as const:r.selfReportedAt?'self' as const:'pending' as const};
 });
}
export function selfReport(q:Queue,kind:QueueKind,id:string,at:string|null):Queue{
 if(kind==='lab'||at!==null&&(!iso(at)||at<q.createdAt)||!q.rows.some(r=>r.kind===kind&&r.id===id))throw Error('无效自评');
 return {...q,rows:q.rows.map(r=>r.kind===kind&&r.id===id?{...r,selfReportedAt:at}:r)};
}
