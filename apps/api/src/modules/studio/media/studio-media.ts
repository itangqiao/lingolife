import {normalizeSeriesCanon} from '../reading/studio-series-canon-rules';
import {safeIllustrationPath,parseReadingIllustrations} from '../reading/studio-reading-illustrations';
import {readdir,lstat,open} from 'node:fs/promises';
import {constants} from 'node:fs';
import {createHash} from 'node:crypto';
import {resolve,join} from 'node:path';
import {isValidStoryMediaPath,isValidStorySceneMedia} from '../../story/story-content';
import {configuredGeneratedS3,storageUnavailable} from './studio-generated-s3';
import {storyObjectKey} from './studio-media-path';
const defaultMediaRoot=resolve(__dirname,'../../../../../web/public/media/story');
export type Kind='builtin-svg'|'image'|'gif'|'video'|'audio'|'subtitle'|'unknown';
export type Reference={chapterId:string|null;revisionId:string|null;version:number|null;title:string;level:string;published:boolean;scene:number|null;role:'cover'|'art'|'media'|'poster'|'reading-illustration'|'series-character'|'series-scene'|'series-style';documentId?:string;paragraph?:number;planId?:string;subject?:string;issues:string[]};
type Asset={key:string;kind:string;locator:string};
type Season={level:string;title:string;coverAssetKey:string};
type Revision={id:string;chapterId:string;version:number;title:string;publishedAt:Date|null;payload:unknown;chapter:{level:string}};
export type FileEntry={path:string;kind:Kind;bytes:number};
type Scan={files:FileEntry[];complete:boolean;notice:string};
export type MediaRow={id:string;kind:Kind;locator:string;registered:boolean;bytes:number|null;status:'registered'|'present'|'missing'|'unknown'|'invalid';references:Reference[]};
const extensions:Record<string,Kind>={webp:'image',avif:'image',png:'image',jpg:'image',jpeg:'image',gif:'gif',mp4:'video',webm:'video',mp3:'audio',m4a:'audio',aac:'audio',wav:'audio',ogg:'audio',flac:'audio',opus:'audio',srt:'subtitle',vtt:'subtitle'};
export function mediaKind(path:string):Kind{return extensions[path.slice(path.lastIndexOf('.')+1).toLowerCase()]||'unknown'}
export function safeMediaPath(path:string){return path.length<=300&&path.startsWith('/media/story/')&&!/[\u0000-\u001f\u007f?#%\\]/u.test(path)&&!path.includes('..')&&!path.includes('//')&&!path.split('/').includes('.')&&mediaKind(path)!=='unknown'}
const object=(value:unknown):value is Record<string,unknown>=>!!value&&typeof value==='object'&&!Array.isArray(value);
/** Validate one selected file, independent of bounded directory traversal.
 * Reject symlinks at the root, intermediate directories and final file. */
export async function verifyLocalStoryMediaFile(path:string,expected:Kind,root=defaultMediaRoot):Promise<boolean>{
 if(!safeMediaPath(path)||mediaKind(path)!==expected)return false;
 try{
  const rootStat=await lstat(root);if(!rootStat.isDirectory()||rootStat.isSymbolicLink())return false;
  const parts=path.slice('/media/story/'.length).split('/');
  let current=root;
  for(let i=0;i<parts.length;i++){
   if(!parts[i])return false;
   current=join(current,parts[i]);
   const stat=await lstat(current);
   if(stat.isSymbolicLink()||(i===parts.length-1?!stat.isFile():!stat.isDirectory()))return false;
  }
  return true;
 }catch{return false}
}
export async function verifyStoryMediaFile(path:string,expected:Kind,root=defaultMediaRoot):Promise<boolean>{
 if(!safeMediaPath(path)||mediaKind(path)!==expected)return false;
 const key=storyObjectKey(path),remote=root===defaultMediaRoot&&key?configuredGeneratedS3():null;
 if(remote&&key&&await storageUnavailable(()=>remote.head(key)))return true;
 return verifyLocalStoryMediaFile(path,expected,root);
}
/** Hash a bounded static image, rejecting symlinks and files changed during reading. */
export async function fingerprintStoryImage(path:string,root=defaultMediaRoot):Promise<string|null>{
 if(!safeMediaPath(path)||mediaKind(path)!=='image')return null;
 const key=storyObjectKey(path),remote=root===defaultMediaRoot&&key?configuredGeneratedS3():null;
 if(remote&&key){const bytes=await storageUnavailable(()=>remote.get(key,32*1024*1024));if(bytes)return createHash('sha256').update(bytes).digest('hex')}
 if(!await verifyLocalStoryMediaFile(path,'image',root))return null;
 const absolute=join(root,path.slice('/media/story/'.length));
 try{const handle=await open(absolute,constants.O_RDONLY|constants.O_NOFOLLOW);
  try{const before=await handle.stat();if(!before.isFile()||before.size>32*1024*1024)return null;
   const hash=createHash('sha256'),buffer=Buffer.alloc(64*1024);let position=0;
   while(position<before.size){const {bytesRead}=await handle.read(buffer,0,Math.min(buffer.length,before.size-position),position);if(!bytesRead)return null;hash.update(buffer.subarray(0,bytesRead));position+=bytesRead}
   const after=await handle.stat(),current=await lstat(absolute);
   if(!current.isFile()||current.isSymbolicLink()||after.size!==before.size||after.mtimeMs!==before.mtimeMs||after.ctimeMs!==before.ctimeMs||current.ino!==after.ino||current.dev!==after.dev||current.size!==after.size||current.mtimeMs!==after.mtimeMs||current.ctimeMs!==after.ctimeMs||!await verifyLocalStoryMediaFile(path,'image',root))return null;
   return hash.digest('hex');
  }finally{await handle.close()}
 }catch{return null}
}
export async function scanStoryMedia(root=defaultMediaRoot):Promise<Scan>{
 const files:FileEntry[]=[];let complete=true,visited=0;
 const walk=async(dir:string,rel:string,depth:number):Promise<void>=>{
  if(depth>12||visited>=10000){complete=false;return}
  try{
   const entries=await readdir(dir,{withFileTypes:true});
   for(const entry of entries){
    if(++visited>10000){complete=false;break}
    const name=rel+'/'+entry.name,absolute=join(dir,entry.name);
    if(entry.isSymbolicLink())continue;
    if(entry.isDirectory()){await walk(absolute,name,depth+1);continue}
    const path='/media/story'+name;
    if(!entry.isFile()||!safeMediaPath(path))continue;
    try{const stat=await lstat(absolute);if(stat.isFile()&&!stat.isSymbolicLink())files.push({path,kind:mediaKind(path),bytes:stat.size});else complete=false}catch{complete=false}
   }
  }catch{complete=false}
 };
 try{const stat=await lstat(root);if(!stat.isDirectory()||stat.isSymbolicLink())throw Error('invalid root');await walk(root,'',0)}catch{complete=false}
 const remote=root===defaultMediaRoot?configuredGeneratedS3():null;
 if(remote){
  try{
   const result=await remote.list(),byPath=new Map(files.map(file=>[file.path,file]));
   for(const file of result.files)byPath.set(file.path,{...file,kind:mediaKind(file.path)});
   return {files:[...byPath.values()],complete:complete&&result.complete,notice:complete&&result.complete?'已扫描历史目录与 S3 素材。':'素材扫描不完整；缺失状态暂无法确认。'};
  }catch{return {files,complete:false,notice:'对象存储不可用；缺失状态暂无法确认。'}}
 }
 return {files,complete,notice:complete?'已扫描 API 可见的项目素材目录。':'素材目录不可用或扫描受限；缺失状态暂无法确认。'};
}
export function buildMediaCatalog(assets:Asset[],seasons:Season[],revisions:Revision[],scan:Scan,revisionComplete=true,readings:{documentId:string;level:string;candidate:unknown;document:{name:string}}[]=[],readingComplete=true,plans:{id:string;title:string;seriesCanon:unknown;tasks:{level:string}[]}[]=[],planComplete=true){
 const rows=new Map<string,MediaRow>();
 for(const asset of assets)rows.set('asset:'+asset.key,{id:'asset:'+asset.key,kind:asset.kind==='builtin-svg'?'builtin-svg':'unknown',locator:asset.locator,registered:true,bytes:null,status:asset.kind==='builtin-svg'?'registered':'invalid',references:[]});
 for(const f of scan.files)rows.set('file:'+f.path,{id:'file:'+f.path,kind:f.kind,locator:f.path,registered:false,bytes:f.bytes,status:'present',references:[]});
 function builtin(key:string,reference:Reference){
  const id='asset:'+key;let row=rows.get(id);
  if(!row){row={id,kind:'builtin-svg',locator:key,registered:false,bytes:null,status:'missing',references:[]};rows.set(id,row)}
  row.references.push({...reference,issues:[...reference.issues,...(row.status==='missing'?['未注册内置素材']:[])]});
 }
 function file(path:string,reference:Reference,expected:Kind){
  const valid=safeMediaPath(path)&&isValidStoryMediaPath(path,expected),id='file:'+path;
  let row=rows.get(id);
  if(!row){row={id,kind:mediaKind(path),locator:path,registered:false,bytes:null,status:!safeMediaPath(path)?'invalid':scan.complete?'missing':'unknown',references:[]};rows.set(id,row)}
  row.references.push({...reference,issues:[...reference.issues,...(!valid?['路径或媒体类型无效']:[])]});
 }
 for(const season of seasons)builtin(season.coverAssetKey,{chapterId:null,revisionId:null,version:null,title:season.title,level:season.level,published:true,scene:null,role:'cover',issues:[]});
 let unreadable=0;
 for(const revision of revisions){
  if(!object(revision.payload)||!Array.isArray(revision.payload.scenes)){unreadable++;continue}
  for(const [i,scene] of revision.payload.scenes.entries()){
   if(!object(scene)){unreadable++;continue}
   const ref={chapterId:revision.chapterId,revisionId:revision.id,version:revision.version,title:revision.title,level:revision.chapter.level,published:!!revision.publishedAt,scene:i+1,issues:[]};
   if(typeof scene.art==='string')builtin(scene.art,{...ref,role:'art'});else unreadable++;
   if(scene.media===undefined||scene.media===null)continue;
   if(!object(scene.media)){unreadable++;continue}
   const media=scene.media,issues=isValidStorySceneMedia(media)?[]:['场景媒体类型、封面或替代文本需检查'];
   if(typeof media.src==='string')file(media.src,{...ref,role:'media',issues},String(media.type) as Kind);else unreadable++;
   if(typeof media.poster==='string')file(media.poster,{...ref,role:'poster',issues},'image');
  }
 }
 for(const reading of readings){
  const candidate=reading.candidate;
  if(!object(candidate)||!Array.isArray(candidate.paragraphs)){unreadable++;continue}
  try{for(const image of parseReadingIllustrations(candidate.illustrations,candidate.paragraphs.length))file(image.src,{chapterId:null,revisionId:null,version:null,title:reading.document.name,level:reading.level,published:true,scene:null,role:'reading-illustration',documentId:reading.documentId,paragraph:image.paragraph,issues:[]},'image')}catch{unreadable++}
 }
 for(const plan of plans){
  try{const canon=normalizeSeriesCanon(plan.seriesCanon);const level=[...new Set(plan.tasks.map(t=>t.level))].join(' / ');for(const [role,entries] of [['series-character',canon.characters],['series-scene',canon.scenes??[]],['series-style',canon.visual?[{name:'统一画风',referenceImage:canon.visual.referenceImage}]:[]]] as const){for(const entry of entries){if(entry.referenceImage)file(entry.referenceImage,{chapterId:null,revisionId:null,version:null,title:plan.title,level,published:false,scene:null,role,planId:plan.id,subject:entry.name,issues:[]},'image')}}}catch{unreadable++}
 }
 const items=[...rows.values()].sort((a,b)=>a.locator.localeCompare(b.locator)||a.id.localeCompare(b.id));
 return {items,scanComplete:scan.complete,referenceComplete:revisionComplete&&readingComplete&&planComplete&&unreadable===0,revisionCount:revisions.length,readingCount:readings.length,planCount:plans.length,unreadable,notice:scan.notice};
}

export function parseReadingMediaCheck(raw:unknown):string[]{
 const paths=object(raw)?raw.paths:null;
 if(!Array.isArray(paths)||paths.length>64||!paths.every(safeIllustrationPath))throw Error('素材路径无效或超过64项');
 return [...new Set<string>(paths)];
}
export async function checkReadingMediaFiles(paths:readonly string[],root?:string){
 return {items:await Promise.all(paths.map(async path=>({path,ok:await verifyStoryMediaFile(path,'image',root)})))};
}
