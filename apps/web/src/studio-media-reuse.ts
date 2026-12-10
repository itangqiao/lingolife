import type {MediaRef,MediaRow} from './studio-media-types';
export function mediaContentKey(ref:MediaRef):string|null{
 if(ref.role==='character-reference')return ref.planId?'plan:'+ref.planId:null;
 if(ref.role==='reading-illustration')return ref.documentId?'reading:'+ref.documentId:null;
 if(ref.role==='cover')return ref.level?'season:'+ref.level:null;
 return ref.chapterId?'story:'+ref.chapterId:null;
}
export function summarizeMediaReferences(refs:readonly MediaRef[]){
 const keys=new Set<string>(),sources=new Set<string>();
 let publishedReferences=0,draftReferences=0,canonReferences=0;
 for(const r of refs){
  const key=mediaContentKey(r);if(key)keys.add(key);
  sources.add(r.role==='character-reference'?'canon':r.role==='reading-illustration'?'reading':'story');
  if(r.role==='character-reference')canonReferences++;
  else if(r.published)publishedReferences++;
  else if(r.revisionId)draftReferences++;
 }
 return {contentKeys:[...keys],contentCount:keys.size,sourceCount:sources.size,publishedReferences,draftReferences,canonReferences};
}
export function summarizeMediaReuse(rows:readonly MediaRow[],stats?:ReadonlyMap<string,ReturnType<typeof summarizeMediaReferences>>){
 let reused=0,crossSource=0,references=0;const missingContent=new Set<string>();
 for(const row of rows){
  const s=stats?.get(row.id)??summarizeMediaReferences(row.references);
  if(s.contentCount>1)reused++;if(s.sourceCount>1)crossSource++;
  references+=row.references.length;
  if(row.status==='missing')for(const key of s.contentKeys)missingContent.add(key);
 }
 return {reused,crossSource,references,missingContent:missingContent.size};
}
