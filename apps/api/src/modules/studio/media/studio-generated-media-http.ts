import type {RequestHandler} from 'express';
import {join} from 'node:path';
import {pipeline} from 'node:stream/promises';
import {Transform} from 'node:stream';
import {createHash} from 'node:crypto';
import {storyObjectKey,mediaMime} from './studio-media-path';
import {generatedObjectKey,type GeneratedS3} from './studio-generated-s3';
import {safeMediaPath,mediaKind,verifyLocalStoryMediaFile} from './studio-media';
/** Mount only at /media/story/generated. Private S3 stays server-side. */
export function generatedMediaMiddleware(root:string,store:Pick<GeneratedS3,'get'>):RequestHandler{
 return async(req,res,next)=>{
  if(req.method!=='GET'&&req.method!=='HEAD'){res.sendStatus(405);return}
  let path:string;
  try{path='/media/story/generated'+decodeURIComponent(req.path)}catch{res.sendStatus(400);return}
  if(!path.startsWith('/media/story/generated/')||!safeMediaPath(path)){res.sendStatus(404);return}
  const key=generatedObjectKey(path);
  try{
   const bytes=key?await store.get(key,12*1024*1024):null;
   if(bytes){res.setHeader('X-Content-Type-Options','nosniff');res.setHeader('Cache-Control','private, no-cache');res.type('image/png').send(bytes);return}
   if(!await verifyLocalStoryMediaFile(path,mediaKind(path),root)){res.sendStatus(404);return}
   res.setHeader('X-Content-Type-Options','nosniff');
   res.sendFile(join(root,path.slice('/media/story/'.length)),{dotfiles:'deny'},error=>{if(error)next(error)});
  }catch{if(!res.headersSent)res.sendStatus(503);else next(new Error('Media delivery failed'))}
 };
}

export function mediaRange(value:string|undefined,total:number):{start:number;end:number}|null{
 if(!value)return null;
 const m=/^bytes=(\d*)-(\d*)$/.exec(value);
 if(!m||(!m[1]&&!m[2]))throw Error('Invalid range');
 const first=m[1]?Number(m[1]):null,last=m[2]?Number(m[2]):null;
 if(first!==null&&!Number.isSafeInteger(first)||last!==null&&!Number.isSafeInteger(last))throw Error('Invalid range');
 const start=first===null?Math.max(0,total-last!):first,end=first===null?total-1:Math.min(total-1,last??total-1);
 if(start<0||start>=total||end<start)throw Error('Invalid range');
 return {start,end};
}
export function storyMediaMiddleware(root:string,store:Pick<GeneratedS3,'head'|'openMedia'>):RequestHandler{
 return async(req,res,next)=>{
  if(req.method!=='GET'&&req.method!=='HEAD'){res.sendStatus(405);return}
  let path:string;try{path='/media/story'+decodeURIComponent(req.path)}catch{res.sendStatus(400);return}
  const key=storyObjectKey(path);if(!key){res.sendStatus(404);return}
  try{
   const info=await store.head(key);
   if(!info){
    if(!await verifyLocalStoryMediaFile(path,mediaKind(path),root)){res.sendStatus(404);return}
    res.setHeader('X-Content-Type-Options','nosniff');
    res.sendFile(join(root,key),{dotfiles:'deny'},error=>{if(error)next(error)});return;
   }
   let range:{start:number;end:number}|null;
   try{range=mediaRange(req.headers['if-range']?undefined:req.headers.range,info.bytes)}
   catch{res.setHeader('Content-Range','bytes */'+info.bytes);res.sendStatus(416);return}
   const length=range?range.end-range.start+1:info.bytes;
   res.setHeader('X-Content-Type-Options','nosniff');res.setHeader('Cache-Control','private, no-cache');
   res.setHeader('Accept-Ranges','bytes');res.setHeader('Content-Length',String(length));res.setHeader('Content-Type',mediaMime(key)!);
   if(range){res.status(206);res.setHeader('Content-Range','bytes '+range.start+'-'+range.end+'/'+info.bytes)}
   if(req.method==='HEAD'){res.end();return}
   const opened=await store.openMedia(key,range??undefined);
   if(!opened||opened.total!==info.bytes||opened.sha256!==info.sha256||opened.bytes!==length){opened?.body.destroy();throw Error('Object changed during delivery')}
   let count=0;const hash=createHash('sha256');
   const verify=new Transform({
    transform(chunk:Buffer,_encoding,callback){count+=chunk.length;if(!range)hash.update(chunk);callback(count>length?Error('Object length mismatch'):null,chunk)},
    flush(callback){callback(count!==length||!range&&hash.digest('hex')!==info.sha256?Error('Object integrity mismatch'):undefined)}
   });
   await pipeline(opened.body,verify,res);
  }catch{if(!res.headersSent&&!res.destroyed){res.removeHeader('Content-Length');res.removeHeader('Content-Range');res.removeHeader('Content-Type');res.status(503).send('Media unavailable')}else res.destroy()}
 };
}
