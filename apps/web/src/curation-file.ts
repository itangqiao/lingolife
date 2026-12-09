export type ColumnMapping={word:number;part:number;meaning:number;example:number};
export const defaultMapping:ColumnMapping={word:0,part:1,meaning:2,example:3};
const aliases={word:['word','headword','text','term','单词','词头','英文','词汇'],part:['part','pos','part of speech','词性'],meaning:['meaning','definition','translation','gloss','释义','中文','中文释义','含义'],example:['example','sentence','例句','语境例句']};
export function guessColumns(header:readonly string[]):ColumnMapping{
 const find=(names:string[])=>header.findIndex(value=>names.includes(value.trim().toLowerCase().replace(/^\uFEFF/u,'')));
 return {word:find(aliases.word),part:find(aliases.part),meaning:find(aliases.meaning),example:find(aliases.example)};
}
export function mapCurationFile(rows:readonly (readonly string[])[],mapping:ColumnMapping,header:boolean,maxRows=100){
 const required=[mapping.word,mapping.part,mapping.meaning],columns=[...required,...(mapping.example>=0?[mapping.example]:[])];
 if(required.some(i=>!Number.isInteger(i)||i<0)||columns.some(i=>!Number.isInteger(i)||i>=100)||new Set(columns).size!==columns.length)throw Error('请为必填字段选择不同的有效列');
 const data=rows.slice(header?1:0).map((row,i)=>({row,line:i+(header?2:1)})).filter(({row})=>row.some(cell=>cell.trim()));
 if(data.length>maxRows)throw Error('本批最多 '+maxRows+' 个非空数据行，请先拆分文件');
 if(!data.length)throw Error('没有可导入的数据行');
 const out:string[]=[];
 for(const {row,line} of data){
  const cells=[...required.map(i=>row[i]||''),mapping.example>=0?row[mapping.example]||'':''];
  if(cells.some(cell=>/[\t\r\n]/u.test(cell)))throw Error('第 '+line+' 行含有制表符或换行的单元格，请先整理为单行文本');
  out.push(cells.join('\t'));
 }
 return out.join('\n');
}
