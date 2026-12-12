import { createHash } from 'node:crypto';
import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { config } from 'dotenv';
import { Prisma, PrismaClient } from '@prisma/client';
import { normalizeStoryTerm } from '../../story/story-forms';
import { registerLexemes } from '../../../shared/shared-lexicon';

export const profileSources=[
 {id:'cefrj-1.5',title:'CEFR-J Wordlist',version:'1.5',file:'cefrj-vocabulary-profile-1.5.csv',blobSha:'e89799a7f91a8ae5540e722874edf9158ef8685b',sourceUrl:'https://github.com/openlanguageprofiles/olp-en-cefrj/blob/master/cefrj-vocabulary-profile-1.5.csv',license:'CEFR-J terms: research/commercial use with proper citation; copyright Tono Laboratory, TUFS. https://github.com/openlanguageprofiles/olp-en-cefrj#terms-of-use',attribution:'The CEFR-J Wordlist Version 1.5. Compiled by Yukio Tono, Tokyo University of Foreign Studies. Retrieved from https://github.com/openlanguageprofiles/olp-en-cefrj on 09/12/2026; upstream references 20/01/2020.',levels:['A1','A2','B1','B2'],expected:7799},
 {id:'octanove-1.0',title:'Octanove Vocabulary Profile C1/C2',version:'1.0',file:'octanove-vocabulary-profile-c1c2-1.0.csv',blobSha:'3a0505e98c9a6ef92be32466e43de4b7f14683d0',sourceUrl:'https://github.com/openlanguageprofiles/olp-en-cefrj/blob/master/octanove-vocabulary-profile-c1c2-1.0.csv',license:'CC BY-SA 4.0 https://creativecommons.org/licenses/by-sa/4.0/',attribution:'Octanove Labs, Octanove Vocabulary Profile C1/C2 Version 1.0, retrieved 09/12/2026 from https://github.com/openlanguageprofiles/olp-en-cefrj. Original CSV unchanged.',levels:['C1','C2'],expected:2136}
] as const;
type Source=typeof profileSources[number];
export function parseCsv(text:string):string[][]{
 const rows:string[][]=[];let row:string[]=[],value='',quoted=false,closed=false;
 const field=()=>{row.push(value);value='';closed=false};
 const finish=()=>{field();if(row.some(x=>x!==''))rows.push(row);row=[]};
 for(let i=0;i<text.length;i++){
  const c=text[i];
  if(quoted){if(c==='"'&&text[i+1]==='"'){value+='"';i++}else if(c==='"'){quoted=false;closed=true}else value+=c;continue}
  if(c===','){field();continue}
  if(c==='\r'||c==='\n'){if(c==='\r'&&text[i+1]==='\n')i++;finish();continue}
  if(closed)throw Error('Unexpected characters after quoted CSV field');
  if(c==='"'){if(value)throw Error('Unexpected CSV quote');quoted=true;continue}
  value+=c;
 }
 if(quoted)throw Error('Unclosed CSV field');
 if(value||row.length||closed)finish();
 return rows;
}
export function parseProfile(bytes:Buffer,source:Source){
 const sha=createHash('sha1').update('blob '+bytes.length+'\0').update(bytes).digest('hex');
 if(sha!==source.blobSha)throw Error(source.id+' CSV checksum mismatch; retain original file bytes');
 const [header,...rows]=parseCsv(bytes.toString('utf8').replace(/^\uFEFF/,''));
 if(header?.slice(0,3).join(',')!=='headword,pos,CEFR'||rows.length!==source.expected)throw Error(source.id+' CSV header or count mismatch');
 const entries=rows.map((row,index)=>{
  const [headword,pos,cefr]=row,lexemeKey=normalizeStoryTerm(headword||'');
  if(row.length!==header.length||!lexemeKey||!source.levels.some(l=>l===cefr))throw Error(source.id+' invalid record '+(index+2));
  return {sourceId:source.id,rowNumber:index+2,lexemeKey,headword,pos,cefr,metadata:Object.fromEntries(header.slice(3).map((k,i)=>[k,row[i+3]])) as Prisma.InputJsonObject};
 });
 return entries;
}
export async function importVocabularyProfiles(db:PrismaClient){
 const data=profileSources.map(source=>({source,rows:parseProfile(readFileSync(resolve(__dirname,'../../../../../../packages/db/content/cefr',source.file)),source)}));
 return db.$transaction(async tx=>{
  for(const {source,rows} of data){
   const existing=await tx.vocabularyProfileSource.findUnique({where:{id:source.id}});
   if(existing&&existing.blobSha!==source.blobSha)throw Error('Source version checksum conflict: '+source.id);
   await tx.vocabularyProfileSource.upsert({where:{id:source.id},create:{id:source.id,title:source.title,version:source.version,sourceUrl:source.sourceUrl,license:source.license,attribution:source.attribution,blobSha:source.blobSha},update:{}});
   await registerLexemes(tx,rows.map(r=>({text:r.headword})));
   for(let i=0;i<rows.length;i+=500)await tx.lexemeProfile.createMany({data:rows.slice(i,i+500),skipDuplicates:true});
   if(await tx.lexemeProfile.count({where:{sourceId:source.id}})!==source.expected)throw Error('Profile row count mismatch: '+source.id);
  }
  return {sources:data.map(({source,rows})=>({id:source.id,rows:rows.length})),total:data.reduce((n,d)=>n+d.rows.length,0)};
 },{timeout:120000,isolationLevel:Prisma.TransactionIsolationLevel.Serializable});
}
async function main(){
 config({path:resolve(__dirname,'../../../../../../.env')});
 const db=new PrismaClient();
 try{console.log(JSON.stringify(await importVocabularyProfiles(db),null,2))}finally{await db.$disconnect()}
}
if(require.main===module)void main().catch(e=>{console.error(e instanceof Error?e.message:e);process.exitCode=1});
