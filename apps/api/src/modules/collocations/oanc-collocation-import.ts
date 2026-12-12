import { createHash } from 'node:crypto';
import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { config } from 'dotenv';
import { Prisma, PrismaClient } from '@prisma/client';
import { normalizeStoryTerm } from '../story/story-forms';
import { registerLexemes } from '../../shared/shared-lexicon';

export const collocationSource={
 sourceKey:'lingevo-oanc-collocations',
 sourceUrl:'https://lingevo.com/resources/oanc/oanc_collocations.json',
 license:'Unrestricted use and redistribution, including commercial use; retain credit. https://lingevo.com/resources/ ; https://anc.org/data/oanc/',
 attribution:'Word lists by Lingevo (lingevo.com). Contains data derived from the Open American National Corpus (OANC), https://anc.org/data/oanc/',
 methodVersion:'v1'
} as const;
export const relations={
 NOUN:['adj','verb','noun_before','noun_after','prep_after'],
 VERB:['noun_object','adv','prep_after'],
 ADJ:['noun','adv','prep_after'],
 ADV:['adj','verb']
} as const;
type Group={lexemeKey:string;headword:string;pos:string;frequency:number;partners:{relation:string;items:{partner:string;count:number;logDice:number;rank:number}[]}[];digest:string};
function object(value:unknown):Record<string,unknown>{
 if(!value||typeof value!=='object'||Array.isArray(value))throw Error('Invalid collocation object');
 return value as Record<string,unknown>;
}
function token(value:unknown):string{
 if(typeof value!=='string'||!value.trim()||value.length>200||/[\u0000-\u001f\u007f]/u.test(value))throw Error('Invalid corpus token');
 return value;
}
function integer(value:unknown,min:number,max=2147483647):number{
 if(typeof value!=='number'||!Number.isSafeInteger(value)||value<min||value>max)throw Error('Invalid corpus count');
 return value;
}
export function parseCollocationSource(raw:unknown){
 const root=object(raw),meta=object(root.meta),entries=object(root.entries);
 if(meta.source!=='Open American National Corpus (OANC), https://anc.org/data/oanc/'||meta.min_joint_count!==3||meta.min_head_frequency!==25||typeof meta.measure!=='string'||!meta.measure.includes('logDice'))throw Error('Unexpected OANC metadata');
 integer(meta.tokens_counted,1);
 const seen=new Set<string>(),groups:Group[]=[];
 let pairCount=0;
 const headwords=Object.keys(entries);
 if(!headwords.length||headwords.length>20000)throw Error('Invalid headword count');
 for(const headword of headwords){
  const lexemeKey=normalizeStoryTerm(token(headword));
  if(seen.has(lexemeKey))throw Error('Duplicate normalized headword: '+lexemeKey);
  seen.add(lexemeKey);
  const posEntries=Object.entries(object(entries[headword]));
  if(!posEntries.length)throw Error('Missing POS groups: '+headword);
  for(const [pos,rawGroup] of posEntries){
   if(!Object.hasOwn(relations,pos))throw Error('Unknown corpus POS '+pos);
   const allowed:readonly string[]=relations[pos as keyof typeof relations];
   const data=object(rawGroup),frequency=integer(data.freq,25);
   const partners:Group['partners']=[];
   for(const [relation,rawItems] of Object.entries(data)){
    if(relation==='freq')continue;
    if(!allowed.includes(relation)||!Array.isArray(rawItems)||!rawItems.length||rawItems.length>15)throw Error('Invalid relation '+pos+'/'+relation);
    const unique=new Set<string>();
    const items=rawItems.map((item,index)=>{
     if(!Array.isArray(item)||item.length!==3)throw Error('Invalid partner tuple');
     const partner=token(item[0]),key=normalizeStoryTerm(partner),count=integer(item[1],3),logDice=item[2];
     if(unique.has(key))throw Error('Duplicate partner '+partner);
     if(typeof logDice!=='number'||!Number.isFinite(logDice))throw Error('Invalid logDice');
     unique.add(key);pairCount++;
     return {partner,count,logDice,rank:index+1};
    });
    partners.push({relation,items});
   }
   if(!partners.length)throw Error('Missing partner groups: '+headword);
   partners.sort((a,b)=>a.relation<b.relation?-1:a.relation>b.relation?1:0);
   const group={lexemeKey,headword,pos,frequency,partners};
   groups.push({...group,digest:createHash('sha256').update(JSON.stringify(group)).digest('hex')});
  }
 }
 return {meta:meta as Prisma.InputJsonObject,groups,headwordCount:headwords.length,pairCount};
}
export function planCollocations(bytes:Buffer){
 if(bytes.length>16*1024*1024)throw Error('Collocation JSON exceeds 16 MiB');
 const sourceSha256=createHash('sha256').update(bytes).digest('hex');
 const parsed=parseCollocationSource(JSON.parse(new TextDecoder('utf-8',{fatal:true}).decode(bytes)));
 return {groups:parsed.groups,snapshot:{...collocationSource,id:'oanc-collocations-v1-'+sourceSha256,sourceSha256,meta:parsed.meta,headwordCount:parsed.headwordCount,groupCount:parsed.groups.length,pairCount:parsed.pairCount}};
}
export async function importCorpusCollocations(db:PrismaClient,plan:ReturnType<typeof planCollocations>){
 return db.$transaction(async tx=>{
  await registerLexemes(tx,plan.groups.map(g=>({text:g.headword})));
  const snapshot=await tx.corpusCollocationSnapshot.upsert({where:{id:plan.snapshot.id},create:plan.snapshot,update:{}});
  if(snapshot.sourceSha256!==plan.snapshot.sourceSha256||snapshot.groupCount!==plan.snapshot.groupCount||snapshot.pairCount!==plan.snapshot.pairCount||snapshot.headwordCount!==plan.snapshot.headwordCount)throw Error('Snapshot metadata conflict');
  for(let i=0;i<plan.groups.length;i+=500)await tx.lexemeCorpusCollocation.createMany({data:plan.groups.slice(i,i+500).map(g=>({...g,snapshotId:snapshot.id})),skipDuplicates:true});
  const saved=await tx.lexemeCorpusCollocation.findMany({where:{snapshotId:snapshot.id},select:{lexemeKey:true,pos:true,digest:true}});
  const expected=new Map(plan.groups.map(g=>[JSON.stringify([g.lexemeKey,g.pos]),g.digest]));
  if(saved.length!==expected.size||saved.some(g=>expected.get(JSON.stringify([g.lexemeKey,g.pos]))!==g.digest))throw Error('Collocation snapshot mismatch');
  return {snapshotId:snapshot.id,headwords:snapshot.headwordCount,groups:saved.length,pairs:snapshot.pairCount};
 },{timeout:120000,isolationLevel:Prisma.TransactionIsolationLevel.Serializable});
}
async function main(){
 const [file,flag,...rest]=process.argv.slice(2);
 if(!file||file.startsWith('-')||rest.length||(flag!==undefined&&flag!=='--apply'))throw Error('Usage: oanc-collocation-import <collocations.json> [--apply]');
 const plan=planCollocations(readFileSync(resolve(file)));
 console.log(JSON.stringify({mode:flag?'apply':'preview',snapshot:plan.snapshot,sample:plan.groups.slice(0,2)},null,2));
 if(flag!=='--apply')return;
 config({path:resolve(__dirname,'../../../../../.env')});
 const db=new PrismaClient();
 try{console.log(JSON.stringify(await importCorpusCollocations(db,plan),null,2))}finally{await db.$disconnect()}
}
if(require.main===module)void main().catch(e=>{console.error(e instanceof Error?e.message:e);process.exitCode=1});
