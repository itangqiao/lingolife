import { createHash } from 'node:crypto';
import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { config } from 'dotenv';
import { PrismaClient } from '@prisma/client';
import { parseCsv } from './vocabulary-profile-import';
import { importOancBanks, oancSource, type FrequencyPlan } from './oanc-frequency-import';
import { normalizeStoryTerm } from '../../story/story-forms';
export function parseSpoken(text:string,limit=10000){
 if(!Number.isInteger(limit)||limit<1||limit>10000)throw Error('Invalid limit');
 const [header,...rows]=parseCsv(text.replace(/^\uFEFF/,''));
 if(header?.join(',')!=='word,count,per_million')throw Error('Unexpected spoken CSV header');
 const seen=new Set<string>();
 const entries=rows.flatMap((row,i)=>{
  if(row.length!==3)throw Error('Invalid spoken row '+(i+2));
  const [word,rawCount,rawFrequency]=row;
  const lexemeKey=normalizeStoryTerm(word),count=Number(rawCount),perMillion=Number(rawFrequency);
  if(!lexemeKey||lexemeKey.length>200||!/^\d+$/.test(rawCount)||!Number.isSafeInteger(count)||count<1||count>2147483647||!/^\d+(?:\.\d+)?$/.test(rawFrequency)||!Number.isFinite(perMillion)||perMillion>1000000)throw Error('Invalid spoken value '+(i+2));
  if(!/^[a-z]+(?:[-'][a-z]+)*$/.test(lexemeKey))return [];
  if(seen.has(lexemeKey))throw Error('Duplicate spoken form '+lexemeKey);
  seen.add(lexemeKey);
  return [{lexemeKey,count,perMillion,details:{surface:word}}];
 });
 if(!entries.length)throw Error('No eligible spoken forms');
 const ranked=entries.sort((a,b)=>b.count-a.count||(a.lexemeKey<b.lexemeKey?-1:a.lexemeKey>b.lexemeKey?1:0)).slice(0,limit).map((x,i)=>({...x,rank:i+1}));
 return {ranked,sourceRows:rows.length,eligibleForms:entries.length};
}
export function planSpoken(bytes:Buffer):FrequencyPlan {
 if(bytes.length>16*1024*1024)throw Error('CSV exceeds 16 MiB');
 const {ranked,sourceRows}=parseSpoken(new TextDecoder('utf-8',{fatal:true}).decode(bytes));
 const sourceSha256=createHash('sha256').update(bytes).digest('hex');
 const banks=Array.from({length:Math.ceil(ranked.length/1000)},(_,i)=>({name:'口语词频 · OANC · '+String(i*1000+1).padStart(5,'0')+'–'+String(Math.min((i+1)*1000,ranked.length)).padStart(5,'0')+' ['+sourceSha256+']',words:ranked.slice(i*1000,(i+1)*1000).map(r=>r.lexemeKey)}));
 return {ranked,banks,snapshot:{...oancSource,sourceKey:'lingevo-oanc-spoken',sourceUrl:'https://lingevo.com/resources/oanc/oanc_wordfreq_spoken.csv',unit:'surface-form',id:'oanc-spoken-v1-'+sourceSha256,sourceSha256,sourceRows}};
}
async function main(){
 const [file,flag,...rest]=process.argv.slice(2);
 if(!file||file.startsWith('-')||rest.length||(flag!==undefined&&flag!=='--apply'))throw Error('Usage: oanc-spoken-import <spoken.csv> [--apply]');
 const plan=planSpoken(readFileSync(resolve(file)));
 console.log(JSON.stringify({mode:flag?'apply':'preview',snapshot:plan.snapshot,ranked:plan.ranked.length,bands:plan.banks.map(b=>({name:b.name,count:b.words.length}))},null,2));
 if(!flag)return;
 config({path:resolve(__dirname,'../../../../../../.env')});const db=new PrismaClient();
 try{console.log(JSON.stringify(await importOancBanks(db,plan),null,2))}finally{await db.$disconnect()}
}
if(require.main===module)void main().catch(e=>{console.error(e instanceof Error?e.message:e);process.exitCode=1});
