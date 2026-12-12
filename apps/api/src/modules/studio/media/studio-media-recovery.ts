import {createHash} from 'node:crypto';
import {constants} from 'node:fs';
import {lstat,open,mkdir,readdir,writeFile} from 'node:fs/promises';
import {join,resolve} from 'node:path';
import {generatedObjectKey,type GeneratedS3} from './studio-generated-s3';

const LIMIT=12*1024*1024;
const MAX_FILES=10000;
const PREFIX='/media/story/';
type Entry={path:string;bytes:number;sha256:string};
type Manifest={version:1;entries:Entry[]};
type Store=Pick<GeneratedS3,'get'|'putGenerated'|'list'|'ready'>;
function digest(bytes:Buffer){return createHash('sha256').update(bytes).digest('hex')}
function key(path:string){const k=generatedObjectKey(path);if(!k)throw Error('Unsupported generated path: '+path);return k}
function entry(path:string,bytes:Buffer):Entry{
 key(path);
 if(bytes.length<8||bytes.length>LIMIT||!bytes.subarray(0,8).equals(Buffer.from([137,80,78,71,13,10,26,10])))throw Error('Invalid PNG: '+path);
 return {path,bytes:bytes.length,sha256:digest(bytes)};
}
async function directory(path:string){const stat=await lstat(path);if(!stat.isDirectory()||stat.isSymbolicLink())throw Error('Unsafe directory: '+path)}
async function stableRead(root:string,path:string){
 const k=key(path);
 await directory(root);await directory(join(root,'generated'));
 const file=join(root,k),handle=await open(file,constants.O_RDONLY|constants.O_NOFOLLOW);
 try{
  const before=await handle.stat();
  if(!before.isFile()||before.size<8||before.size>LIMIT)throw Error('Invalid file size: '+path);
  const bytes=Buffer.alloc(before.size);let at=0;
  while(at<bytes.length){const r=await handle.read(bytes,at,bytes.length-at,at);if(!r.bytesRead)throw Error('File changed: '+path);at+=r.bytesRead}
  const after=await handle.stat(),current=await lstat(file);
  if(!current.isFile()||current.isSymbolicLink()||current.dev!==before.dev||current.ino!==before.ino||after.size!==before.size||after.mtimeMs!==before.mtimeMs||after.ctimeMs!==before.ctimeMs||current.size!==after.size||current.mtimeMs!==after.mtimeMs||current.ctimeMs!==after.ctimeMs)throw Error('File changed: '+path);
  entry(path,bytes);return bytes;
 }finally{await handle.close()}
}
function checkedManifest(raw:unknown):Manifest{
 if(!raw||typeof raw!=='object')throw Error('Invalid manifest');
 const v=raw as Partial<Manifest>;
 if(v.version!==1||!Array.isArray(v.entries)||v.entries.length>MAX_FILES)throw Error('Invalid manifest');
 const seen=new Set<string>();
 for(const row of v.entries){
  if(!row||typeof row.path!=='string'||!generatedObjectKey(row.path)||seen.has(row.path)||!Number.isSafeInteger(row.bytes)||row.bytes<8||row.bytes>LIMIT||typeof row.sha256!=='string'||! /^[a-f0-9]{64}$/.test(row.sha256))throw Error('Invalid manifest entry');
  seen.add(row.path);
 }
 return {version:1,entries:v.entries};
}
function matches(e:Entry,bytes:Buffer){const actual=entry(e.path,bytes);return actual.bytes===e.bytes&&actual.sha256===e.sha256}
async function preflight(store:Store,manifest:Manifest,read:(path:string)=>Promise<Buffer>){
 await store.ready();
 for(const e of manifest.entries){
  if(!matches(e,await read(e.path)))throw Error('Source changed: '+e.path);
  const existing=await store.get(key(e.path),LIMIT);
  if(existing&&!matches(e,existing))throw Error('Destination conflict: '+e.path);
 }
}
async function copy(store:Store,manifest:Manifest,read:(path:string)=>Promise<Buffer>,apply:boolean){
 await preflight(store,manifest,read);
 let copied=0,identical=0;
 for(const e of manifest.entries){
  const bytes=await read(e.path);if(!matches(e,bytes))throw Error('Source changed: '+e.path);
  const existing=await store.get(key(e.path),LIMIT);
  if(existing){if(!matches(e,existing))throw Error('Destination conflict: '+e.path);identical++;continue}
  if(apply){await store.putGenerated(key(e.path),bytes);const result=await store.get(key(e.path),LIMIT);if(!result||!matches(e,result))throw Error('Copy verification failed: '+e.path);copied++}
 }
 return {eligible:manifest.entries.length,copied,identical,pending:manifest.entries.length-copied-identical};
}
/** Call only with all API and external writers stopped. Source files are never removed. */
export async function migrateGenerated(root:string,store:Store,apply=false){
 root=resolve(root);await directory(root);
 const dir=join(root,'generated');await directory(dir);
 const files=await readdir(dir,{withFileTypes:true});if(files.length>MAX_FILES)throw Error('Too many source entries');
 const entries:Entry[]=[],skipped:string[]=[];
 for(const f of files.sort((a,b)=>a.name.localeCompare(b.name))){
  const path=PREFIX+'generated/'+f.name;
  if(!generatedObjectKey(path)){skipped.push(f.name);continue}
  if(!f.isFile()||f.isSymbolicLink())throw Error('Unsafe source entry: '+path);
  entries.push(entry(path,await stableRead(root,path)));
 }
 const manifest:Manifest={version:1,entries};
 return {manifest,skipped,...await copy(store,manifest,path=>stableRead(root,path),apply)};
}
/** A fresh directory is required. The final manifest is written only after every object is verified. */
export async function exportGenerated(store:Store,destination:string){
 destination=resolve(destination);await store.ready();
 const inventory=await store.list();if(!inventory.complete||inventory.files.length>MAX_FILES)throw Error('Incomplete object inventory');
 await mkdir(destination,{mode:0o700});await mkdir(join(destination,'generated'),{mode:0o700});
 const entries:Entry[]=[];
 for(const f of inventory.files.sort((a,b)=>a.path.localeCompare(b.path))){
  const bytes=await store.get(key(f.path),LIMIT);if(!bytes||bytes.length!==f.bytes)throw Error('Object changed: '+f.path);
  const e=entry(f.path,bytes);await writeFile(join(destination,key(f.path)),bytes,{flag:'wx',mode:0o600});entries.push(e);
 }
 const check=await store.list();
 if(!check.complete||JSON.stringify(check.files.sort((a,b)=>a.path.localeCompare(b.path)))!==JSON.stringify(inventory.files))throw Error('Object inventory changed during backup');
 const manifest:Manifest={version:1,entries};checkedManifest(manifest);
 await writeFile(join(destination,'manifest.json'),JSON.stringify(manifest,null,2)+'\n',{flag:'wx',mode:0o600});
 return manifest;
}
export async function restoreGenerated(store:Store,source:string,manifest:unknown,apply=false){
 const checked=checkedManifest(manifest);
 return copy(store,checked,path=>stableRead(resolve(source),path),apply);
}
