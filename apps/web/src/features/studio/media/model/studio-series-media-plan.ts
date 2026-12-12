import {recommendReadingImages} from '../../reading/model/studio-reading-recommendations.ts';
import { safeIllustrationPath } from '../../../../shared/learning/reading/illustrations.ts';
import type {CanonAuditRow,SeriesMediaCheck} from '../../reading/model/studio-series-canon-rules.ts';
import {seriesImageTasks} from '../../reading/model/studio-series-canon-rules.ts';
type Media={path:string;tags?:readonly string[];note?:string};
type Metadata=ReadonlyMap<string,{tags?:readonly string[];note?:string}>;
type Rank=ReturnType<typeof recommendReadingImages>[number];
// The shared ranker accepts metadata after the tag-matching feature lands.
const rank:(paths:readonly string[],context:string,title:string,used:readonly string[],metadata:Metadata)=>Rank[]=recommendReadingImages;
export function planSeriesMedia(rows:readonly CanonAuditRow[],checks:readonly SeriesMediaCheck[],media:readonly Media[],referencePaths:readonly string[]=[]){
 const invalid=new Set(checks.filter(c=>!c.ok).map(c=>c.path));
 const used=[...new Set([...rows.flatMap(r=>(r.images??[]).map(i=>i.src)),...referencePaths])];
 const paths=[...new Set(media.map(m=>m.path).filter(p=>safeIllustrationPath(p)&&!invalid.has(p)))];
 const metadata=new Map(media.map(m=>[m.path,m]));
 const pending=seriesImageTasks(rows,checks).slice().sort((a,b)=>a.ordinal-b.ordinal||a.slot-b.slot);
 const result:(typeof pending[number]&{suggestion:Rank|null})[]=[];
 // Allocate strongest matches first, recomputing after each reservation.
 while(pending.length){
  const candidates=pending.map((task,index)=>({task,index,match:rank(paths,task.context??'',task.slot===0?task.title:'',used,metadata)[0]??null}));
  candidates.sort((a,b)=>(b.match?.score??0)-(a.match?.score??0)||a.task.ordinal-b.task.ordinal||a.task.slot-b.task.slot);
  const next=candidates[0];pending.splice(next.index,1);
  if(next.match)used.push(next.match.path);
  result.push({...next.task,suggestion:next.match});
 }
 return result.sort((a,b)=>a.ordinal-b.ordinal||a.slot-b.slot);
}
