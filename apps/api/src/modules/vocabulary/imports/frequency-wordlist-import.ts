import { createHash } from 'node:crypto';
import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { config } from 'dotenv';
import { PrismaClient } from '@prisma/client';
import { applyExamBanks } from './exam-wordlist-import';

export const frequencySource={
 id:'wordfreq-en-3.1.1',version:'3.1.1',wordlist:'large',
 sourceUrl:'https://pypi.org/project/wordfreq/3.1.1/',
 noticeUrl:'https://github.com/rspeer/wordfreq/blob/master/NOTICE.md',
 license:'CC BY-SA 4.0 (derived data); Apache-2.0 (upstream code)',
 attribution:'Robyn Speer, wordfreq 3.1.1; filtered English large surface-form list',
 filter:'ascii-lowercase-letters',count:10000
} as const;

type FrequencyRow={word:string;rank:number;sourceRank:number;zipf:number};
function record(value:unknown):Record<string,unknown>{
 if(!value||typeof value!=='object'||Array.isArray(value))throw Error('Invalid frequency record');
 return value as Record<string,unknown>;
}

export function parseFrequencySnapshot(raw:unknown):FrequencyRow[]{
 const x=record(raw);
 if(x.format!=='lingolife-wordfreq-en-v1'||x.version!==frequencySource.version||x.wordlist!==frequencySource.wordlist||x.filter!==frequencySource.filter||!Array.isArray(x.rows)||x.rows.length!==frequencySource.count)throw Error('Invalid frequency snapshot metadata or row count');
 const seen=new Set<string>();
 let previousSourceRank=0;
 return x.rows.map((value,index)=>{
  const row=record(value);
  const {word,rank,sourceRank,zipf}=row;
  if(typeof word!=='string'||!(/^[a-z]+$/u.test(word))||word.length>200||seen.has(word)||rank!==index+1||typeof sourceRank!=='number'||!Number.isSafeInteger(sourceRank)||sourceRank<=previousSourceRank||sourceRank>50000||typeof zipf!=='number'||!Number.isFinite(zipf)||zipf<0||zipf>9)throw Error('Invalid or duplicate frequency row '+(index+1));
  seen.add(word);previousSourceRank=sourceRank;
  return {word,rank:index+1,sourceRank,zipf};
 });
}

export function planFrequencyBanks(raw:unknown){
 const rows=parseFrequencySnapshot(raw);
 // Canonical content digest: equivalent JSON formatting produces the same immutable bank names.
 const snapshot=createHash('sha256').update(JSON.stringify({source:frequencySource,rows})).digest('hex');
 const banks=Array.from({length:10},(_,i)=>{
  const start=i*1000+1,end=(i+1)*1000;
  return {name:'通用英语词频 · wordfreq 3.1.1 · '+String(start).padStart(5,'0')+'–'+String(end).padStart(5,'0')+' ['+snapshot+']',words:rows.slice(start-1,end).map(r=>r.word)};
 });
 return {snapshot,banks,source:frequencySource};
}

async function main(){
 const args=process.argv.slice(2);
 if(!args[0]||args[0].startsWith('-')||args.length>2||(args.length===2&&args[1]!=='--apply'))throw Error('Usage: frequency-wordlist-import <snapshot.json> [--apply]');
 const bytes=readFileSync(resolve(args[0]));
 if(bytes.length>8*1024*1024)throw Error('Frequency snapshot exceeds 8 MiB');
 const plan=planFrequencyBanks(JSON.parse(new TextDecoder('utf-8',{fatal:true}).decode(bytes)));
 console.log(JSON.stringify({mode:args[1]==='--apply'?'apply':'preview',snapshot:plan.snapshot,source:plan.source,bands:plan.banks.map(b=>({name:b.name,count:b.words.length}))},null,2));
 if(args[1]!=='--apply')return;
 config({path:resolve(__dirname,'../../../../../../.env')});
 const db=new PrismaClient();
 try{console.log(JSON.stringify(await applyExamBanks(db,plan),null,2))}finally{await db.$disconnect()}
}
if(require.main===module)void main().catch(e=>{console.error(e instanceof Error?e.message:e);process.exitCode=1});
