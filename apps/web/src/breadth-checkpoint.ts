export const BREADTH_CHECKPOINT_KEY='lingolife.breadth.checkpoint.v1';
export type Action='known'|'later';
export type Pending={id:string;action:Action};
export type Rank={rank:number;perMillion:number};
export type Checkpoint={version:1;ids:string[];skipped:string[];decisions:Record<string,Action>;pending:Record<string,Pending>;ranks:Record<string,Rank>;size:number;scope:string;snapshotId:string;band:number;crossBand:boolean;mode:'continuous'|'list';revealMode:'visible'|'recall'};
const action=(x:unknown):x is Action=>x==='known'||x==='later';
const object=(x:unknown):x is Record<string,unknown>=>!!x&&typeof x==='object'&&!Array.isArray(x);
const id=(x:unknown):x is string=>typeof x==='string'&&/^[a-zA-Z0-9_-]{1,128}$/.test(x);
export function parseCheckpoint(raw:string|null):Checkpoint|null{
 if(!raw)return null;
 try{
  const v:unknown=JSON.parse(raw);
  if(!object(v)||v.version!==1||!Array.isArray(v.ids)||!v.ids.length||v.ids.length>100||!v.ids.every(id)||new Set(v.ids).size!==v.ids.length)return null;
  if(![30,50,75,100].includes(Number(v.size))||typeof v.size!=='number'||typeof v.scope!=='string'||v.scope.length>160||typeof v.snapshotId!=='string'||(v.snapshotId!==''&&!id(v.snapshotId))||typeof v.band!=='number'||!Number.isInteger(v.band)||v.band<1||v.band>10||typeof v.crossBand!=='boolean'||(v.mode!=='continuous'&&v.mode!=='list')||(v.revealMode!=='visible'&&v.revealMode!=='recall'))return null;
  if(!object(v.decisions)||!object(v.pending)||!object(v.ranks))return null;
  const ids=new Set(v.ids);
  if(!Array.isArray(v.skipped)||!v.skipped.every(k=>id(k)&&ids.has(k)&&!Object.hasOwn(v.decisions as object,k)&&!Object.hasOwn(v.pending as object,k))||new Set(v.skipped).size!==v.skipped.length)return null;
  for(const [k,a] of Object.entries(v.decisions))if(!ids.has(k)||!action(a))return null;
  for(const [k,p] of Object.entries(v.pending))if(!ids.has(k)||Object.hasOwn(v.decisions,k)||!object(p)||!action(p.action)||typeof p.id!=='string'||!/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(p.id))return null;
  for(const [k,p] of Object.entries(v.ranks))if(!ids.has(k)||!object(p)||typeof p.rank!=='number'||!Number.isInteger(p.rank)||p.rank<1||p.rank>10000||typeof p.perMillion!=='number'||!Number.isFinite(p.perMillion)||p.perMillion<0)return null;
  return v as Checkpoint;
 }catch{return null}
}
export function restoreRows<T extends {id:string;mastery:string;meaning:string}>(checkpoint:Checkpoint,words:T[],cooling:Set<string>){
 const index=new Map(words.map(w=>[w.id,w]));
 const rows:T[]=[],skipped:string[]=[...checkpoint.skipped];
 const excluded=new Set(checkpoint.skipped);
 for(const key of checkpoint.ids){
  if(Object.hasOwn(checkpoint.decisions,key)||excluded.has(key))continue;
  const word=index.get(key);
  if(word&&(Object.hasOwn(checkpoint.pending,key)||(word.mastery==='NEW'&&word.meaning.trim()&&!cooling.has(key))))rows.push(word);
  else skipped.push(key);
 }
 return {rows,skipped};
}
export function appendUnique<T extends {id:string}>(current:T[],incoming:T[],limit:number){
 const result=[...current],seen=new Set(current.map(w=>w.id));
 for(const w of incoming){if(result.length>=limit)break;if(!seen.has(w.id)){seen.add(w.id);result.push(w)}}
 return result;
}
