import {reviewStudioCandidate,readingCandidateIssues} from '../../model/studio-candidate.ts';
import type {CreationAsset} from '../../catalog/model/studio-library.ts';
import type {CanonAuditRow} from '../../reading/model/studio-series-canon-rules.ts';
export function syncSeriesCandidateImages(rows:readonly CanonAuditRow[],assets:readonly CreationAsset[]){
 return rows.map(row=>{
  if(row.source!=='original')return {...row,localState:'server' as const};
  const asset=assets.find(a=>a.id==='batch-asset:'+row.id);
  if(!asset)return {...row,localState:'unarchived' as const};
  if(asset.mode!=='reading'||asset.sessionId!=='batch-session:'+row.id||asset.turnIndex!==1)return {...row,localState:'conflict' as const};
  const c=reviewStudioCandidate(asset.content,'reading',asset.level).candidate;
  if(!c||readingCandidateIssues(c).length||JSON.stringify(c.paragraphs)!==row.bodySnapshot)return {...row,localState:'conflict' as const};
  return {...row,images:c.illustrations??[],localState:'local' as const};
 });
}
