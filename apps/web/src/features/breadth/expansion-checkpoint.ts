export type Identity={id:string;kind:string;senseFingerprint?:string;fingerprint?:string;version?:number};
export const expansionCheckpointKey='lingolife.expansion.checkpoint.v1';
export function restoreExpansion<T extends Identity>(saved:Identity[],fresh:T[]){
 const map=new Map(fresh.map(x=>[x.id,x]));
 return saved.flatMap(old=>{const row=map.get(old.id);return row&&old.kind===row.kind&&old.senseFingerprint===row.senseFingerprint&&old.fingerprint===row.fingerprint&&old.version===row.version?[row]:[]});
}

export type ExpansionKind='sense'|'collocation'|'phrase';
export type ExpansionRequest={id:string;action:'known'|'later'};
export type ExpansionCheckpoint={version:1;kind:ExpansionKind;category:string;multiOnly:boolean;knownOnly?:boolean;snapshotId:string;band:number;size:number;rows:Identity[];total:number;confirmed:number;promoted:number;skipped:number;deferred:number;requests:[string,ExpansionRequest][]};
const object=(x:unknown):x is Record<string,unknown>=>!!x&&typeof x==='object'&&!Array.isArray(x);
const key=(x:unknown):x is string=>typeof x==='string'&&/^[a-zA-Z0-9_-]{1,200}$/.test(x);
const fingerprint=(x:unknown):x is string=>typeof x==='string'&&x.length>0&&x.length<=200;
const integer=(x:unknown):x is number=>typeof x==='number'&&Number.isSafeInteger(x)&&x>=0;
const uuid=(x:unknown):x is string=>typeof x==='string'&&/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(x);
export function parseExpansionCheckpoint(raw:string):ExpansionCheckpoint|null{
 try{
  const v:unknown=JSON.parse(raw);
  if(!object(v)||v.version!==1||!(v.kind==='sense'||v.kind==='collocation'||v.kind==='phrase')||typeof v.category!=='string'||!['all','collocation','fixed','phrasal','pattern'].includes(v.category)||typeof v.multiOnly!=='boolean'||typeof v.snapshotId!=='string'||(v.snapshotId!==''&&!key(v.snapshotId))||!integer(v.band)||v.band<1||v.band>10||!integer(v.size)||![20,30,50,100].includes(v.size))return null;
  if(v.knownOnly!==undefined&&(typeof v.knownOnly!=='boolean'||v.knownOnly&&v.kind!=='sense'))return null;
  if(!Array.isArray(v.rows)||!v.rows.length||v.rows.length>100||!Array.isArray(v.requests))return null;
  const ids=new Set<string>();
  for(const row of v.rows){
   if(!object(row)||!key(row.id)||row.kind!==v.kind||ids.has(row.id))return null;
   if(v.kind==='phrase'&&(row.senseFingerprint!==undefined||row.fingerprint!==undefined||row.version!==undefined))return null;
   if(v.kind!=='phrase'&&!fingerprint(row.senseFingerprint))return null;
   if(v.kind==='sense'&&(row.fingerprint!==undefined||row.version!==undefined))return null;
   if(v.kind==='collocation'&&(!fingerprint(row.fingerprint)||!integer(row.version)))return null;
   ids.add(row.id);
  }
  const {total,confirmed,promoted,skipped,deferred}=v;
  if(!integer(total)||!integer(confirmed)||!integer(promoted)||!integer(skipped)||!integer(deferred)||promoted>confirmed||confirmed+skipped+deferred+ids.size>100||total<confirmed+skipped+deferred+ids.size)return null;
  const requested=new Set<string>(),tokens=new Set<string>();
  for(const entry of v.requests){
   if(!Array.isArray(entry)||entry.length!==2||!key(entry[0])||!ids.has(entry[0])||requested.has(entry[0])||!object(entry[1])||!uuid(entry[1].id)||tokens.has(entry[1].id)||!(entry[1].action==='known'||entry[1].action==='later'))return null;
   requested.add(entry[0]);tokens.add(entry[1].id);
  }
  return v as ExpansionCheckpoint;
 }catch{return null}
}
export function restoreExpansionCheckpoint<T extends Identity>(saved:ExpansionCheckpoint,fresh:T[]){
 const rows=restoreExpansion(saved.rows,fresh),ids=new Set(rows.map(x=>x.id));
 return {rows,requests:saved.requests.filter(([id])=>ids.has(id)),removed:saved.rows.length-rows.length};
}
