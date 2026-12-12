import test from 'node:test';
import assert from 'node:assert/strict';
import express from 'express';
import {once} from 'node:events';
import {mkdtemp,mkdir,writeFile,rm,readFile,symlink} from 'node:fs/promises';
import {join} from 'node:path';
import {tmpdir} from 'node:os';
import {randomUUID} from 'node:crypto';
import {S3Client,CreateBucketCommand} from '@aws-sdk/client-s3';
import {createGeneratedS3,parseS3Settings} from './studio-generated-s3';
import {storyObjectKey} from './studio-media-path';
import {storyMediaMiddleware,mediaRange} from './studio-generated-media-http';
import {inventoryMedia,migrateMedia,exportMedia,restoreMedia} from './studio-media-recovery';
test('full media key and range validation',()=>{
 assert.equal(storyObjectKey('/media/story/A2/cover.webp'),'A2/cover.webp');
 for(const path of ['/media/story/../a.mp3','/media/story/.hidden/a.png','/media/story/a.svg','/media/story/a%2fb.png','/media/story/a.constructor'])assert.equal(storyObjectKey(path),null);
 assert.deepEqual(mediaRange('bytes=-2',10),{start:8,end:9});
 assert.deepEqual(mediaRange('bytes=2-',10),{start:2,end:9});
 assert.throws(()=>mediaRange('bytes=0-1,3-4',10));
 assert.throws(()=>mediaRange('bytes=10-',10));
});
test('real Garage full-media copy, stream ranges, backup and restore',{skip:process.env.LINGO_S3_INTEGRATION!=='1'},async()=>{
 const cfg=parseS3Settings(process.env);assert.ok(cfg);
 const admin=new S3Client({endpoint:cfg.endpoint,region:cfg.region,forcePathStyle:true,credentials:{accessKeyId:cfg.accessKeyId,secretAccessKey:cfg.secretAccessKey},requestChecksumCalculation:'WHEN_REQUIRED'});
 const sourceBucket='all-source-'+randomUUID(),targetBucket='all-restore-'+randomUUID();
 const source=createGeneratedS3({...cfg,bucket:sourceBucket}),target=createGeneratedS3({...cfg,bucket:targetBucket});
 const tmp=await mkdtemp(join(tmpdir(),'all-media-')),local=join(tmp,'legacy'),backup=join(tmp,'backup');
 const app=express();app.use('/media/story',storyMediaMiddleware(local,source));const server=app.listen(0,'127.0.0.1');
 try{
  await once(server,'listening');const address=server.address();assert.ok(address&&typeof address!=='string');const url='http://127.0.0.1:'+address.port;
  await admin.send(new CreateBucketCommand({Bucket:sourceBucket}));await admin.send(new CreateBucketCommand({Bucket:targetBucket}));
  await mkdir(join(local,'A2'),{recursive:true});
  // Byte transport fixtures, not codec decoding tests. Include >12 MiB video.
  const fixtures=[['cover.webp',Buffer.from('RIFFabcdWEBP')],['cover.jpg',Buffer.from([255,216,255,217])],['cover.avif',Buffer.from('avif-fixture')],['scene.gif',Buffer.from('GIF89a')],['voice.mp3',Buffer.from('ID3sample')],['voice.wav',Buffer.from('RIFFsampleWAVE')],['scene.mp4',Buffer.alloc(13*1024*1024,37)],['scene.webm',Buffer.from('webm-fixture')],['caption.vtt',Buffer.from('WEBVTT\n\n')],['caption.srt',Buffer.from('1\n00:00:00,000 --> 00:00:01,000\nHello\n')]] as const;
  for(const [name,bytes] of fixtures)await writeFile(join(local,'A2',name),bytes);
  await writeFile(join(local,'A2','ignored.svg'),'ignored');
  await symlink(join(local,'A2','cover.jpg'),join(local,'A2','link.jpg'));
  const plan=await inventoryMedia(local);assert.equal(plan.manifest.entries.length,fixtures.length);assert.ok(plan.skipped.includes('A2/link.jpg'));
  assert.equal((await migrateMedia(local,source)).pending,fixtures.length);
  assert.equal((await migrateMedia(local,source,true)).copied,fixtures.length);
  assert.equal((await migrateMedia(local,source,true)).identical,fixtures.length);
  const mp4='/media/story/A2/scene.mp4';
  const partial=await fetch(url+mp4,{headers:{Range:'bytes=100-199'}});assert.equal(partial.status,206);assert.equal(partial.headers.get('content-range'),'bytes 100-199/'+13*1024*1024);assert.deepEqual(Buffer.from(await partial.arrayBuffer()),Buffer.alloc(100,37));
  const bad=await fetch(url+mp4,{headers:{Range:'bytes=999999999-'}});assert.equal(bad.status,416);
  const head=await fetch(url+mp4,{method:'HEAD'});assert.equal(head.headers.get('content-length'),String(13*1024*1024));
  const full=await fetch(url+'/media/story/A2/caption.vtt');assert.equal(full.status,200);assert.equal(await full.text(),'WEBVTT\n\n');
  await writeFile(join(local,'A2','local.mp3'),'local');const fallback=await fetch(url+'/media/story/A2/local.mp3');assert.equal(await fallback.text(),'local');
  assert.equal((await fetch(url+'/media/story/A2/ignored.svg')).status,404);
  const manifest=await exportMedia(source,backup);assert.equal(manifest.entries.length,fixtures.length);
  await writeFile(join(backup,'A2','cover.jpg'),'tampered');await assert.rejects(()=>restoreMedia(target,backup,manifest,true),/Source changed/);
  assert.equal((await target.list()).files.length,0);
  await writeFile(join(backup,'A2','cover.jpg'),fixtures[1][1]);
  assert.equal((await restoreMedia(target,backup,manifest,true)).copied,fixtures.length);
  for(const [name,bytes] of fixtures){assert.deepEqual(await target.get('A2/'+name,bytes.length),bytes);assert.deepEqual(await readFile(join(local,'A2',name)),bytes)}
  console.log('PASS: all-media streaming, range/HEAD/416, local fallback, verified copy and restore');
 }finally{source.close();target.close();admin.destroy();server.close();await rm(tmp,{recursive:true,force:true})}
});
