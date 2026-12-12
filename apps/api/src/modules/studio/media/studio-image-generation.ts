import {BadRequestException,BadGatewayException,ServiceUnavailableException,ConflictException} from '@nestjs/common';
import {randomUUID} from 'node:crypto';
import {lstat,mkdir,writeFile,readFile} from 'node:fs/promises';
import {resolve,join} from 'node:path';
import {safeIllustrationPath} from '../reading/studio-reading-illustrations';
import {verifyStoryMediaFile} from './studio-media';
type Config={base:string;model:string;key:string};
const limit=12*1024*1024;
const config=():Config=>({base:process.env.LINGO_IMAGE_BASE_URL||'',model:process.env.LINGO_IMAGE_MODEL||'',key:process.env.LINGO_IMAGE_API_KEY||''});
export function imageEndpoint(c:Config,edit=false){
 if(!c.base.trim()||!c.model.trim()||!c.key.trim())throw new ServiceUnavailableException('请配置独立图片模型服务');
 let u:URL;try{u=new URL(c.base)}catch{throw new ServiceUnavailableException('图片服务地址无效')}
 if(u.protocol!=='https:'||u.username||u.password||u.search||u.hash)throw new ServiceUnavailableException('图片服务需要无凭据 HTTPS 地址');
 return u.toString().replace(/\/$/,'')+'/images/'+(edit?'edits':'generations');
}
export function parseImageRequest(raw:unknown){
 if(!raw||typeof raw!=='object')throw new BadRequestException('生成参数无效');
 const x=raw as {prompt?:unknown;confirmed?:unknown};
 if(x.confirmed!==true||typeof x.prompt!=='string'||!x.prompt.trim()||x.prompt.length>4000)throw new BadRequestException('请确认单张生成费用并提供不超过4000字符的提示词');
 return x.prompt.trim();
}
export function parseImageReferences(raw:unknown):string[]{
 const x=raw as {references?:unknown;referenceConfirmed?:unknown}|null;
 if(x?.references===undefined)return [];
 if(!Array.isArray(x.references)||x.references.length>3||!x.references.every(safeIllustrationPath))throw new BadRequestException('参考图须为1至3张本地图片');
 const paths=[...new Set<string>(x.references)];
 if(paths.length&&x.referenceConfirmed!==true)throw new BadRequestException('请确认向图片服务发送参考图');
 return paths;
}
export async function readStudioImage(path:string,root:string,maxBytes=4*1024*1024){
 if(!safeIllustrationPath(path)||!await verifyStoryMediaFile(path,'image',root))throw new BadRequestException('图片不可用：'+path);
 const file=join(root,path.slice('/media/story/'.length)),stat=await lstat(file);
 if(!stat.size||stat.size>maxBytes)throw new BadRequestException('图片大小超限');
 const bytes=await readFile(file);if(bytes.length>maxBytes)throw new BadRequestException('图片大小超限');
 const ext=path.split('.').pop()!.toLowerCase();
 const mime=ext==='jpg'||ext==='jpeg'?'image/jpeg':ext==='png'?'image/png':ext==='webp'?'image/webp':'';
 if(!mime)throw new BadRequestException('仅支持 PNG、JPEG、WebP');
 const valid=ext==='png'?bytes.subarray(0,8).equals(Buffer.from([137,80,78,71,13,10,26,10])):mime==='image/jpeg'?bytes[0]===255&&bytes[1]===216:bytes.toString('ascii',0,4)==='RIFF'&&bytes.toString('ascii',8,12)==='WEBP';
 if(!valid)throw new BadRequestException('图片文件头无效');
 return {bytes,mime,ext};
}
async function imageForm(c:Config,prompt:string,paths:string[],root:string){
 const form=new FormData();form.set('model',c.model);form.set('prompt',prompt);form.set('n','1');form.set('size','1024x1024');
 let total=0;
 for(const path of paths){
  const {bytes,mime,ext}=await readStudioImage(path,root);total+=bytes.length;if(total>12*1024*1024)throw new BadRequestException('参考图大小超限');
  form.append('image[]',new Blob([Uint8Array.from(bytes)],{type:mime}),'reference.'+ext);
 }
 return form;
}
export function decodeGeneratedPng(raw:unknown){
 const x=raw as {data?:{b64_json?:unknown}[]}|null;
 const s=x?.data?.length===1?x.data[0]?.b64_json:null;
 if(typeof s!=='string'||s.length>Math.ceil(limit/3)*4||!s.length||! /^(?:[A-Za-z0-9+/]{4})*(?:[A-Za-z0-9+/]{2}==|[A-Za-z0-9+/]{3}=)?$/.test(s))throw new BadGatewayException('图片服务未返回有效的单张 Base64 图片');
 const bytes=Buffer.from(s,'base64');
 const signature=Buffer.from([137,80,78,71,13,10,26,10]);
 if(bytes.length<45||bytes.length>limit||!bytes.subarray(0,8).equals(signature)||bytes.readUInt32BE(8)!==13||bytes.toString('ascii',12,16)!=='IHDR')throw new BadGatewayException('仅接受有效 PNG 文件头');
 const width=bytes.readUInt32BE(16),height=bytes.readUInt32BE(20);
 if(!width||!height||width>4096||height>4096)throw new BadGatewayException('图片尺寸超限');
 return bytes;
}
let running=false;
export async function generateStudioImage(raw:unknown,c=config(),fetcher:typeof fetch=fetch,root=resolve(__dirname,'../../../../../web/public/media/story'),reserve:()=>Promise<void>=async()=>{}){
 const prompt=parseImageRequest(raw),references=parseImageReferences(raw),url=imageEndpoint(c,references.length>0);
 if(running)throw new ConflictException('已有图片生成任务，请等待当前请求结束');
 running=true;
 try{
  const stat=await lstat(root).catch(()=>null);
  if(!stat?.isDirectory()||stat.isSymbolicLink())throw new ServiceUnavailableException('本地素材目录不可用');
  const dir=join(root,'generated');
  await mkdir(dir).catch((e:NodeJS.ErrnoException)=>{if(e.code!=='EEXIST')throw e});
  const folder=await lstat(dir);
  if(!folder.isDirectory()||folder.isSymbolicLink())throw new ServiceUnavailableException('生成素材目录不可用');
  const body=references.length?await imageForm(c,prompt,references,root):JSON.stringify({model:c.model,prompt,n:1,size:'1024x1024'});
  const headers:Record<string,string>={authorization:'Bearer '+c.key};if(!references.length)headers['content-type']='application/json';
  await reserve();
  let response:Response;try{response=await fetcher(url,{method:'POST',redirect:'error',signal:AbortSignal.timeout(120000),headers,body})}catch{throw new BadGatewayException('图片生成请求失败，服务可能已经计费，请核查后重试')}
  if(!response.ok||!response.body)throw new BadGatewayException('图片服务请求失败，请核查服务状态及费用');
  const reader=response.body.getReader(),chunks:Uint8Array[]=[];let length=0;
  try{while(true){const {done,value}=await reader.read();if(done)break;length+=value.length;if(length>18*1024*1024){await reader.cancel();throw new BadGatewayException('图片响应过大')}chunks.push(value)}}finally{reader.releaseLock()}
  let data:unknown;try{data=JSON.parse(Buffer.concat(chunks).toString('utf8'))}catch{throw new BadGatewayException('图片响应格式无效')}
  const bytes=decodeGeneratedPng(data),name=randomUUID()+'.png';
  await writeFile(join(dir,name),bytes,{flag:'wx'});
  return {path:'/media/story/generated/'+name,bytes:bytes.length,model:c.model,references};
 }finally{running=false}
}
export function studioImageStatus(){try{imageEndpoint(config());return {configured:true,model:config().model}}catch{return {configured:false,model:null}}}

/** Searchable provenance only; never persist credentials, endpoint or raw prompt. */
export function generatedImageMetadata(raw:unknown,result:{path:string;model:string;references?:string[]},now=new Date()){
 const x=raw as {context?:{title?:unknown;slot?:unknown}}|null;
 const title=typeof x?.context?.title==='string'?x.context.title.replace(/[\u0000-\u001f\u007f]/gu,' ').trim().slice(0,120):'';
 const slot=x?.context?.slot;
 const position=typeof slot==='number'&&Number.isSafeInteger(slot)&&slot>=0&&slot<=200?(slot===0?'封面':'段落 '+slot):'';
 const model=result.model.replace(/[\u0000-\u001f\u007f]/gu,' ').slice(0,100);
 return {path:result.path,tags:['AI生成','阅读配图',...(position? [position]:[]),...(result.references?.length?['参考图生成']:[])],note:['AI 生成素材','模型：'+model,'时间：'+now.toISOString(),title&&'章节：'+title,position&&'位置：'+position,result.references?.length?'参考图：'+result.references.join('、'):''].filter(Boolean).join('；').slice(0,500)};
}
