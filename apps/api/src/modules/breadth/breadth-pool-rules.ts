import type {ReadingEvidence} from './breadth-reading-evidence';
import type {RetentionSignals} from './breadth-retention';
import type {RecallEvidence} from '../../shared/recall-evidence';
export type PoolWord={id:string;text:string;mastery:string;meaning:string;dueAt:Date|null;rank:number|null;lookups:number;pendingSenses:number;pendingCollocations:number;retention?:RetentionSignals;reading?:ReadingEvidence;recall?:RecallEvidence};
export function poolCandidates<T extends PoolWord>(words:T[],handled:ReadonlySet<string>,now:Date){
 const rows=words.flatMap(w=>{
  const isNew=w.mastery==='NEW',depth=w.pendingSenses+w.pendingCollocations>0;
  const relevant=w.lookups>0||isNew&&(w.rank!==null||w.dueAt!==null||(w.reading?.documents??0)>0)||depth||w.retention?.flagged||(w.recall?.days??0)>0;
  if(!relevant)return [];
  if(!isNew&&!depth&&w.lookups===0&&!w.retention?.flagged&&!(w.recall?.days??0))return [];
  const state=!isNew?depth?'depth':'known':!w.meaning.trim()?'missing':w.dueAt&&w.dueAt>now?'cooling':handled.has(w.id)?'handled':w.dueAt?'due':'ready';
  return [{...w,state}];
 });
 const priority:Record<string,number>={due:0,ready:1,depth:2,missing:3,cooling:4,handled:5,known:6};
 return rows.sort((a,b)=>priority[a.state]-priority[b.state]||Number(!!b.retention?.returnedNew)-Number(!!a.retention?.returnedNew)||Number(!!b.retention?.repeatDefer)-Number(!!a.retention?.repeatDefer)||Number(!!b.recall?.flagged)-Number(!!a.recall?.flagged)||b.lookups-a.lookups||(b.reading?.documents??0)-(a.reading?.documents??0)||(b.reading?.positions??0)-(a.reading?.positions??0)||(a.rank??Infinity)-(b.rank??Infinity)||a.text.localeCompare(b.text)||a.id.localeCompare(b.id));
}

export function readingRelated(word:Pick<PoolWord,'lookups'|'reading'>){return word.lookups>0||(word.reading?.documents??0)>0}
export function readingPoolBatch<T extends Pick<PoolWord,'id'|'lookups'|'reading'>&{state:string}>(rows:readonly T[],left:number){
 const eligible=rows.filter(w=>(w.state==='ready'||w.state==='due')&&readingRelated(w));
 return {eligible:eligible.length,rows:eligible.slice(0,Math.max(0,Math.min(100,Math.floor(left))))};
}
