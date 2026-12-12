import {BadRequestException,ConflictException,ServiceUnavailableException} from '@nestjs/common';
import {createHash} from 'node:crypto';
import {mkdir,lstat,readFile,writeFile} from 'node:fs/promises';
import {resolve,join} from 'node:path';
import {safeIllustrationPath} from '../reading/studio-reading-illustrations';
type Result={path:string;bytes:number;model:string;references:string[];metadataSaved:boolean};
const rootPath=()=>resolve(process.env.LINGO_AI_BUDGET_DIR||resolve(__dirname,'../../../../.ai-budget'),'image-requests');
export function imageRequestId(value:unknown){
 if(typeof value!=='string'||!/^[a-f0-9]{8}-[a-f0-9]{4}-4[a-f0-9]{3}-[89ab][a-f0-9]{3}-[a-f0-9]{12}$/i.test(value))throw new BadRequestException('图片请求 ID 无效');
 return value.toLowerCase();
}
async function directory(root:string){
 await mkdir(root,{recursive:true,mode:0o700});const s=await lstat(root);
 if(!s.isDirectory()||s.isSymbolicLink())throw new ServiceUnavailableException('生成记录目录不可用');
}
async function readJson(path:string):Promise<unknown>{
 try{const s=await lstat(path);if(!s.isFile()||s.isSymbolicLink()||s.size>32000)throw Error();return JSON.parse(await readFile(path,'utf8'))}
 catch(e){if((e as NodeJS.ErrnoException).code==='ENOENT')return null;throw new ServiceUnavailableException('生成记录无法读取，请人工核查')}
}
function validResult(raw:unknown):raw is Result{
 const x=raw as Result|null;return !!x&&safeIllustrationPath(x.path)&&x.path.startsWith('/media/story/generated/')&&Number.isSafeInteger(x.bytes)&&x.bytes>0&&typeof x.model==='string'&&Array.isArray(x.references)&&x.references.every(safeIllustrationPath)&&typeof x.metadataSaved==='boolean';
}
export async function readImageRequest(id:unknown,root=rootPath()){
 const key=imageRequestId(id);await directory(root);
 const claim=await readJson(join(root,key+'.claim'));
 if(!claim)return {state:'missing' as const};
 const result=await readJson(join(root,key+'.result'));
 if(result===null)return {state:'uncertain' as const};
 if(!validResult(result))throw new ServiceUnavailableException('生成结果记录无效');
 return {state:'generated' as const,result};
}
export async function onceImageRequest(id:unknown,payload:unknown,execute:()=>Promise<Result>,root=rootPath()){
 const key=imageRequestId(id);await directory(root);
 const digest=createHash('sha256').update(JSON.stringify(payload)).digest('hex');
 const claimPath=join(root,key+'.claim');
 try{await writeFile(claimPath,JSON.stringify({digest,createdAt:new Date().toISOString()}),{flag:'wx',mode:0o600})}
 catch(e){
  if((e as NodeJS.ErrnoException).code!=='EEXIST')throw new ServiceUnavailableException('无法登记生成请求');
  const claim=await readJson(claimPath) as {digest?:string}|null;
  if(claim?.digest!==digest)throw new ConflictException('请求 ID 已使用，参数不一致');
  const previous=await readImageRequest(key,root);
  if(previous.state==='generated')return previous.result;
  throw new ConflictException('请求已登记，结果尚未确认，请核查后再决定是否重新生成');
 }
 const result=await execute();
 try{await writeFile(join(root,key+'.result'),JSON.stringify(result),{flag:'wx',mode:0o600})}
 catch{throw new ServiceUnavailableException('图片可能已保存，生成记录写入失败，请核查素材库及费用')}
 return result;
}
