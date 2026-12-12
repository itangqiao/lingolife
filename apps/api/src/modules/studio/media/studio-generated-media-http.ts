import type {RequestHandler} from 'express';
import {join} from 'node:path';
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
