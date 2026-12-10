import {reviewStudioCandidate,readingCandidateIssues} from './studio-candidate.ts';
import {parseReadingIllustrations,type ReadingIllustration} from './studio-reading-illustrations.ts';
import {batchAssetId} from './studio-batch-archive.ts';
import {encodeStudioLibrary,upsertStudioAsset,type StudioLibrary,type CreationAsset} from './studio-library.ts';
export type SeriesImageReview={id:string;sourceKey:string;expectedContent:string;image:ReadingIllustration;replaceSrc?:string};
export function candidateImageSourceKey(asset:CreationAsset){
 if(asset.mode!=='reading')return null;
 const candidate=reviewStudioCandidate(asset.content,'reading',asset.level).candidate;
 return candidate&&!readingCandidateIssues(candidate).length?JSON.stringify([candidate.paragraphs,candidate.illustrations??[]]):null;
}
export function applySeriesImageBatch(library:StudioLibrary,reviews:readonly SeriesImageReview[],updatedAt:string):StudioLibrary{
 if(!reviews.length||reviews.length>32)throw Error('批量配图任务数量无效');
 const groups=new Map<string,SeriesImageReview[]>();
 for(const review of reviews){const group=groups.get(review.id)??[];group.push(review);groups.set(review.id,group)}
 let next=library;
 for(const [id,group] of groups){
  const asset=library.assets.find(a=>a.id===batchAssetId(id));
  if(!asset||asset.mode!=='reading'||asset.sessionId!=='batch-session:'+id||asset.turnIndex!==1)throw Error('候选未归档或身份不一致：'+id);
  const sourceKey=candidateImageSourceKey(asset);
  if(!sourceKey||group.some(r=>r.expectedContent!==asset.content||r.sourceKey!==sourceKey))throw Error('候选正文或配图已变化，请重新核查：'+asset.title);
  const c=reviewStudioCandidate(asset.content,'reading',asset.level).candidate!;
  const existing=c.illustrations??[],slots=new Set<number>();
  for(const review of group){
   if(slots.has(review.image.paragraph))throw Error('重复配图位置：'+asset.title);slots.add(review.image.paragraph);
   const prior=existing.find(i=>i.paragraph===review.image.paragraph);
   if(review.replaceSrc!==undefined?prior?.src!==review.replaceSrc||review.image.src===review.replaceSrc:!!prior)throw Error('配图位置或原素材已改变：'+asset.title);
  }
  const retained=existing.filter(i=>!slots.has(i.paragraph));
  const illustrations=parseReadingIllustrations([...retained,...group.map(r=>r.image)],c.paragraphs!.length);
  const paths=new Set(retained.map(i=>i.src));
  for(const review of group){if(paths.has(review.image.src))throw Error('同章节图片重复：'+asset.title);paths.add(review.image.src)}
  // Preserve unknown fields and exact text in the stored candidate JSON.
  const clean=asset.content.trim().replace(/^\x60\x60\x60(?:json)?\s*\n([\s\S]*?)\n\x60\x60\x60$/i,'$1');
  const content=JSON.stringify({...JSON.parse(clean),illustrations});
  if(!reviewStudioCandidate(content,'reading',asset.level).candidate)throw Error('更新后候选超限或格式无效：'+asset.title);
  next=upsertStudioAsset(next,{...asset,content,updatedAt});
 }
 encodeStudioLibrary(next);return next;
}

// Overlay only additions from a compatible local candidate; preserve official evidence separately.
export function overlayLocalImageRows(rows:readonly import('./studio-series-canon-rules.ts').CanonAuditRow[],assets:readonly CreationAsset[],missingPaths:readonly string[]=[]){
 const missing=new Set(missingPaths);
 return rows.map(row=>{
  const asset=assets.find(a=>a.id===batchAssetId(row.id));
  if(!asset||!row.sourceKey||asset.sessionId!=='batch-session:'+row.id||asset.turnIndex!==1)return row;
  const key=candidateImageSourceKey(asset);if(!key||key===row.sourceKey)return row;
  const [body,images]=JSON.parse(key) as [string[],ReadingIllustration[]];
  const [priorBody]=JSON.parse(row.sourceKey) as [string[],ReadingIllustration[]];
  if(JSON.stringify(body)!==JSON.stringify(priorBody)||!row.images.every(i=>images.some(j=>JSON.stringify(i)===JSON.stringify(j)||missing.has(i.src)&&j.paragraph===i.paragraph&&!missing.has(j.src))))return row;
  return {...row,sourceKey:key,images};
 });
}
