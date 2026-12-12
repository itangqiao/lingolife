import { writeFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { config } from 'dotenv';
import { PrismaClient } from '@prisma/client';
import { decodeRevision, revisionInclude } from './story-store';

async function main(){
 config({path:resolve(__dirname,'../../../../../.env')});
 const [filename,...flags]=process.argv.slice(2);
 if(!filename||flags.some(f=>f!=='--drafts'))throw Error('用法：npm run story:export -- <新JSON文件> [--drafts]');
 const drafts=flags.includes('--drafts'),db=new PrismaClient();
 try{
  const [seasons,assets,chapters]=await db.$transaction([
   db.storySeason.findMany({orderBy:{level:'asc'},include:{volumes:{orderBy:{number:'asc'}}}}),
   db.storyAsset.findMany({orderBy:{key:'asc'}}),
   db.storyChapter.findMany({orderBy:[{level:'asc'},{chapterIndex:'asc'}],include:{revisions:{where:drafts?{}:{publishedAt:{not:null}},orderBy:{version:'desc'},take:1,include:revisionInclude}}})
  ]);
  const bundle={format:1,seasons:seasons.map(s=>({level:s.level,title:s.title,summary:s.summary,art:s.coverAssetKey,volumes:s.volumes.map(v=>({id:v.number,title:v.title}))})),assets,chapters:chapters.flatMap(c=>c.revisions.map(r=>({...decodeRevision(r),level:c.level,index:c.chapterIndex,volume:c.volumeNumber})))};
  const destination=resolve(process.env.INIT_CWD||process.cwd(),filename);
  writeFileSync(destination,JSON.stringify(bundle,null,2)+'\n',{flag:'wx'});
  console.log('Exported '+bundle.chapters.length+' chapters to '+destination);
 }finally{await db.$disconnect()}
}
if(require.main===module)void main().catch(e=>{console.error(e instanceof Error?e.message:e);process.exitCode=1});
