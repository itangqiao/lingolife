export const studioLibraryKey='lingolife:studio-library:v1';
export const libraryModes=['cards','reading','exercise','story'] as const;
export const libraryLevels=['A1','A2','B1','B2','C1','C2'] as const;
export type CreationMode=typeof libraryModes[number];
export type CreationLevel=typeof libraryLevels[number];
export type CreationProvider='codex'|'api';
export type CreationTurn={role:'user'|'assistant';content:string};
export type CreationSession={id:string;mode:CreationMode;level:CreationLevel;provider:CreationProvider;turns:CreationTurn[];draft:string;updatedAt:string};
export type CreationAsset={id:string;sessionId:string;turnIndex:number;mode:CreationMode;level:CreationLevel;title:string;content:string;updatedAt:string};
export type StudioLibrary={version:1;sessions:CreationSession[];assets:CreationAsset[]};
export const sessionLimit=50,assetLimit=100;
export function emptyStudioLibrary():StudioLibrary{return {version:1,sessions:[],assets:[]}}
const isText=(x:unknown,max:number,nonempty=false):x is string=>typeof x==='string'&&x.length<=max&&(!nonempty||!!x.trim());
const isTime=(x:unknown):x is string=>typeof x==='string'&&Number.isFinite(Date.parse(x));
const validMode=(x:unknown):x is CreationMode=>libraryModes.includes(x as CreationMode);
const validLevel=(x:unknown):x is CreationLevel=>libraryLevels.includes(x as CreationLevel);
function validSession(s:CreationSession){
 return !!s&&isText(s.id,100,true)&&validMode(s.mode)&&validLevel(s.level)&&['codex','api'].includes(s.provider)&&isTime(s.updatedAt)&&isText(s.draft,3000)&&Array.isArray(s.turns)&&s.turns.length<=10&&s.turns.length%2===0&&s.turns.every((t,i)=>!!t&&t.role===(i%2?'assistant':'user')&&isText(t.content,i%2?12000:3000,true))&&(!!s.draft.trim()||s.turns.length>0);
}
function validAsset(a:CreationAsset){
 return !!a&&isText(a.id,100,true)&&isText(a.sessionId,100,true)&&Number.isInteger(a.turnIndex)&&a.turnIndex>=1&&a.turnIndex<10&&a.turnIndex%2===1&&validMode(a.mode)&&validLevel(a.level)&&isText(a.title,120,true)&&isText(a.content,12000,true)&&isTime(a.updatedAt);
}
export function decodeStudioLibrary(raw:string|null):StudioLibrary{
 if(raw===null)return emptyStudioLibrary();
 const lib=JSON.parse(raw) as StudioLibrary;
 if(!lib||lib.version!==1||!Array.isArray(lib.sessions)||!Array.isArray(lib.assets)||lib.sessions.length>sessionLimit||lib.assets.length>assetLimit||!lib.sessions.every(validSession)||!lib.assets.every(validAsset)||new Set(lib.sessions.map(s=>s.id)).size!==lib.sessions.length||new Set(lib.assets.map(a=>a.id)).size!==lib.assets.length||new Set(lib.assets.map(a=>JSON.stringify([a.sessionId,a.turnIndex]))).size!==lib.assets.length)throw Error('创作资料库格式无效，请保留原缓存');
 return lib;
}
export function encodeStudioLibrary(lib:StudioLibrary){
 const raw=JSON.stringify(lib);
 if(raw.length>2_000_000)throw Error('创作资料库容量已满，请先导出并整理历史内容');
 decodeStudioLibrary(raw);return raw;
}
export function upsertStudioSession(lib:StudioLibrary,session:CreationSession,expectedKey:string|null=null):StudioLibrary{
 if(!validSession(session))throw Error('当前创作内容无效或为空');
 const previous=lib.sessions.find(s=>s.id===session.id);
 if((previous?sessionContentKey(previous):null)!==expectedKey)throw Error('此会话已在其他页面修改或删除。请另存副本，避免覆盖记录。');
 const sessions=[session,...lib.sessions.filter(s=>s.id!==session.id)];
 if(sessions.length>sessionLimit)throw Error('最多保存 50 个创作会话，请先整理历史记录');
 return {...lib,sessions};
}
export function upsertStudioAsset(lib:StudioLibrary,asset:CreationAsset):StudioLibrary{
 if(!validAsset(asset))throw Error('候选标题或内容无效');
 const previous=lib.assets.find(a=>a.id===asset.id);
 if(previous&&(previous.sessionId!==asset.sessionId||previous.turnIndex!==asset.turnIndex||previous.mode!==asset.mode||previous.level!==asset.level))throw Error('候选来源不可修改');
 if(lib.assets.some(a=>a.id!==asset.id&&a.sessionId===asset.sessionId&&a.turnIndex===asset.turnIndex))throw Error('此回复已收藏，请编辑原候选');
 const assets=[asset,...lib.assets.filter(a=>a.id!==asset.id)];
 if(assets.length>assetLimit)throw Error('最多保存 100 个候选资产，请先整理资料库');
 return {...lib,assets};
}
export function filterStudioLibrary(lib:StudioLibrary,query:string,mode:CreationMode|'all',level:CreationLevel|'all'){
 const q=query.trim().toLowerCase();
 const matches=(item:{mode:CreationMode;level:CreationLevel})=>(mode==='all'||item.mode===mode)&&(level==='all'||item.level===level);
 const order=<T extends {updatedAt:string;id:string}>(a:T,b:T)=>Date.parse(b.updatedAt)-Date.parse(a.updatedAt)||a.id.localeCompare(b.id);
 return {
  sessions:lib.sessions.filter(s=>matches(s)&&[s.draft,...s.turns.map(t=>t.content)].some(text=>text.toLowerCase().includes(q))).slice().sort(order),
  assets:lib.assets.filter(a=>matches(a)&&[a.title,a.content].some(text=>text.toLowerCase().includes(q))).slice().sort(order)
 };
}
export function studioSessionTitle(session:CreationSession){return (session.turns[0]?.content||session.draft).trim().replace(/\s+/gu,' ').slice(0,70)||'未命名创作'}
export function sessionContentKey(session:Pick<CreationSession,'mode'|'level'|'provider'|'turns'|'draft'>){return JSON.stringify([session.mode,session.level,session.provider,session.turns.map(turn=>[turn.role,turn.content]),session.draft])}

/** Merge by stable identity; divergent copies must be resolved deliberately. */
export function mergeStudioLibraries(current:StudioLibrary,incoming:StudioLibrary):StudioLibrary{
 const sessions=new Map(current.sessions.map(s=>[s.id,s]));
 const assets=new Map(current.assets.map(a=>[a.id,a]));
 const origins=new Map(current.assets.map(a=>[JSON.stringify([a.sessionId,a.turnIndex]),a.id]));
 const assetKey=(a:CreationAsset)=>JSON.stringify([a.sessionId,a.turnIndex,a.mode,a.level,a.title,a.content]);
 for(const session of incoming.sessions){
  const previous=sessions.get(session.id);
  if(previous&&sessionContentKey(previous)!==sessionContentKey(session))throw Error('会话内容冲突：'+studioSessionTitle(session));
  if(!previous)sessions.set(session.id,session);
 }
 for(const asset of incoming.assets){
  const previous=assets.get(asset.id),origin=JSON.stringify([asset.sessionId,asset.turnIndex]);
  if(previous&&assetKey(previous)!==assetKey(asset)||origins.has(origin)&&origins.get(origin)!==asset.id)throw Error('候选资产冲突：'+asset.title);
  if(!previous){assets.set(asset.id,asset);origins.set(origin,asset.id)}
 }
 const merged:StudioLibrary={version:1,sessions:[...sessions.values()],assets:[...assets.values()]};
 encodeStudioLibrary(merged);return merged;
}
