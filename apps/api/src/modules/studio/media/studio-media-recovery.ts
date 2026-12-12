import {createHash} from 'node:crypto';
import {constants} from 'node:fs';
import {lstat,open,mkdir,readdir,writeFile} from 'node:fs/promises';
import {join,resolve} from 'node:path';
import {createWriteStream} from 'node:fs';
import {pipeline} from 'node:stream/promises';
import {Transform} from 'node:stream';
import {dirname} from 'node:path';
import {storyObjectKey,MAX_MEDIA_BYTES} from './studio-media-path';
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
 const inventory=await store.list(true);if(!inventory.complete||inventory.files.length>MAX_FILES)throw Error('Incomplete object inventory');
 await mkdir(destination,{mode:0o700});await mkdir(join(destination,'generated'),{mode:0o700});
 const entries:Entry[]=[];
 for(const f of inventory.files.sort((a,b)=>a.path.localeCompare(b.path))){
  const bytes=await store.get(key(f.path),LIMIT);if(!bytes||bytes.length!==f.bytes)throw Error('Object changed: '+f.path);
  const e=entry(f.path,bytes);await writeFile(join(destination,key(f.path)),bytes,{flag:'wx',mode:0o600});entries.push(e);
 }
 const check=await store.list(true);
 if(!check.complete||JSON.stringify(check.files.sort((a,b)=>a.path.localeCompare(b.path)))!==JSON.stringify(inventory.files))throw Error('Object inventory changed during backup');
 const manifest:Manifest={version:1,entries};checkedManifest(manifest);
 await writeFile(join(destination,'manifest.json'),JSON.stringify(manifest,null,2)+'\n',{flag:'wx',mode:0o600});
 return manifest;
}
export async function restoreGenerated(store:Store,source:string,manifest:unknown,apply=false){
 const checked=checkedManifest(manifest);
 return copy(store,checked,path=>stableRead(resolve(source),path),apply);
}

type MediaStore=Pick<GeneratedS3,'list'|'ready'|'openMedia'|'verifyMedia'|'putMedia'>;
function allKey(path:string){const k=storyObjectKey(path);if(!k)throw Error('Unsupported media path: '+path);return k}
function maxBytes(path:string){return generatedObjectKey(path)?LIMIT:MAX_MEDIA_BYTES}
async function safeFile(root:string,path:string){
 const k=allKey(path),parts=k.split('/');let current=root;await directory(current);
 for(const part of parts.slice(0,-1)){current=join(current,part);await directory(current)}
 const file=join(root,k),before=await lstat(file);
 if(!before.isFile()||before.isSymbolicLink()||before.size<1||before.size>maxBytes(path))throw Error('Unsafe or oversized media: '+path);
 return {file,before};
}
async function hashFile(root:string,path:string):Promise<Entry>{
 const {file,before}=await safeFile(root,path);
 const handle=await open(file,constants.O_RDONLY|constants.O_NOFOLLOW);
 const hash=createHash('sha256');let size=0;
 try{
  const stream=handle.createReadStream({autoClose:false,highWaterMark:64*1024});
  try{for await(const part of stream){size+=part.length;if(size>before.size)throw Error('Source changed: '+path);hash.update(part)}}finally{stream.destroy()}
 }finally{await handle.close()}
 const current=await lstat(file);
 if(!current.isFile()||current.isSymbolicLink()||size!==before.size||current.size!==before.size||current.ino!==before.ino||current.dev!==before.dev||current.mtimeMs!==before.mtimeMs||current.ctimeMs!==before.ctimeMs)throw Error('Source changed: '+path);
 return {path,bytes:size,sha256:hash.digest('hex')};
}
function same(a:Entry,b:{bytes:number;sha256:string}){return a.bytes===b.bytes&&a.sha256===b.sha256}
export async function inventoryMedia(root:string){
 root=resolve(root);const entries:Entry[]=[],skipped:string[]=[];let visited=0;
 async function walk(dir:string,rel:string,depth:number){
  if(depth>12)throw Error('Media directory too deep');await directory(dir);
  for(const f of (await readdir(dir,{withFileTypes:true})).sort((a,b)=>a.name.localeCompare(b.name))){
   if(++visited>MAX_FILES)throw Error('Media inventory exceeds bound');
   const name=rel+f.name,path=PREFIX+name;
   if(f.isSymbolicLink()){skipped.push(name);continue}
   if(f.isDirectory()&&!f.name.startsWith('.')){await walk(join(dir,f.name),name+'/',depth+1);continue}
   if(!f.isFile()||!storyObjectKey(path)){skipped.push(name);continue}
   entries.push(await hashFile(root,path));
  }
 }
 await walk(root,'',0);return {manifest:{version:1 as const,entries},skipped};
}
function allManifest(raw:unknown):Manifest{
 if(!raw||typeof raw!=='object')throw Error('Invalid manifest');
 const m=raw as Partial<Manifest>;
 if(m.version!==1||!Array.isArray(m.entries)||m.entries.length>MAX_FILES)throw Error('Invalid manifest');
 const seen=new Set<string>();
 for(const e of m.entries){
  if(!e||typeof e.path!=='string'||!storyObjectKey(e.path)||seen.has(e.path)||!Number.isSafeInteger(e.bytes)||e.bytes<1||e.bytes>maxBytes(e.path)||typeof e.sha256!=='string'||! /^[a-f0-9]{64}$/.test(e.sha256))throw Error('Invalid manifest entry');
  seen.add(e.path);
 }
 return {version:1,entries:m.entries};
}
async function copyMedia(store:MediaStore,source:string,manifest:Manifest,apply:boolean){
 await store.ready();
 for(const e of manifest.entries){
  if(!same(e,await hashFile(source,e.path)))throw Error('Source changed: '+e.path);
  const existing=await store.verifyMedia(allKey(e.path));
  if(existing&&!same(e,existing))throw Error('Destination conflict: '+e.path);
 }
 let copied=0,identical=0;
 for(const e of manifest.entries){
  if(!same(e,await hashFile(source,e.path)))throw Error('Source changed: '+e.path);
  const key=allKey(e.path),existing=await store.verifyMedia(key);
  if(existing){if(!same(e,existing))throw Error('Destination conflict: '+e.path);identical++;continue}
  if(apply){
   const {file}=await safeFile(source,e.path);
   const handle=await open(file,constants.O_RDONLY|constants.O_NOFOLLOW);
   try{
    await store.putMedia(key,e.bytes,e.sha256,()=>handle.createReadStream({autoClose:false,highWaterMark:64*1024}));
   }finally{await handle.close()}
   if(!same(e,await hashFile(source,e.path)))throw Error('Source changed during copy: '+e.path);
   copied++;
  }
 }
 return {eligible:manifest.entries.length,copied,identical,pending:manifest.entries.length-copied-identical};
}
export async function migrateMedia(root:string,store:MediaStore,apply=false){
 const {manifest,skipped}=await inventoryMedia(root);
 return {manifest,skipped,...await copyMedia(store,resolve(root),manifest,apply)};
}
export async function exportMedia(store:MediaStore,destination:string){
 destination=resolve(destination);await store.ready();const inventory=await store.list();
 if(!inventory.complete||inventory.files.length>MAX_FILES)throw Error('Incomplete object inventory');
 await mkdir(destination,{mode:0o700});const entries:Entry[]=[];
 for(const f of inventory.files.sort((a,b)=>a.path.localeCompare(b.path))){
  const key=allKey(f.path),opened=await store.openMedia(key);
  if(!opened||opened.bytes!==f.bytes){opened?.body.destroy();throw Error('Object changed: '+f.path)}
  const file=join(destination,key);let length=0;const hash=createHash('sha256');
  try{
   await mkdir(dirname(file),{recursive:true,mode:0o700});
   const verify=new Transform({transform(chunk:Buffer,_enc,callback){length+=chunk.length;hash.update(chunk);callback(length>f.bytes?Error('Length mismatch'):null,chunk)}});
   await pipeline(opened.body,verify,createWriteStream(file,{flags:'wx',mode:0o600}));
   const sha256=hash.digest('hex');if(length!==f.bytes||sha256!==opened.sha256)throw Error('Object integrity mismatch: '+f.path);
   entries.push({path:f.path,bytes:length,sha256});
  }finally{opened.body.destroy()}
 }
 const after=await store.list();if(!after.complete||JSON.stringify(after.files.sort((a,b)=>a.path.localeCompare(b.path)))!==JSON.stringify(inventory.files))throw Error('Object inventory changed during backup');
 const manifest=allManifest({version:1,entries});
 await writeFile(join(destination,'manifest.json'),JSON.stringify(manifest,null,2)+'\n',{flag:'wx',mode:0o600});return manifest;
}
export async function restoreMedia(store:MediaStore,source:string,raw:unknown,apply=false){
 return copyMedia(store,resolve(source),allManifest(raw),apply);
}
