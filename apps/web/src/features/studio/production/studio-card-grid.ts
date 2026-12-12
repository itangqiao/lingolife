export type CardEntry=[string,string,string,string];
export const cardFieldLimits=[200,100,2000,4000] as const;
export const cardRowLimit=100,cardTextLimit=12000;
// Parse only literal TSV. Unknown lines and extra columns must remain in the source editor.
export function parseCardGrid(raw:string):CardEntry[]|null{
 if(raw.length>cardTextLimit)return null;
 if(!raw)return [];
 const lines=raw.replace(/^\uFEFF/u,'').split(/\r\n|\n|\r/u);
 if(lines.length>cardRowLimit)return null;
 const result:CardEntry[]=[];
 for(const line of lines){
  const fields=line.split('\t');
  if(fields.length<3||fields.length>4)return null;
  const row:CardEntry=[fields[0],fields[1],fields[2],fields[3]??''];
  if(row.some((value,i)=>value.length>cardFieldLimits[i]))return null;
  result.push(row);
 }
 return result;
}
export function serializeCardGrid(rows:readonly CardEntry[]):string{
 if(rows.length>cardRowLimit||rows.some(row=>row.some((value,i)=>/[\t\r\n]/u.test(value)||value.length>cardFieldLimits[i])))throw Error('词卡字段或行数超过限制');
 const raw=rows.map(row=>row.join('\t')).join('\n');
 if(raw.length>cardTextLimit)throw Error('候选超过 12000 字符');
 return raw;
}
export function completeCardRow(row:CardEntry){return row.slice(0,3).every(value=>!!value.trim())}
