import test from 'node:test';
import assert from 'node:assert/strict';
import express from 'express';
import {once} from 'node:events';
import {mkdtemp,writeFile,rm} from 'node:fs/promises';
import {join,resolve} from 'node:path';
import {tmpdir} from 'node:os';
import {S3Client,DeleteObjectCommand} from '@aws-sdk/client-s3';
import {generateStudioImage} from './studio-image-generation';
import {configuredGeneratedS3,createGeneratedS3,parseS3Settings,generatedObjectKey} from './studio-generated-s3';
import {generatedMediaMiddleware} from './studio-generated-media-http';
import {scanStoryMedia,verifyStoryMediaFile,fingerprintStoryImage} from './studio-media';
import {createHash,randomUUID} from 'node:crypto';

const png=Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8/x8AAwMCAO+/Z1sAAAAASUVORK5CYII=','base64');
test('generated S3 keys are restricted and explicit configuration required',()=>{
 assert.equal(parseS3Settings({}),null);
 assert.throws(()=>parseS3Settings({LINGO_MEDIA_PROVIDER:'s3'}));
 assert.equal(generatedObjectKey('/media/story/generated/../a.png'),null);
 assert.equal(generatedObjectKey('/media/story/a.png'),null);
});
test('isolated real Garage: AI generate, references, CMS catalog and historical URL',{skip:process.env.LINGO_S3_INTEGRATION!=='1'},async()=>{
 const settings=parseS3Settings(process.env);assert.ok(settings);
 const store=configuredGeneratedS3();assert.ok(store);
 const cleaner=new S3Client({endpoint:settings.endpoint,region:settings.region,forcePathStyle:true,credentials:{accessKeyId:settings.accessKeyId,secretAccessKey:settings.secretAccessKey},requestChecksumCalculation:'WHEN_REQUIRED'});
 const root=resolve(__dirname,'../../../../../web/public/media/story');
 const tmp=await mkdtemp(join(tmpdir(),'generated-http-'));
 const paths:string[]=[];
 const app=express();app.use('/media/story/generated',generatedMediaMiddleware(tmp,store));
 const server=app.listen(0,'127.0.0.1');
 try{
  await once(server,'listening');
  const address=server.address();assert.ok(address&&typeof address!=='string');
  const url='http://127.0.0.1:'+address.port;
  const config={base:'https://example.com/v1',model:'test',key:'test'};
  const fixture=()=>new Response(JSON.stringify({data:[{b64_json:png.toString('base64')}]}));
  const first=await generateStudioImage({prompt:'fixture',confirmed:true},config,async()=>fixture(),root);
  paths.push(first.path);
  const key=generatedObjectKey(first.path);assert.ok(key);
  const bytes=await store.get(key,12*1024*1024);assert.deepEqual(bytes,png);
  const different=Buffer.from(png);different[different.length-1]^=1;
  await assert.rejects(()=>store.putGenerated(key,different),/already exists/);
  assert.deepEqual(await store.get(key,12*1024*1024),png);
  // Exercise two adapter instances in the same API process. Only one writer
  // may acquire the key lease, including while its HEAD is outstanding.
  const concurrentPath='/media/story/generated/'+randomUUID()+'.png';
  paths.push(concurrentPath);
  const concurrentKey=generatedObjectKey(concurrentPath);assert.ok(concurrentKey);
  const secondStore=createGeneratedS3(settings);
  try{
   const results=await Promise.allSettled([store.putGenerated(concurrentKey,png),secondStore.putGenerated(concurrentKey,different)]);
   assert.equal(results[0].status,'fulfilled');
   assert.equal(results[1].status,'rejected');
   assert.deepEqual(await secondStore.get(concurrentKey,12*1024*1024),png);
  }finally{secondStore.close()}
  assert.equal(await verifyStoryMediaFile(first.path,'image'),true);
  assert.equal(await fingerprintStoryImage(first.path),createHash('sha256').update(png).digest('hex'));
  const catalog=await scanStoryMedia();assert.ok(catalog.files.some(f=>f.path===first.path&&f.bytes===png.length));
  const response=await fetch(url+first.path);assert.equal(response.status,200);assert.equal(response.headers.get('content-type'),'image/png');assert.deepEqual(Buffer.from(await response.arrayBuffer()),png);
  const second=await generateStudioImage({prompt:'fixture',confirmed:true,references:[first.path],referenceConfirmed:true},config,async(_url,init)=>{
   assert.ok(init?.body instanceof FormData);const ref=init.body.getAll('image[]')[0];assert.ok(ref instanceof Blob);assert.deepEqual(Buffer.from(await ref.arrayBuffer()),png);return fixture();
  },root);
  paths.push(second.path);
  const {mkdir}=await import('node:fs/promises');await mkdir(join(tmp,'generated'));await writeFile(join(tmp,'generated','legacy.png'),png);
  const legacy=await fetch(url+'/media/story/generated/legacy.png');assert.equal(legacy.status,200);assert.deepEqual(Buffer.from(await legacy.arrayBuffer()),png);
  const absent=await fetch(url+'/media/story/generated/00000000-0000-0000-0000-000000000000.png');assert.equal(absent.status,404);
 }finally{
  try{for(const path of paths){const key=generatedObjectKey(path);if(key)await cleaner.send(new DeleteObjectCommand({Bucket:settings.bucket,Key:key}))}}
  finally{cleaner.destroy();server.close();await rm(tmp,{recursive:true,force:true})}
 }
});
