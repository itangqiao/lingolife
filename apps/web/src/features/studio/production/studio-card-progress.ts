type CardTarget={id:string;text:string;part:string;meaning:string};
type CardTask={targets:readonly CardTarget[]|null;status:string;coverage:{kind?:string;rows:readonly {id:string;count:number}[];extra?:number;duplicates?:number;invalid?:number}|null};
export function cardPlanProgress(tasks:readonly CardTask[]){
 let planned=0,checked=0,usable=0,missing=0,ambiguous=0,extra=0,invalid=0;
 for(const task of tasks){
  planned+=task.targets?.length??0;
  if(task.status!=='succeeded'||task.coverage?.kind!=='cards')continue;
  checked+=task.targets?.length??0;
  const counts=new Map(task.coverage.rows.map(r=>[r.id,r.count]));
  for(const target of task.targets??[]){const n=counts.get(target.id)??0;if(n===1)usable++;else if(n===0)missing++;else ambiguous++;}
  extra+=task.coverage.extra??0;invalid+=task.coverage.invalid??0;
 }
 return {planned,checked,usable,missing,ambiguous,extra,invalid,unchecked:planned-checked};
}
export function missingCardBrief(task:CardTask){
 if(task.status!=='succeeded'||task.coverage?.kind!=='cards')return '';
 const counts=new Map(task.coverage.rows.map(r=>[r.id,r.count]));
 const missing=(task.targets??[]).filter(w=>counts.get(w.id)===0);
 if(!missing.length)return '';
 return '仅补充以下遗漏义项。保留指定词头、词性和释义，为每项提供自然英文例句。输出四列 TSV（单词、词性、释义、例句），每项一行。\n'+JSON.stringify(missing.map(w=>({word:w.text,part:w.part,meaning:w.meaning})));
}
