import { createHash } from 'node:crypto';
export type UndoItem={wordId:string;wordText:string;part:string;meaning:string;example:string;fingerprint:string;senseId:string;createdUpdatedAt:string|null};
export function undoItems(value:unknown):UndoItem[]{
 if(!Array.isArray(value))throw Error('无效批次快照');
 const result:UndoItem[]=[];
 for(const item of value){
  if(!item||item.outcome!=='created')continue;
  if(!['wordId','wordText','part','meaning','example','fingerprint','senseId'].every(key=>typeof item[key]==='string')||!item.senseId)throw Error('无效义项快照');
  result.push({...item,createdUpdatedAt:typeof item.createdUpdatedAt==='string'?item.createdUpdatedAt:null});
 }
 if(new Set(result.map(x=>x.senseId)).size!==result.length||result.length>100)throw Error('无效批次义项');
 return result;
}
export type UndoSense={id:string;wordId:string;part:string;meaning:string;example:string;fingerprint:string;updatedAt:Date;archivedAt:Date|null;mastery:string;reviewVersion:number;reviewCard:unknown;reviewDueAt:Date|null;breadthDueAt:Date|null;breadthDeferCount:number;breadthDeferKey:string|null;breadthDeferRequestId:string|null;word:{text:string};_count:{collocations:number;reviewLogs:number;quizItems:number};examples:readonly {text:string;senseFingerprint:string;sourceKind:string;archivedAt:Date|null}[]};
export function undoReason(item:UndoItem,sense:UndoSense|undefined){
 if(!sense)return '义项已不存在';
 if(sense.archivedAt)return '义项已归档';
 if(sense.wordId!==item.wordId||sense.word.text!==item.wordText||sense.fingerprint!==item.fingerprint||sense.part!==item.part||sense.meaning!==item.meaning||sense.example!==item.example)return '词头或义项内容已修改';
 if(sense.mastery!=='NEW'||sense.reviewVersion!==0||sense.reviewCard!==null||sense.reviewDueAt||sense.breadthDueAt||sense.breadthDeferCount||sense.breadthDeferKey||sense.breadthDeferRequestId||sense._count.reviewLogs||sense._count.quizItems)return '已有学习或复习状态';
 if(sense._count.collocations)return '已有搭配';
 if(sense.examples.length!==(item.example?1:0)||sense.examples.some(e=>e.archivedAt||e.sourceKind!=='manual'||e.senseFingerprint!==item.fingerprint||e.text!==item.example))return '例句已维护';
 if(!item.createdUpdatedAt||sense.updatedAt.toISOString()!==item.createdUpdatedAt)return '缺少创建版本或义项已修改';
 return '';
}
export function undoPlan(items:readonly UndoItem[],senses:readonly UndoSense[]){
 const byId=new Map(senses.map(s=>[s.id,s]));
 const rows=items.map(item=>({senseId:item.senseId,wordText:item.wordText,part:item.part,meaning:item.meaning,reason:undoReason(item,byId.get(item.senseId))}));
 const eligible=rows.filter(row=>!row.reason).map(row=>row.senseId).sort();
 return {rows,eligible,token:createHash('sha256').update(JSON.stringify(rows)).digest('hex')};
}
