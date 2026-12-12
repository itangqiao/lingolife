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

export function parseSnapshotRequest(raw:unknown){
 if(!raw||typeof raw!=='object'||Array.isArray(raw))throw Error('快照请求无效');
 const input=raw as {expectedVersion?:unknown;library?:unknown};
 if(typeof input.expectedVersion!=='number'||!Number.isSafeInteger(input.expectedVersion)||input.expectedVersion<0||input.expectedVersion>=2147483647)throw Error('需要有效的原版本号');
 if(!input.library||typeof input.library!=='object')throw Error('需要完整资料库');
 const lib=decodeStudioLibrary(JSON.stringify(input.library));
 // Only known fields are persisted. Keep the ordered turns and original IDs.
 const clean:StudioLibrary={version:1,sessions:lib.sessions.map(s=>({id:s.id,mode:s.mode,level:s.level,provider:s.provider,turns:s.turns.map(t=>({role:t.role,content:t.content})),draft:s.draft,updatedAt:s.updatedAt})),assets:lib.assets.map(a=>({id:a.id,sessionId:a.sessionId,turnIndex:a.turnIndex,mode:a.mode,level:a.level,title:a.title,content:a.content,updatedAt:a.updatedAt}))};
 return {expectedVersion:input.expectedVersion,payload:encodeStudioLibrary(clean)};
}
export function assertSnapshotVersion(expected:number,actual:number){
 if(expected!==actual)throw Error('数据库资料库版本已变化，请重新读取并合并');
}
