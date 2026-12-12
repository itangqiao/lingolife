import {readFile,lstat} from 'node:fs/promises';
import {resolve,join} from 'node:path';
import {config} from 'dotenv';
import {createGeneratedS3,parseS3Settings} from '../../apps/api/src/modules/studio/media/studio-generated-s3';
import {migrateMedia,exportMedia,restoreMedia,inventoryMedia} from '../../apps/api/src/modules/studio/media/studio-media-recovery';

async function main(){
 config({path:resolve(__dirname,'../../.env')});
 const [action,location,flag,...extra]=process.argv.slice(2);
 if(!location||extra.length||!['inventory','migrate','export','restore'].includes(action)||flag&&flag!=='--apply')throw Error('Usage: media-recovery.ts inventory|migrate|export|restore ABSOLUTE_PATH [--apply]');
 if(action==='inventory'){if(flag)throw Error('Inventory is read-only');console.log(JSON.stringify(await inventoryMedia(location),null,2));return}
 if(process.env.LINGO_MEDIA_MAINTENANCE!=='writers-stopped')throw Error('Stop API and all external bucket writers; set LINGO_MEDIA_MAINTENANCE=writers-stopped');
 const settings=parseS3Settings(process.env);if(!settings)throw Error('S3 configuration required');
 const store=createGeneratedS3(settings);
 try{
  if(action==='migrate')console.log(JSON.stringify(await migrateMedia(location,store,flag==='--apply'),null,2));
  else if(action==='export'){if(flag!=='--apply')throw Error('Export requires --apply and a fresh directory');console.log(JSON.stringify(await exportMedia(store,location),null,2))}
  else{
   const path=join(resolve(location),'manifest.json'),stat=await lstat(path);
   if(!stat.isFile()||stat.isSymbolicLink()||stat.size>5*1024*1024)throw Error('Invalid manifest file');
   console.log(JSON.stringify(await restoreMedia(store,location,JSON.parse(await readFile(path,'utf8')),flag==='--apply'),null,2));
  }
 }finally{store.close()}
}
main().catch(e=>{console.error(e instanceof Error?e.message:'Media recovery failed');process.exitCode=1});
