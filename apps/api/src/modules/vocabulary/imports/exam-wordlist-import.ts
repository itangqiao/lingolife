import { createHash } from 'node:crypto';
import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { config } from 'dotenv';
import { Prisma, PrismaClient } from '@prisma/client';
import { normalizeName, normalizeWord } from '../../../shared/normalize';
import { normalizeStoryTerm } from '../../story/story-forms';
import { registerLexemes } from '../../../shared/shared-lexicon';

import { examSources } from '../../../exam-sources';
export { examSources };
type Source=typeof examSources[number];
type Input={source:Source;words:string[]};
export const sourceUrl=(s:Source)=>'https://github.com/busiyiworld/maimemo-export/blob/main/exported/word/'+encodeURIComponent(s.title+'.txt');
export function parseExamWords(text:string){
 const rows=text.replace(/^\uFEFF/,'').split(/\r\n|\n|\r/).map(s=>s.trim()).filter(Boolean);
 const words=new Set<string>();
 for(const row of rows){
  if(row.length>200||!/[a-z]/i.test(row)||/[\u0000-\u001f\u007f]/u.test(row))throw Error('Invalid word-list row: '+row.slice(0,50));
  const key=normalizeWord(row);
  if(key.length>200)throw Error('Word too long');
  words.add(key);
 }
 return {rows:rows.length,words:[...words].sort()};
}
export function readExamSource(bytes:Buffer,source:Source):Input{
 const sha=createHash('sha1').update('blob '+bytes.length+'\0').update(bytes).digest('hex');
 if(sha!==source.sha)throw Error(source.title+' checksum mismatch; download the original TXT bytes');
 const parsed=parseExamWords(new TextDecoder('utf-8',{fatal:true}).decode(bytes));
 if(parsed.rows!==source.rows||parsed.words.length!==source.unique)throw Error(source.title+' count mismatch');
 return {source,words:parsed.words};
}
export function planExamBanks(inputs:Input[]){
 const ids=new Set<string>();
 const membership=new Map<string,{graduate:Set<string>;ielts:Set<string>}>();
 for(const {source,words} of inputs){
  if(ids.has(source.id))throw Error('Duplicate source: '+source.id);
  ids.add(source.id);
  for(const word of words){
   const key=normalizeWord(word);
   if(!key)throw Error('Empty word');
   let entry=membership.get(key);
   if(!entry){entry={graduate:new Set(),ielts:new Set()};membership.set(key,entry)}
   entry[source.exam].add(source.id);
  }
 }
 const snapshot=createHash('sha256').update(JSON.stringify(inputs.map(x=>[x.source.id,x.source.sha]).sort((a,b)=>a[0].localeCompare(b[0])))).digest('hex');
 const entries=[...membership.entries()].sort(([a],[b])=>a<b?-1:a>b?1:0);
 const group=(predicate:(g:number,i:number)=>boolean)=>entries.filter(([,v])=>predicate(v.graduate.size,v.ielts.size)).map(([w])=>w);
 const derived=[
  {name:'雅思考研 · 双侧多源核心',words:group((g,i)=>g>=2&&i>=2)},
  {name:'雅思考研 · 共同词汇',words:group((g,i)=>g>0&&i>0)},
  {name:'考研 · 多源共同收录',words:group(g=>g>=2)},
  {name:'雅思 · 多源共同收录',words:group((g,i)=>i>=2)}
 ];
 const banks=[...derived.map(x=>({name:x.name+' ['+snapshot+']',words:x.words})),...inputs.map(x=>({name:x.source.title+' ['+x.source.sha+']',words:[...new Set(x.words.map(normalizeWord))].sort()}))];
 return {snapshot,banks,summary:{unique:membership.size,graduate:group(g=>g>0).length,ielts:group((g,i)=>i>0).length,derived:derived.map(x=>({name:x.name,words:x.words.length})),sources:inputs.map(x=>({id:x.source.id,exam:x.source.exam,title:x.source.title,url:sourceUrl(x.source),sha:x.source.sha,rows:x.source.rows,unique:x.words.length}))}};
}
export async function applyExamBanks(db:PrismaClient,plan:Pick<ReturnType<typeof planExamBanks>,'banks'>){
 return db.$transaction(tx=>applyBankPlan(tx,plan),{timeout:120000,isolationLevel:Prisma.TransactionIsolationLevel.Serializable});
}
export async function applyBankPlan(tx:Prisma.TransactionClient,plan:Pick<ReturnType<typeof planExamBanks>,'banks'>){
 const all=[...new Set(plan.banks.flatMap(b=>b.words))];
  const ids=new Map<string,string>();let createdWords=0,addedLinks=0;
  for(let i=0;i<all.length;i+=500){
   const keys=all.slice(i,i+500);
   await registerLexemes(tx,keys.map(text=>({text})));
   createdWords+=(await tx.word.createMany({data:keys.map(text=>({text,normalized:normalizeWord(text),lexemeKey:normalizeStoryTerm(text)||null})),skipDuplicates:true})).count;
   const records=await tx.word.findMany({where:{normalized:{in:keys}},select:{id:true,normalized:true}});
   for(const row of records)ids.set(row.normalized,row.id);
  }
  if(ids.size!==all.length)throw Error('Word lookup mismatch');
  for(const item of plan.banks){
   const nameKey=normalizeName(item.name);
   const bank=await tx.bank.upsert({where:{nameKey},create:{name:item.name,nameKey},update:{}});
   for(let i=0;i<item.words.length;i+=500){
    const rows=item.words.slice(i,i+500).map(key=>({bankId:bank.id,wordId:ids.get(key)!}));
    addedLinks+=(await tx.bankWord.createMany({data:rows,skipDuplicates:true})).count;
   }
   if(await tx.bankWord.count({where:{bankId:bank.id}})!==item.words.length)throw Error('Existing snapshot bank has unexpected members: '+item.name);
  }
  // Preserve existing meanings, mastery, review histories and current bank.
  return {createdWords,addedLinks,banks:plan.banks.length};
}
async function main(){
 const args=process.argv.slice(2);
 if(!args[0]||args[0].startsWith('-')||args.length>2||(args.length===2&&args[1]!=='--apply'))throw Error('Usage: exam-wordlist-import <local directory> [--apply]');
 const inputs=examSources.map(source=>readExamSource(readFileSync(resolve(args[0],source.title+'.txt')),source));
 const plan=planExamBanks(inputs);
 console.log(JSON.stringify({mode:args[1]==='--apply'?'apply':'preview',snapshot:plan.snapshot,...plan.summary},null,2));
 if(args[1]!=='--apply')return;
 config({path:resolve(__dirname,'../../../../../../.env')});
 const db=new PrismaClient();
 try{console.log(JSON.stringify(await applyExamBanks(db,plan),null,2))}finally{await db.$disconnect()}
}
if(require.main===module)void main().catch(e=>{console.error(e instanceof Error?e.message:e);process.exitCode=1});
