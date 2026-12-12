import {reviewStudioCandidate,readingCandidateIssues} from '../../model/studio-candidate.ts';
import { parseReadingIllustrations, type ReadingIllustration } from '../../../../shared/learning/reading/illustrations.ts';
import {upsertStudioAsset,encodeStudioLibrary,type StudioLibrary} from '../../catalog/model/studio-library.ts';
import type {CanonAuditRow,SeriesMediaCheck} from '../../reading/model/studio-series-canon-rules.ts';
export type SeriesImagePick={id:string;image:ReadingIllustration};
export type SeriesImageBatch={rows:CanonAuditRow[];checks:SeriesMediaCheck[];picks:SeriesImagePick[]};
export function applySeriesImageBatch(library:StudioLibrary,batch:SeriesImageBatch,updatedAt:string){
 if(!batch.picks.length||batch.picks.length>32)throw Error('请选择1–32张配图');
 const failed=new Set(batch.checks.filter(c=>!c.ok).map(c=>c.path));
 const reserved=new Set(batch.rows.flatMap(r=>r.images.map(i=>i.src)));
 const groups=new Map<string,ReadingIllustration[]>();
 for(const pick of batch.picks){
  const row=batch.rows.find(r=>r.id===pick.id);
  if(!row||row.source!=='original'||!row.bodySnapshot)throw Error('仅支持已归档且未出版的原始候选，请逐篇处理其他章节');
  if(reserved.has(pick.image.src)||failed.has(pick.image.src))throw Error('素材重复或不可用');
  reserved.add(pick.image.src);
  const group=groups.get(pick.id)??[];
  if(group.some(i=>i.paragraph===pick.image.paragraph))throw Error('插图位置重复');
  group.push(pick.image);groups.set(pick.id,group);
 }
 let next=library;
 for(const [id,images] of groups){
  const asset=library.assets.find(a=>a.id==='batch-asset:'+id),row=batch.rows.find(r=>r.id===id)!;
  if(!asset||asset.mode!=='reading'||asset.sessionId!=='batch-session:'+id||asset.turnIndex!==1)throw Error('请先归档阅读候选');
  const candidate=reviewStudioCandidate(asset.content,'reading',asset.level).candidate;
  if(!candidate||readingCandidateIssues(candidate).length||JSON.stringify(candidate.paragraphs)!==row.bodySnapshot||JSON.stringify(candidate.illustrations??[])!==JSON.stringify(row.images))throw Error('候选正文或配图已修改，请逐篇核查');
  const current=candidate.illustrations??[];
  for(const image of images){
   const prior=current.find(i=>i.paragraph===image.paragraph);
   if(prior&&!failed.has(prior.src))throw Error('已有有效配图，请保留');
  }
  const merged=parseReadingIllustrations([...current.filter(i=>!images.some(n=>n.paragraph===i.paragraph)),...images],candidate.paragraphs!.length);
  const raw=JSON.parse(asset.content.trim().replace(/^\x60\x60\x60(?:json)?\s*\n([\s\S]*?)\n\x60\x60\x60$/i,'$1'));
  const content=JSON.stringify({...raw,illustrations:merged});
  if(!reviewStudioCandidate(content,'reading',asset.level).candidate)throw Error('修改后的候选无效');
  next=upsertStudioAsset(next,{...asset,content,updatedAt});
 }
 encodeStudioLibrary(next);return next;
}
