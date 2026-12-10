import {recommendReadingImages} from './studio-reading-recommendations.ts';
import type {CanonAuditRow,buildSeriesImageQueue} from './studio-series-canon-rules.ts';
type Task=ReturnType<typeof buildSeriesImageQueue>[number];
export function recommendSeriesQueue(tasks:readonly Task[],rows:readonly CanonAuditRow[],paths:readonly string[],metadata:ReadonlyMap<string,{tags?:readonly string[];note?:string}>=new Map()){
 const used=[...new Set(rows.flatMap(r=>(r.images??[]).map(i=>i.src)))];
 // Allocate distinct suggestions across the whole course, strongest scene match first.
 const remaining=[...tasks],result=new Map<string,ReturnType<typeof recommendReadingImages>[number]>();
 while(remaining.length){
  const candidates=remaining.flatMap(task=>{
   const match=recommendReadingImages(paths,task.context??'',task.slot===0?task.title:'',used,metadata)[0];
   return match?[{task,match}]:[];
  }).sort((a,b)=>b.match.score-a.match.score||a.task.ordinal-b.task.ordinal||a.task.slot-b.task.slot);
  const best=candidates[0];if(!best)break;
  result.set(best.task.id+':'+best.task.slot,best.match);used.push(best.match.path);
  remaining.splice(remaining.indexOf(best.task),1);
 }
 return result;
}
