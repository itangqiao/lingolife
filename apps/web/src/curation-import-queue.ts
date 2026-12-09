export const importQueueKey='lingolife:curation-import-queue:v1';
export const importBatchSize=100;
export const importMaxRows=5000;
export type ImportIssue={row:number;reason:string};
export type ImportQueue={bankId:string;name:string;rows:string[];cursor:number;staged:number;issues:ImportIssue[]};
export function createImportQueue(bankId:string,name:string,raw:string):ImportQueue{
 const rows=raw.replace(/^\uFEFF/u,'').split(/\r\n|\n|\r/u).filter(row=>row.trim());
 if(!bankId||!name||!rows.length||rows.length>importMaxRows)throw Error('导入队列须包含 1–5000 条非空数据');
 return {bankId,name,rows,cursor:0,staged:0,issues:[]};
}
export function currentImportBatch(queue:ImportQueue){
 return queue.rows.slice(queue.cursor,queue.cursor+importBatchSize);
}
export function advanceImportQueue(queue:ImportQueue,accepted:readonly number[],issues:readonly {line:number;reason:string}[]):ImportQueue{
 const size=currentImportBatch(queue).length;
 const lines=[...accepted,...issues.map(issue=>issue.line)];
 if(!size||lines.length!==size||new Set(lines).size!==size||lines.some(line=>!Number.isInteger(line)||line<1||line>size)||issues.some(issue=>!issue.reason.trim()))throw Error('本批处理结果不完整，请重新匹配');
 return {...queue,cursor:queue.cursor+size,staged:queue.staged+accepted.length,issues:[...queue.issues,...issues.map(issue=>({row:queue.cursor+issue.line,reason:issue.reason}))]};
}
export function decodeImportQueue(raw:string|null):ImportQueue|null{
 if(raw===null)return null;
 const q=JSON.parse(raw) as ImportQueue;
 if(!q||typeof q.bankId!=='string'||!q.bankId||typeof q.name!=='string'||!q.name||!Array.isArray(q.rows)||!q.rows.length||q.rows.length>importMaxRows||q.rows.some(row=>typeof row!=='string'||!row.trim()||/[\r\n]/u.test(row))||!Number.isInteger(q.cursor)||q.cursor<0||q.cursor>q.rows.length||(q.cursor!==q.rows.length&&q.cursor%importBatchSize!==0)||!Number.isInteger(q.staged)||q.staged<0||!Array.isArray(q.issues)||q.staged+q.issues.length!==q.cursor||q.issues.some(issue=>!issue||!Number.isInteger(issue.row)||issue.row<1||issue.row>q.cursor||typeof issue.reason!=='string'||!issue.reason.trim())||new Set(q.issues.map(issue=>issue.row)).size!==q.issues.length)throw Error('导入队列缓存无效');
 return q;
}
