import {BadRequestException,ServiceUnavailableException} from '@nestjs/common';
import {lstat,mkdir,readFile,writeFile} from 'node:fs/promises';
import {join,resolve} from 'node:path';
import {safeIllustrationPath} from '../reading/studio-reading-illustrations';
import {verifyLocalStoryMediaFile} from './studio-media';
import {storyObjectKey} from './studio-media-path';
import {configuredGeneratedS3,storageUnavailable} from './studio-generated-s3';

export interface StudioImageStorage {
 prepare():Promise<void>;
 read(path:string,maxBytes:number):Promise<Buffer>;
 writeGenerated(path:string,bytes:Buffer):Promise<void>;
}
export function imageObjectKey(path:string):string {
 if(!safeIllustrationPath(path))throw new BadRequestException('图片路径无效');
 return path.slice('/media/story/'.length);
}
function generatedKey(path:string):string {
 const key=imageObjectKey(path);
 if(!/^generated\/[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}\.png$/.test(key))throw new BadRequestException('生成图片路径无效');
 return key;
}
export function createLocalStudioImageStorage(root:string):StudioImageStorage {
 return {
  async prepare(){
   const stat=await lstat(root).catch(()=>null);
   if(!stat?.isDirectory()||stat.isSymbolicLink())throw new ServiceUnavailableException('本地素材目录不可用');
   const dir=join(root,'generated');
   await mkdir(dir).catch((e:NodeJS.ErrnoException)=>{if(e.code!=='EEXIST')throw e});
   const folder=await lstat(dir);
   if(!folder.isDirectory()||folder.isSymbolicLink())throw new ServiceUnavailableException('生成素材目录不可用');
  },
  async read(path,maxBytes){
   if(!safeIllustrationPath(path)||!await verifyLocalStoryMediaFile(path,'image',root))throw new BadRequestException('图片不可用：'+path);
   const file=join(root,imageObjectKey(path)),stat=await lstat(file);
   if(!stat.size||stat.size>maxBytes)throw new BadRequestException('图片大小超限');
   const bytes=await readFile(file);
   if(!bytes.length||bytes.length>maxBytes)throw new BadRequestException('图片大小超限');
   return bytes;
  },
  async writeGenerated(path,bytes){await writeFile(join(root,generatedKey(path)),bytes,{flag:'wx'})}
 };
}
/** The transport must enforce maxBytes during streaming, return null only on a
 * confirmed missing object, and use a private bucket. Errors must propagate. */
export interface StudioImageObjectTransport {
 ready():Promise<void>;
 get(key:string,maxBytes:number):Promise<Buffer|null>;
 putGenerated(key:string,bytes:Buffer):Promise<void>;
}
/** Opt-in composition for the next integration slice; never implicitly enable it. */
export function createObjectStudioImageStorage(transport:StudioImageObjectTransport,legacy:StudioImageStorage):StudioImageStorage {
 return {
  prepare:()=>transport.ready(),
  async read(path,maxBytes){
   const bytes=await transport.get(imageObjectKey(path),maxBytes);
   if(bytes===null)return legacy.read(path,maxBytes);
   if(!bytes.length||bytes.length>maxBytes)throw new BadRequestException('图片大小超限');
   return bytes;
  },
  writeGenerated:(path,bytes)=>transport.putGenerated(generatedKey(path),bytes),
 };
}

/** Generated images write to S3; supported reference images can be read from S3. */
export function createConfiguredStudioImageStorage(root:string):StudioImageStorage{
 const legacy=createLocalStudioImageStorage(root);
 if(root!==resolve(__dirname,'../../../../../web/public/media/story'))return legacy;
 const remote=configuredGeneratedS3();if(!remote)return legacy;
 return createObjectStudioImageStorage({
  ready:()=>storageUnavailable(()=>remote.ready()),
  get:(key,maxBytes)=>storyObjectKey('/media/story/'+key)?storageUnavailable(()=>remote.get(key,maxBytes)):Promise.resolve(null),
  putGenerated:(key,bytes)=>storageUnavailable(()=>remote.putGenerated(key,bytes))
 },legacy);
}
