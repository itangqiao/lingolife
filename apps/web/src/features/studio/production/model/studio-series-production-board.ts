import {chapterReviewSummary,type VisualReviewEntry} from '../../media/model/studio-visual-review-state.ts';
import type {CanonAuditRow,SeriesMediaCheck} from '../../reading/model/studio-series-canon-rules.ts';
export type ProductionStage='generation'|'blocked'|'images'|'review'|'published';
type LocalRow=CanonAuditRow&{localState:'server'|'unarchived'|'conflict'|'local'};
export const productionStages=[{id:'generation',label:'待生成 / 生成中'},{id:'blocked',label:'待处理'},{id:'images',label:'待补图'},{id:'review',label:'待审核出版'},{id:'published',label:'已出版且配图可用'}] as const;
export function buildSeriesProductionBoard(rows:readonly LocalRow[],checks:readonly SeriesMediaCheck[],checksReady:boolean,reviews:readonly VisualReviewEntry[]=[]){
 const byPath=new Map(checks.map(c=>[c.path,c.ok]));
 const entries=rows.slice().sort((a,b)=>a.ordinal-b.ordinal).map(row=>{
  let stage:ProductionStage,reason:string;
  const missing=row.images.filter(i=>byPath.get(i.src)===false).length;
  const unknown=row.images.filter(i=>!byPath.has(i.src)).length;
  if(row.localState==='conflict'){stage='blocked';reason='本机候选与原始正文冲突'}
  else if(row.source==='unavailable'){if(row.status==='pending'||row.status==='running'){stage='generation';reason=row.status==='running'?'正在生成正文':'等待生成正文'}else{stage='blocked';reason='正文证据缺失或生成失败'}}
  else if(!row.images.length){stage='images';reason='缺少章节配图'}
  else if(missing){stage='images';reason=missing+' 张图片不可用'}
  else if(!checksReady||unknown){stage='blocked';reason='等待素材核查'}
  else if(row.source==='published'){stage='published';reason='正式阅读材料已出版，图片文件核查通过'}
  else if(row.localState==='unarchived'){stage='blocked';reason='请先归档候选'}
  else {stage='review';reason='候选配图可用，待人工审核及出版'}
  const visual=chapterReviewSummary(reviews,row);if(visual.revision&&stage!=='blocked'&&stage!=='generation'){stage='review';reason=visual.revision+' 张图片待人工修订'}
  return {...row,stage,reason,missing,unknown,visual};
 });
 return {total:entries.length,groups:productionStages.map(s=>({...s,entries:entries.filter(r=>r.stage===s.id)}))};
}
