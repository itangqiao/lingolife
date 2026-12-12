export type QualityRow={index:number;wordId:string;issues:readonly {code:string;message:string}[]};
export const qualityFilters=[
 {value:'all',label:'全部'},
 {value:'flagged',label:'有提示'},
 {value:'clean',label:'无提示'},
 {value:'duplicates',label:'已有或归档重复'},
 {value:'near-duplicate',label:'疑似重复'},
 {value:'gloss-group',label:'多组释义'},
 {value:'missing-example',label:'缺例句'},
 {value:'example-format',label:'例句格式'}
] as const;
export type QualityFilter=typeof qualityFilters[number]['value'];
export function filterQualityRows<T extends QualityRow>(rows:readonly T[],filter:QualityFilter):T[]{
 return rows.filter(row=>{
  if(filter==='all')return true;
  if(filter==='flagged')return row.issues.length>0;
  if(filter==='clean')return row.issues.length===0;
  if(filter==='duplicates')return row.issues.some(issue=>issue.code==='existing'||issue.code==='archived');
  return row.issues.some(issue=>issue.code===filter);
 });
}
