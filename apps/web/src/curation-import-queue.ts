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

export function importReport(queue:ImportQueue){
 const byRow=new Map(queue.issues.map(issue=>[issue.row,issue.reason]));
 const reasons=new Map<string,number>();
 for(const issue of queue.issues)reasons.set(issue.reason,(reasons.get(issue.reason)||0)+1);
 return {
  version:1,bankId:queue.bankId,name:queue.name,total:queue.rows.length,processed:queue.cursor,staged:queue.staged,skipped:queue.issues.length,pending:queue.rows.length-queue.cursor,
  reasons:[...reasons].map(([reason,count])=>({reason,count})).sort((a,b)=>b.count-a.count||a.reason.localeCompare(b.reason)),
  rows:queue.rows.map((raw,index)=>({row:index+1,raw,status:index>=queue.cursor?'pending':byRow.has(index+1)?'skipped':'staged',reason:byRow.get(index+1)||''}))
 };
}
export function retryIssueRows(queue:ImportQueue,reason:string,offset=0,limit=100){
 if(!Number.isInteger(offset)||offset<0||!Number.isInteger(limit)||limit<1||limit>100)throw Error('无效重试范围');
 return queue.issues.filter(issue=>!reason||issue.reason===reason).slice().sort((a,b)=>a.row-b.row).slice(offset,offset+limit).map(issue=>({...issue,raw:queue.rows[issue.row-1]}));
}
export function failedImportSheet(queue:ImportQueue){
 return [['单词','词性','释义','例句','数据行','跳过原因','原始映射文本'],...queue.issues.slice().sort((a,b)=>a.row-b.row).map(issue=>{
  const raw=queue.rows[issue.row-1],cells=raw.split('\t');
  // Keep malformed rows visible, including extra fields in the original raw column.
  return [cells[0]||'',cells[1]||'',cells[2]||'',cells[3]||'',String(issue.row),issue.reason,raw];
 })];
}
