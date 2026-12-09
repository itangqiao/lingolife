import {upsertStudioSession,upsertStudioAsset,encodeStudioLibrary,type StudioLibrary,type CreationMode,type CreationLevel,type CreationProvider} from './studio-library.ts';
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
