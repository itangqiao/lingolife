import {S3Client,GetObjectCommand,HeadObjectCommand,ListObjectsV2Command,PutObjectCommand} from '@aws-sdk/client-s3';
import {createHash} from 'node:crypto';
import {Readable} from 'node:stream';
import {storyObjectKey,mediaMime,MAX_MEDIA_BYTES} from './studio-media-path';
import {ServiceUnavailableException} from '@nestjs/common';

export const GENERATED_PREFIX='generated/';
const MAX_PNG=12*1024*1024;
const activeGeneratedWrites=new Set<string>();
export function generatedObjectKey(path:string):string|null {
 const match=/^\/media\/story\/(generated\/[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}\.png)$/.exec(path);
 return match?.[1]??null;
}
type Settings={endpoint:string;region:string;bucket:string;accessKeyId:string;secretAccessKey:string};
export function parseS3Settings(env:NodeJS.ProcessEnv):Settings|null{
 const mode=env.LINGO_MEDIA_PROVIDER??'local';
 if(mode==='local')return null;
 if(mode!=='s3')throw new Error('LINGO_MEDIA_PROVIDER must be local or s3');
 const endpoint=env.LINGO_S3_ENDPOINT??'',region=env.LINGO_S3_REGION??'',bucket=env.LINGO_S3_BUCKET??'',accessKeyId=env.LINGO_S3_ACCESS_KEY??'',secretAccessKey=env.LINGO_S3_SECRET_KEY??'';
 let u:URL;try{u=new URL(endpoint)}catch{throw new Error('Invalid S3 endpoint')}
 if(!['http:','https:'].includes(u.protocol)||u.username||u.password||u.search||u.hash||u.pathname!=='/'||!region||!accessKeyId||!secretAccessKey||! /^[a-z0-9][a-z0-9.-]{1,61}[a-z0-9]$/.test(bucket))throw new Error('Invalid S3 configuration');
 return {endpoint,region,bucket,accessKeyId,secretAccessKey};
}
function missing(e:unknown){return typeof e==='object'&&e!==null&&'name' in e&&e.name==='NoSuchKey'}
function missingHead(e:unknown){return missing(e)||typeof e==='object'&&e!==null&&'name' in e&&e.name==='NotFound'}
function keyGuard(key:string){if(storyObjectKey('/media/story/'+key)!==key)throw new Error('Invalid generated object key');return key}
export function createGeneratedS3(settings:Settings){
 const client=new S3Client({endpoint:settings.endpoint,region:settings.region,forcePathStyle:true,
 credentials:{accessKeyId:settings.accessKeyId,secretAccessKey:settings.secretAccessKey},
 maxAttempts:2,requestChecksumCalculation:'WHEN_REQUIRED',responseChecksumValidation:'WHEN_REQUIRED'});
 const bucket=settings.bucket;
 const signal=()=>({abortSignal:AbortSignal.timeout(20000)});
 const object=(key:string)=>({Bucket:bucket,Key:keyGuard(key)});
 return {
  async ready(){await client.send(new ListObjectsV2Command({Bucket:bucket,MaxKeys:1}),signal())},
  async get(key:string,maxBytes:number){
   const limit=Math.min(maxBytes,generatedObjectKey('/media/story/'+key)?MAX_PNG:MAX_MEDIA_BYTES);
   try{
    const r=await client.send(new GetObjectCommand(object(key)),signal());
    if(!r.Body)throw new Error('Empty object body');
    const chunks:Buffer[]=[];let length=0;
    try{
     if(r.ContentLength!==undefined&&(r.ContentLength<1||r.ContentLength>limit))throw new Error('Object size limit');
     for await(const part of r.Body as AsyncIterable<Uint8Array>){
      length+=part.length;if(length>limit)throw new Error('Object size limit');chunks.push(Buffer.from(part));
     }
    }finally{(r.Body as {destroy?:()=>void}).destroy?.()}
    const bytes=Buffer.concat(chunks);
    if(!bytes.length||r.ContentLength!==undefined&&r.ContentLength!==bytes.length||r.ContentType!==mediaMime(key)||
     (generatedObjectKey('/media/story/'+key)&&!bytes.subarray(0,8).equals(Buffer.from([137,80,78,71,13,10,26,10])))||r.Metadata?.sha256!==createHash('sha256').update(bytes).digest('hex'))throw new Error('Object integrity mismatch');
    return bytes;
   }catch(e){if(missing(e))return null;throw e}
  },
  async head(key:string){
   try{
    const r=await client.send(new HeadObjectCommand(object(key)),signal());
    if(!r.ContentLength||r.ContentLength>(generatedObjectKey('/media/story/'+key)?MAX_PNG:MAX_MEDIA_BYTES)||r.ContentType!==mediaMime(key)||! /^[a-f0-9]{64}$/.test(r.Metadata?.sha256??''))throw new Error('Invalid generated object metadata');
    return {bytes:r.ContentLength,sha256:r.Metadata!.sha256!,etag:r.ETag};
   }catch(e){if(missingHead(e)){await this.ready();return null}throw e}
  },
  async putGenerated(key:string,bytes:Buffer){
   if(generatedObjectKey('/media/story/'+key)!==key||!bytes.length||bytes.length>MAX_PNG)throw new Error('Invalid generated object');
   const target=object(key);
   // Garage 2.6.0 accepted duplicate conditional PUT in real CI. This guard
   // assumes one API writer process and exclusive ownership of generated/.
   const lease=JSON.stringify([new URL(settings.endpoint).origin,bucket,key]);
   if(activeGeneratedWrites.has(lease))throw new Error('Generated object write already in progress');
   activeGeneratedWrites.add(lease);
   try{
    if(await this.head(key))throw new Error('Generated object already exists');
    await client.send(new PutObjectCommand({...target,Body:bytes,ContentLength:bytes.length,ContentType:'image/png',IfNoneMatch:'*',Metadata:{sha256:createHash('sha256').update(bytes).digest('hex')}}),signal());
    const stored=await this.get(key,MAX_PNG);
    if(!stored?.equals(bytes))throw new Error('Generated object read-back mismatch');
   }finally{activeGeneratedWrites.delete(lease)}
  },
  async openMedia(key:string,range?:{start:number;end:number}){
   const info=await this.head(key);if(!info)return null;
   const size=range?range.end-range.start+1:info.bytes;
   if(range&&(!Number.isSafeInteger(range.start)||!Number.isSafeInteger(range.end)||range.start<0||range.end<range.start||range.end>=info.bytes))throw Error('Invalid object range');
   const r=await client.send(new GetObjectCommand({...object(key),...(range?{Range:'bytes='+range.start+'-'+range.end}:{}),...(info.etag?{IfMatch:info.etag}:{})}),{abortSignal:AbortSignal.timeout(180000)});
   const body=r.Body as Readable|undefined;
   if(!body||typeof body.pipe!=='function'||r.ContentLength!==size||r.ContentType!==mediaMime(key)||r.Metadata?.sha256!==info.sha256||
      (range&&r.ContentRange!=='bytes '+range.start+'-'+range.end+'/'+info.bytes)){
    body?.destroy();throw Error('Object stream metadata mismatch');
   }
   return {body,bytes:size,total:info.bytes,sha256:info.sha256,mime:mediaMime(key)!};
  },
  async verifyMedia(key:string){
   const opened=await this.openMedia(key);if(!opened)return null;
   let length=0;const hash=createHash('sha256');
   try{for await(const part of opened.body){length+=part.length;if(length>opened.bytes)throw Error('Object length mismatch');hash.update(part)}}
   finally{opened.body.destroy()}
   const sha256=hash.digest('hex');if(length!==opened.bytes||sha256!==opened.sha256)throw Error('Object integrity mismatch');
   return {bytes:length,sha256};
  },
  // Maintenance only: all other writers must be stopped.
  async putMedia(key:string,bytes:number,sha256:string,source:()=>Readable){
   if(!Number.isSafeInteger(bytes)||bytes<1||bytes>(generatedObjectKey('/media/story/'+key)?MAX_PNG:MAX_MEDIA_BYTES)||! /^[a-f0-9]{64}$/.test(sha256))throw Error('Invalid media manifest');
   const target=object(key),lease=JSON.stringify([new URL(settings.endpoint).origin,bucket,key]);
   if(activeGeneratedWrites.has(lease))throw Error('Media object write already in progress');
   activeGeneratedWrites.add(lease);
   try{
    if(await this.head(key))throw Error('Media object already exists');
    const body=source();
    try{await client.send(new PutObjectCommand({...target,Body:body,ContentLength:bytes,ContentType:mediaMime(key)!,IfNoneMatch:'*',Metadata:{sha256}}),{abortSignal:AbortSignal.timeout(180000)})}
    finally{body.destroy()}
    const check=await this.verifyMedia(key);
    if(!check||check.bytes!==bytes||check.sha256!==sha256)throw Error('Media copy read-back mismatch');
   }finally{activeGeneratedWrites.delete(lease)}
  },
  async list(generatedOnly=false){
   const files:{path:string;bytes:number}[]=[];let token:string|undefined;let visited=0;
   do{
    const r=await client.send(new ListObjectsV2Command({Bucket:bucket,...(generatedOnly?{Prefix:GENERATED_PREFIX}:{}),MaxKeys:1000,ContinuationToken:token}),signal());
    for(const o of r.Contents??[]){
     if(++visited>10000)return {files,complete:false};
     const path='/media/story/'+o.Key;
     const k=generatedOnly?generatedObjectKey(path):storyObjectKey(path);
     if(k){if(typeof o.Size!=='number'||o.Size<1||o.Size>(generatedObjectKey(path)?MAX_PNG:MAX_MEDIA_BYTES))return {files,complete:false};files.push({path,bytes:o.Size})}
    }
    if(!r.IsTruncated)return {files,complete:true};
    if(!r.NextContinuationToken||token===r.NextContinuationToken)return {files,complete:false};
    token=r.NextContinuationToken;
   }while(visited<=10000);
   return {files,complete:false};
  },
  close:()=>client.destroy()
 };
}
export type GeneratedS3=ReturnType<typeof createGeneratedS3>;
let shared:{signature:string;store:GeneratedS3}|undefined;
export function configuredGeneratedS3():GeneratedS3|null{
 const settings=parseS3Settings(process.env);
 if(!settings)return null;
 const signature=JSON.stringify(settings);
 if(shared?.signature!==signature){
  shared?.store.close();shared={signature,store:createGeneratedS3(settings)};
 }
 return shared.store;
}
export async function storageUnavailable<T>(work:()=>Promise<T>):Promise<T>{
 try{return await work()}catch{throw new ServiceUnavailableException('媒体对象存储不可用，请检查连接及文件完整性')}
}
