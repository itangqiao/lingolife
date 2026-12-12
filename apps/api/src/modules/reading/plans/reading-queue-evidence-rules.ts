export type QueueKind='lab'|'story'|'document';
export type QueueKey={kind:QueueKind;id:string};
export function parseQueueEvidence(raw:unknown,now:Date){
 if(!raw||typeof raw!=='object'||!('createdAt' in raw)||typeof raw.createdAt!=='string'||!('items' in raw)||!Array.isArray(raw.items)||raw.items.length<1||raw.items.length>6)throw Error('无效阅读队列');
 const since=new Date(raw.createdAt);
 if(!Number.isFinite(since.getTime())||since.toISOString()!==raw.createdAt||since>now)throw Error('无效计划时间，请检查设备时钟');
 const items:QueueKey[]=raw.items.map((x:unknown)=>{
  if(!x||typeof x!=='object'||!('kind' in x)||!['lab','story','document'].includes(String(x.kind))||typeof x.kind!=='string'||!('id' in x)||typeof x.id!=='string'||!x.id.trim()||x.id.length>200)throw Error('无效阅读任务');
  return {kind:x.kind as QueueKind,id:x.id};
 });
 if(new Set(items.map(x=>x.kind+':'+x.id)).size!==items.length)throw Error('重复阅读任务');
 return {since,items};
}
