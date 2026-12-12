import { createHash } from 'node:crypto';
import { readFileSync, statSync } from 'node:fs';
import { resolve } from 'node:path';
import { config } from 'dotenv';
import { Prisma, PrismaClient } from '@prisma/client';
import { parseCsv } from './vocabulary-profile-import';
import { normalizeWord } from '../../../shared/normalize';
export const dictionarySource={sourceUrl:'https://github.com/skywind3000/ECDICT',license:'MIT (upstream repository LICENSE; retain copyright and permission notice). https://github.com/skywind3000/ECDICT/blob/master/LICENSE',attribution:'ECDICT contributors; upstream LICENSE copyright (c) 2025 Linwei'} as const;
type Entry={normalized:string;headword:string;translation:string;definition:string;phonetic:string;part:string;exchange:string;sourcePos:string};
// Split logical CSV records without materializing all ~760k row arrays.
function* logicalRecords(text:string){
 let start=0,quoted=false;
 for(let i=0;i<text.length;i++){
  const ch=text[i];
  if(ch==='"'){
   if(quoted&&text[i+1]==='"'){i++;continue}
   quoted=!quoted;
  }else if(!quoted&&(ch==='\n'||ch==='\r')){
   if(i>start)yield text.slice(start,i);
   if(ch==='\r'&&text[i+1]==='\n')i++;
   start=i+1;
  }
 }
 if(quoted)throw Error('Unclosed CSV quote');
 if(start<text.length)yield text.slice(start);
}
export function explicitParts(translation:string){
 const known=new Set<string>();
 for(const line of translation.replace(/\\n/g,'\n').split(/\r?\n/)){
  const match=line.trim().match(/^(n|v|vt|vi|adj|adv|prep|conj|pron|det|num|int|interj|art|aux|modal)\.(?:\s|$|[\u3400-\u9fff])/i);
  if(match)known.add(match[1].toLowerCase()+'.');
 }
 return [...known].join('; ');
}
export function selectDictionaryEntries(text:string,targets:ReadonlySet<string>){
 const required=['word','phonetic','definition','translation','pos','exchange'];
 let indexes:Record<string,number>|undefined, width=0,sourceRows=0;
 const entries=new Map<string,Entry>(),ambiguous=new Set<string>();
 for(const line of logicalRecords(text.replace(/^\uFEFF/,''))){
  const row=parseCsv(line)[0];if(!row)continue;
  if(!indexes){
   if(new Set(row).size!==row.length||required.some(x=>!row.includes(x)))throw Error('Unexpected ECDICT header');
   indexes=Object.fromEntries(required.map(x=>[x,row.indexOf(x)]));width=row.length;continue;
  }
  sourceRows++;
  if(row.length!==width)throw Error('Malformed ECDICT row '+(sourceRows+1));
  const get=(key:string)=>row[indexes![key]];
  const headword=get('word'),normalized=normalizeWord(headword);
  if(!targets.has(normalized)||ambiguous.has(normalized))continue;
  const translation=get('translation').replace(/\\n/g,'\n').trim();
  const value:Entry={normalized,headword,translation,definition:get('definition').replace(/\\n/g,'\n').trim(),phonetic:get('phonetic').trim(),part:explicitParts(translation),sourcePos:get('pos'),exchange:get('exchange')};
  const existing=entries.get(normalized);
  if(existing&&JSON.stringify(existing)!==JSON.stringify(value)){entries.delete(normalized);ambiguous.add(normalized);continue}
  entries.set(normalized,value);
 }
 if(!indexes||!sourceRows)throw Error('Empty ECDICT file');
 return {entries:[...entries.values()],ambiguous:ambiguous.size,sourceRows};
}
export function fillCandidates(row:Entry){
 return {meaning:row.translation.length<=2000?row.translation:'',phonetic:row.phonetic.length<=200?row.phonetic:'',part:row.part.length<=100?row.part:''};
}
export async function applyDictionary(db:PrismaClient,sourceSha256:string,entries:Entry[]){
 const id='ecdict-v1-'+sourceSha256;
 return db.$transaction(async tx=>{
  await tx.dictionaryImportSnapshot.upsert({where:{id},create:{id,...dictionarySource,sourceSha256},update:{}});
  const stats={matched:entries.length,meaning:0,phonetic:0,part:0};
  for(const row of entries){
   const candidate=fillCandidates(row),fields:string[]=[];
   await tx.dictionaryEntryReference.upsert({where:{snapshotId_normalized:{snapshotId:id,normalized:row.normalized}},create:{snapshotId:id,...row},update:{}});
   for(const field of ['meaning','phonetic','part'] as const){
    if(!candidate[field])continue;
    const result=await tx.word.updateMany({where:{normalized:row.normalized,[field]:''},data:{[field]:candidate[field]}});
    if(result.count){fields.push(field);stats[field]+=result.count}
   }
   if(fields.length){
    const ref=await tx.dictionaryEntryReference.findUniqueOrThrow({where:{snapshotId_normalized:{snapshotId:id,normalized:row.normalized}}});
    await tx.dictionaryEntryReference.update({where:{snapshotId_normalized:{snapshotId:id,normalized:row.normalized}},data:{filledFields:[...new Set([...ref.filledFields,...fields])]}});
   }
  }
  return {snapshotId:id,...stats};
 },{timeout:600000,isolationLevel:Prisma.TransactionIsolationLevel.Serializable});
}
export async function dictionaryReferences(db:PrismaClient,id:string){
 const word=await db.word.findUnique({where:{id},select:{normalized:true,meaning:true,part:true,phonetic:true}});
 if(!word)return null;
 return {word,entries:await db.dictionaryEntryReference.findMany({where:{normalized:word.normalized},include:{snapshot:true},orderBy:{snapshot:{importedAt:'desc'}},take:10})};
}
async function main(){
 const [file,flag,...rest]=process.argv.slice(2);
 if(!file||file.startsWith('-')||rest.length||(flag!==undefined&&flag!=='--apply'))throw Error('Usage: ecdict-import <ecdict.csv> [--apply]');
 const path=resolve(file);if(statSync(path).size>256*1024*1024)throw Error('CSV exceeds 256 MiB');
 const bytes=readFileSync(path),sourceSha256=createHash('sha256').update(bytes).digest('hex');
 config({path:resolve(__dirname,'../../../../../../.env')});const db=new PrismaClient();
 try{
  const words=await db.word.findMany({select:{normalized:true,meaning:true,part:true,phonetic:true}});
  const plan=selectDictionaryEntries(new TextDecoder('utf-8',{fatal:true}).decode(bytes),new Set(words.map(w=>w.normalized)));
  const byKey=new Map(words.map(w=>[w.normalized,w]));const pending={meaning:0,part:0,phonetic:0};
  for(const row of plan.entries){const word=byKey.get(row.normalized)!,candidate=fillCandidates(row);for(const field of ['meaning','part','phonetic'] as const)if(!word[field]&&candidate[field])pending[field]++}
  console.log(JSON.stringify({mode:flag?'apply':'preview',sourceSha256,sourceRows:plan.sourceRows,matched:plan.entries.length,ambiguous:plan.ambiguous,pending},null,2));
  if(flag)console.log(JSON.stringify(await applyDictionary(db,sourceSha256,plan.entries),null,2));
 }finally{await db.$disconnect()}
}
if(require.main===module)void main().catch(e=>{console.error(e instanceof Error?e.message:e);process.exitCode=1});
