import {parseQueueEvidence,type QueueKind} from './reading-queue-evidence-rules';
export type PlanRow={kind:QueueKind;id:string;title:string;level:string|null;tokens:number;coverage:number;added:number;selfReportedAt:string|null};
export type PlanSnapshot={version:1;id:string;createdAt:string;budget:number;minutes:number|null;rows:PlanRow[]};
export type ExpectedPlan={id:string;revision:number}|null;
const object=(raw:unknown):Record<string,unknown>=>{if(!raw||typeof raw!=='object'||Array.isArray(raw))throw Error('无效计划数据');return raw as Record<string,unknown>};
const uuid=(x:unknown):x is string=>typeof x==='string'&&/^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(x);
const integer=(x:unknown,min:number,max:number):x is number=>typeof x==='number'&&Number.isSafeInteger(x)&&x>=min&&x<=max;
const iso=(x:unknown):x is string=>typeof x==='string'&&Number.isFinite(Date.parse(x))&&new Date(x).toISOString()===x;
export function parseExpected(raw:unknown):ExpectedPlan{
 if(raw===null)return null;
 const x=object(raw);if(!uuid(x.id)||!integer(x.revision,0,2147483646))throw Error('无效计划版本');
 return {id:x.id,revision:x.revision};
}
export function parsePlanCreate(raw:unknown,now:Date){
 const x=object(raw),q=object(x.queue),expected=parseExpected(x.expected);
 if(typeof x.legacy!=='boolean'||q.version!==1||!uuid(q.id)||!integer(q.budget,1,4000)||!(q.minutes===null||typeof q.minutes==='number'&&[5,10,20,30].includes(q.minutes))||!Array.isArray(q.rows))throw Error('无效阅读计划');
 const legacy=x.legacy,createdAt=legacy?q.createdAt:now.toISOString();
 const parsed=parseQueueEvidence({createdAt,items:q.rows},now);
 const rows:PlanRow[]=q.rows.map((rawRow,i)=>{
  const r=object(rawRow),key=parsed.items[i];
  if(typeof r.title!=='string'||!r.title.trim()||r.title.length>1000||!(r.level===null||typeof r.level==='string'&&['A1','A2','B1','B2','C1','C2'].includes(r.level))||!integer(r.tokens,1,4000)||typeof r.coverage!=='number'||!Number.isFinite(r.coverage)||r.coverage<90||r.coverage>100||!integer(r.added,0,r.tokens))throw Error('无效阅读任务统计');
  if(r.selfReportedAt!==null&&(!legacy||key.kind==='lab'||!iso(r.selfReportedAt)||r.selfReportedAt<parsed.since.toISOString()||r.selfReportedAt>now.toISOString()))throw Error('无效自评时间');
  return {...key,title:r.title,level:r.level,tokens:r.tokens,coverage:r.coverage,added:r.added,selfReportedAt:r.selfReportedAt};
 });
 if(rows.reduce((n,r)=>n+r.tokens,0)>q.budget)throw Error('阅读计划超过预算');
 const queue:PlanSnapshot={version:1,id:q.id,createdAt:parsed.since.toISOString(),budget:q.budget,minutes:q.minutes,rows};
 return {queue,expected,legacy};
}
export function parsePlanChange(raw:unknown){
 const x=object(raw);if(!integer(x.revision,0,2147483646))throw Error('无效计划版本');return x.revision;
}
export function parsePlanReport(raw:unknown){
 const x=object(raw),revision=parsePlanChange(raw);
 if((x.kind!=='story'&&x.kind!=='document')||typeof x.id!=='string'||!x.id.trim()||x.id.length>200||typeof x.done!=='boolean')throw Error('无效阅读自评');
 return {revision,kind:x.kind,id:x.id,done:x.done};
}
export function parseHistoryPage(raw:unknown){
 if(raw===undefined||raw==='')return 1;
 if(typeof raw!=='string'||!/^\d{1,5}$/.test(raw)||!integer(Number(raw),1,10000))throw Error('无效历史页码');
 return Number(raw);
}

export function matchesPlanReplay(stored:PlanSnapshot,incoming:PlanSnapshot,legacy:boolean){
 return stored.id===incoming.id&&stored.version===incoming.version&&stored.budget===incoming.budget&&stored.minutes===incoming.minutes&&(!legacy||stored.createdAt===incoming.createdAt)&&stored.rows.length===incoming.rows.length&&stored.rows.every((r,i)=>{
  const s=incoming.rows[i];return r.kind===s.kind&&r.id===s.id&&r.title===s.title&&r.level===s.level&&r.tokens===s.tokens&&r.coverage===s.coverage&&r.added===s.added&&(!legacy||r.selfReportedAt===s.selfReportedAt);
 });
}
