import test from 'node:test';
import assert from 'node:assert/strict';
import {mkdtemp,mkdir,writeFile,readFile,rm} from 'node:fs/promises';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import {randomUUID} from 'node:crypto';
import {S3Client,CreateBucketCommand} from '@aws-sdk/client-s3';
import {createGeneratedS3,parseS3Settings} from './studio-generated-s3';
import {migrateGenerated,exportGenerated,restoreGenerated} from './studio-media-recovery';

const png=Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8/x8AAwMCAO+/Z1sAAAAASUVORK5CYII=','base64');
test('isolated real Garage: historical copy, conflict, backup and restore',{skip:process.env.LINGO_S3_INTEGRATION!=='1'},async()=>{
 const cfg=parseS3Settings(process.env);assert.ok(cfg);
 const admin=new S3Client({endpoint:cfg.endpoint,region:cfg.region,forcePathStyle:true,credentials:{accessKeyId:cfg.accessKeyId,secretAccessKey:cfg.secretAccessKey},requestChecksumCalculation:'WHEN_REQUIRED'});
 const sourceBucket='media-source-'+randomUUID(),restoreBucket='media-restore-'+randomUUID();
 const source=createGeneratedS3({...cfg,bucket:sourceBucket}),target=createGeneratedS3({...cfg,bucket:restoreBucket});
 const tmp=await mkdtemp(join(tmpdir(),'media-recovery-'));
 const local=join(tmp,'legacy'),backup=join(tmp,'backup'),id=randomUUID(),path='/media/story/generated/'+id+'.png',name='generated/'+id+'.png';
 try{
  await admin.send(new CreateBucketCommand({Bucket:sourceBucket}));await admin.send(new CreateBucketCommand({Bucket:restoreBucket}));
  await mkdir(join(local,'generated'),{recursive:true});await writeFile(join(local,name),png);await writeFile(join(local,'generated','legacy.jpg'),png);
  const plan=await migrateGenerated(local,source);assert.equal(plan.pending,1);assert.equal(await source.get(name,1024),null);assert.deepEqual(plan.skipped,['legacy.jpg']);
  assert.equal((await migrateGenerated(local,source,true)).copied,1);
  assert.equal((await migrateGenerated(local,source,true)).identical,1);
  const altered=Buffer.from(png);altered[altered.length-1]^=1;
  await writeFile(join(local,name),altered);
  await assert.rejects(()=>migrateGenerated(local,source,true),/Destination conflict/);
  assert.deepEqual(await source.get(name,1024),png);
  await writeFile(join(local,name),png);
  const manifest=await exportGenerated(source,backup);assert.equal(manifest.entries.length,1);assert.equal(manifest.entries[0].path,path);
  assert.deepEqual(await readFile(join(local,name)),png);
  await writeFile(join(backup,name),altered);
  await assert.rejects(()=>restoreGenerated(target,backup,manifest,true),/Source changed/);
  assert.equal(await target.get(name,1024),null);
  await writeFile(join(backup,name),png);
  assert.equal((await restoreGenerated(target,backup,manifest)).pending,1);
  assert.equal((await restoreGenerated(target,backup,manifest,true)).copied,1);
  assert.deepEqual(await target.get(name,1024),png);
  // Export the exact path/hash fixture for the joint PostgreSQL rehearsal.
  if(process.env.LINGO_RECOVERY_RECEIPT)await writeFile(process.env.LINGO_RECOVERY_RECEIPT,JSON.stringify({path,sha256:manifest.entries[0].sha256,bucket:restoreBucket}),{flag:'wx'});
  console.log('PASS: dry-run, copy, idempotency, conflict, source retention, manifest tamper rejection, isolated restore');
 }finally{source.close();target.close();admin.destroy();await rm(tmp,{recursive:true,force:true})}
});
