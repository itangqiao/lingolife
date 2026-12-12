import { createHash } from 'node:crypto';
import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { config } from 'dotenv';
import { Prisma, PrismaClient } from '@prisma/client';
import { parseCsv } from './vocabulary-profile-import';
import { applyBankPlan } from './exam-wordlist-import';
import { normalizeStoryTerm } from '../../story/story-forms';

export const oancSource={
 sourceKey:'lingevo-oanc-written',sourceUrl:'https://lingevo.com/resources/oanc/oanc_wordfreq_written.csv',
 license:'Unrestricted use and redistribution including commercial use; retain credit. https://lingevo.com/resources/ ; https://anc.org/data/oanc/',
 attribution:'Word lists by Lingevo (lingevo.com). Contains data derived from the Open American National Corpus (OANC), https://anc.org/data/oanc/',
 unit:'lemma',methodVersion:'v1'
} as const;
const genres=['magazine','academic','travel','government','fiction','letters'] as const;
const required=['lemma','pos','count','per_million','genres_present',...genres.map(x=>'n_'+x)];
type Detail={pos:string;count:number;perMillion:number;genresPresent:number;genres:Record<string,number>};
function uint(s:string,max=10000000){if(!/^\d+$/.test(s))throw Error('Invalid unsigned integer: '+s);const n=Number(s);if(!Number.isSafeInteger(n)||n>max)throw Error('Integer out of range');return n;}
function frequency(s:string){if(!/^\d+(?:\.\d+)?$/.test(s))throw Error('Invalid frequency: '+s);const n=Number(s);if(!Number.isFinite(n)||n>1000000)throw Error('Frequency out of range');return n;}
export function parseOancWritten(text:string,limit=10000){
 if(!Number.isInteger(limit)||limit<1||limit>10000)throw Error('Invalid lemma limit');
 const [header,...rows]=parseCsv(text.replace(/^\uFEFF/,''));
 if(!header||new Set(header).size!==header.length||required.some(h=>!header.includes(h)))throw Error('Unexpected OANC CSV header');
 const indexes=Object.fromEntries(required.map(h=>[h,header.indexOf(h)]));
 const groups=new Map<string,{count:number;perMillion:number;details:Detail[]}>();
 const seen=new Set<string>();
 for(const [i,row] of rows.entries()){
  if(row.length!==header.length)throw Error('Invalid row '+(i+2));
  const get=(h:string)=>row[indexes[h]];
  const rawLemma=get('lemma'),lemma=normalizeStoryTerm(rawLemma),pos=get('pos');
  if(!lemma||lemma.length>200||/[\u0000-\u001f\u007f]/u.test(rawLemma)||!(/^[A-Z][A-Z0-9_-]{0,31}$/.test(pos)))throw Error('Invalid lemma/POS at row '+(i+2));
  const count=uint(get('count')),perMillion=frequency(get('per_million')),genresPresent=uint(get('genres_present'),genres.length);
  if(count<3)throw Error('Unexpected low-count row '+(i+2));
  const genreCounts=Object.fromEntries(genres.map(g=>[g,uint(get('n_'+g))]));
  const key=JSON.stringify([lemma,pos]);
  if(seen.has(key))throw Error('Duplicate normalized lemma/POS '+lemma+' '+pos);
  seen.add(key);
  if(!/^[a-z]+(?:[-'][a-z]+)*$/.test(lemma))continue;
  const group=groups.get(lemma)??{count:0,perMillion:0,details:[]};
  group.count+=count;group.perMillion+=perMillion;
  if(group.count>2147483647||group.perMillion>1000000)throw Error('Aggregate overflow');
  group.details.push({pos,count,perMillion,genresPresent,genres:genreCounts});
  groups.set(lemma,group);
 }
 if(groups.size<limit)throw Error('Insufficient unique lemmas: '+groups.size);
 const ranked=[...groups].sort(([a,x],[b,y])=>y.count-x.count||(a<b?-1:a>b?1:0)).slice(0,limit)
  .map(([lexemeKey,g],i)=>({lexemeKey,rank:i+1,count:g.count,perMillion:g.perMillion,details:g.details.sort((a,b)=>a.pos<b.pos?-1:a.pos>b.pos?1:0)}));
 return {sourceRows:rows.length,eligibleLemmas:groups.size,ranked};
}
export function planOancBanks(bytes:Buffer){
 if(bytes.length>16*1024*1024)throw Error('CSV exceeds 16 MiB');
 const parsed=parseOancWritten(new TextDecoder('utf-8',{fatal:true}).decode(bytes));
 const sourceSha256=createHash('sha256').update(bytes).digest('hex');
 const id='oanc-written-v1-'+sourceSha256;
 const banks=Array.from({length:10},(_,i)=>({name:'通用英语词频 · OANC · '+String(i*1000+1).padStart(5,'0')+'–'+String((i+1)*1000).padStart(5,'0')+' ['+sourceSha256+']',words:parsed.ranked.slice(i*1000,(i+1)*1000).map(r=>r.lexemeKey)}));
 return {...parsed,banks,snapshot:{id,...oancSource,sourceSha256,sourceRows:parsed.sourceRows}};
}
export type FrequencyPlan={banks:{name:string;words:string[]}[];snapshot:{id:string;sourceKey:string;sourceUrl:string;license:string;attribution:string;unit:string;methodVersion:string;sourceSha256:string;sourceRows:number};ranked:{lexemeKey:string;rank:number;count:number;perMillion:number;details:Prisma.InputJsonValue}[]};
export async function importOancBanks(db:PrismaClient,plan:FrequencyPlan){
 return db.$transaction(async tx=>{
  const bankResult=await applyBankPlan(tx,plan);
  const source=await tx.vocabularyFrequencySnapshot.upsert({where:{id:plan.snapshot.id},create:plan.snapshot,update:{}});
  if(source.sourceSha256!==plan.snapshot.sourceSha256||source.methodVersion!==plan.snapshot.methodVersion||source.sourceRows!==plan.snapshot.sourceRows)throw Error('Snapshot metadata conflict');
  for(let i=0;i<plan.ranked.length;i+=500)await tx.lexemeFrequency.createMany({data:plan.ranked.slice(i,i+500).map(r=>({...r,snapshotId:source.id})),skipDuplicates:true});
  const saved=await tx.lexemeFrequency.findMany({where:{snapshotId:source.id},orderBy:{rank:'asc'}});
  // Decimal values summed in JavaScript can round by a few IEEE-754 bits
  // when Prisma/PostgreSQL serializes them. Do not relax identity, rank or count.
  if(saved.length!==plan.ranked.length||saved.some((r,i)=>{
   const expected=plan.ranked[i];
   const tolerance=4*Number.EPSILON*Math.max(Math.abs(r.perMillion),Math.abs(expected.perMillion));
   return r.lexemeKey!==expected.lexemeKey||r.rank!==expected.rank||r.count!==expected.count
    ||!Number.isFinite(r.perMillion)||!Number.isFinite(expected.perMillion)
    ||Math.abs(r.perMillion-expected.perMillion)>tolerance;
  }))throw Error('Frequency snapshot mismatch');
  return {...bankResult,snapshotId:source.id,ranked:saved.length};
 },{timeout:120000,isolationLevel:Prisma.TransactionIsolationLevel.Serializable});
}
async function main(){
 const [file,flag,...rest]=process.argv.slice(2);
 if(!file||file.startsWith('-')||rest.length||(flag!==undefined&&flag!=='--apply'))throw Error('Usage: oanc-frequency-import <written.csv> [--apply]');
 const plan=planOancBanks(readFileSync(resolve(file)));
 console.log(JSON.stringify({mode:flag?'apply':'preview',snapshot:plan.snapshot,eligibleLemmas:plan.eligibleLemmas,bands:plan.banks.map(b=>({name:b.name,count:b.words.length})),sample:plan.ranked.slice(0,5)},null,2));
 if(flag!=='--apply')return;
 config({path:resolve(__dirname,'../../../../../../.env')});
 const db=new PrismaClient();
 try{console.log(JSON.stringify(await importOancBanks(db,plan),null,2))}finally{await db.$disconnect()}
}
if(require.main===module)void main().catch(e=>{console.error(e instanceof Error?e.message:e);process.exitCode=1});
