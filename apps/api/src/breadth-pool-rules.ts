export type PoolWord={id:string;text:string;mastery:string;meaning:string;dueAt:Date|null;rank:number|null;lookups:number;pendingSenses:number;pendingCollocations:number};
export function poolCandidates<T extends PoolWord>(words:T[],handled:ReadonlySet<string>,now:Date){
 const rows=words.flatMap(w=>{
  const isNew=w.mastery==='NEW',depth=w.pendingSenses+w.pendingCollocations>0;
  const relevant=w.lookups>0||isNew&&(w.rank!==null||w.dueAt!==null)||depth;
  if(!relevant)return [];
  if(!isNew&&!depth&&w.lookups===0)return [];
  const state=!isNew?depth?'depth':'known':!w.meaning.trim()?'missing':w.dueAt&&w.dueAt>now?'cooling':handled.has(w.id)?'handled':w.dueAt?'due':'ready';
  return [{...w,state}];
 });
 const priority:Record<string,number>={due:0,ready:1,depth:2,missing:3,cooling:4,handled:5,known:6};
 return rows.sort((a,b)=>priority[a.state]-priority[b.state]||b.lookups-a.lookups||(a.rank??Infinity)-(b.rank??Infinity)||a.text.localeCompare(b.text)||a.id.localeCompare(b.id));
}
