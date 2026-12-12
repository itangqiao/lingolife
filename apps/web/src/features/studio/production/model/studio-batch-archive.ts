import {upsertStudioSession,upsertStudioAsset,encodeStudioLibrary,type StudioLibrary,type CreationMode,type CreationLevel,type CreationProvider} from '../../catalog/model/studio-library.ts';
export type BatchResult={id:string;title:string;prompt:string;result:string;mode:CreationMode;level:CreationLevel;provider:CreationProvider;completedAt:string};
export function batchAssetId(id:string){return 'batch-asset:'+id}
export function archiveBatchResult(library:StudioLibrary,task:BatchResult):StudioLibrary{
 const id=batchAssetId(task.id),sessionId='batch-session:'+task.id;
 const asset=library.assets.find(a=>a.id===id),session=library.sessions.find(s=>s.id===sessionId);
 if(asset){
  if(asset.sessionId!==sessionId||asset.turnIndex!==1||asset.mode!==task.mode||asset.level!==task.level)throw Error('候选身份冲突');
  return library; // Retain independently revised content.
 }
 const next=session?library:upsertStudioSession(library,{id:sessionId,mode:task.mode,level:task.level,provider:task.provider,turns:[{role:'user',content:task.prompt},{role:'assistant',content:task.result}],draft:'',updatedAt:task.completedAt});
 if(session&&(session.mode!==task.mode||session.level!==task.level||session.provider!==task.provider||session.turns[0]?.content!==task.prompt||session.turns[1]?.content!==task.result))throw Error('原始生成会话存在冲突');
 const saved=upsertStudioAsset(next,{id,sessionId,turnIndex:1,mode:task.mode,level:task.level,title:task.title,content:task.result,updatedAt:task.completedAt});
 encodeStudioLibrary(saved);return saved;
}

/** Archive once and use the saved revision, preserving the original generation session. */
export function prepareHistoricalCardReview(library:StudioLibrary,task:BatchResult){
 if(task.mode!=='cards'||!task.result.trim())throw Error('仅支持已生成的词卡候选');
 const next=archiveBatchResult(library,task);
 const asset=next.assets.find(a=>a.id===batchAssetId(task.id));
 if(!asset||!asset.content.trim())throw Error('候选正文为空，请先编辑并保存');
 return {library:next,content:asset.content,revised:asset.content!==task.result};
}
