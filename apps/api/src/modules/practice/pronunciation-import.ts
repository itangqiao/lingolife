import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { config } from 'dotenv';
import { Prisma, PrismaClient } from '@prisma/client';
import { normalizeWord } from '../../shared/normalize';
import { pronunciationSources, readIpaSource, matchIpaRows, pronunciationSummary, gitBlobSha } from './ipa-pronunciation';

export async function importPronunciations(db:PrismaClient,directory:string,apply:boolean,fillEmpty:boolean){
  // Retain upstream README and license alongside the unmodified local datasets.
  for(const [file,sha] of [['README.md','1410e97ecfcd7109d5da21bc9a3a8da6db83a36d'],['LICENSE','574754c4db98d9b9a9256981bfe6acf725188289']]){
    if(gitBlobSha(readFileSync(resolve(directory,file)))!==sha)throw Error('Pinned source notice checksum mismatch: '+file);
  }
  const data=pronunciationSources.map(source=>({source,...readIpaSource(readFileSync(resolve(directory,source.file)),source)}));
  return db.$transaction(async tx=>{
    const lexemes=await tx.lexeme.findMany({select:{normalized:true,text:true}});
    const matches=data.map(d=>({...d,matched:matchIpaRows(d.rows,lexemes)}));
    const byLexeme=new Map<string,{locale:string;ipa:string[];headword:string}[]>();
    for(const d of matches)for(const row of d.matched){
      const list=byLexeme.get(row.lexemeKey)||[];
      list.push({locale:d.source.locale,ipa:row.ipa,headword:row.headword});byLexeme.set(row.lexemeKey,list);
    }
    const words=await tx.word.findMany({where:{phonetic:'',lexemeKey:{not:null}},select:{id:true,normalized:true,lexemeKey:true}});
    const candidates=words.flatMap(word=>{
      const rows=(byLexeme.get(word.lexemeKey!)||[]).filter(row=>normalizeWord(row.headword)===word.normalized);
      const phonetic=pronunciationSummary(rows);
      return phonetic?[{...word,phonetic}]:[];
    });
    let inserted=0,filled=0;
    if(apply){
      for(const d of matches){
        const {file,...source}=d.source;
        const existing=await tx.pronunciationSource.findUnique({where:{id:source.id}});
        if(existing&&(existing.blobSha!==source.blobSha||existing.locale!==source.locale))throw Error('Pronunciation source conflict: '+source.id);
        await tx.pronunciationSource.upsert({where:{id:source.id},create:source,update:{}});
        const entries=d.matched.map(row=>({sourceId:source.id,...row}));
        for(let i=0;i<entries.length;i+=500)inserted+=(await tx.lexemePronunciation.createMany({data:entries.slice(i,i+500),skipDuplicates:true})).count;
      }
      if(fillEmpty)for(const row of candidates)filled+=(await tx.word.updateMany({where:{id:row.id,normalized:row.normalized,lexemeKey:row.lexemeKey,phonetic:''},data:{phonetic:row.phonetic}})).count;
    }
    return {mode:apply?'apply':'preview',fillEmpty,lexemes:lexemes.length,referenceCoverage:byLexeme.size,sources:matches.map(d=>({locale:d.source.locale,parsed:d.rows.length,skipped:d.skipped,matched:d.matched.length,version:d.source.version})),emptyPhoneticWithLexeme:words.length,fillable:candidates.length,inserted,filled};
  },{timeout:120000,isolationLevel:Prisma.TransactionIsolationLevel.Serializable});
}
async function main(){
  const [directory,...flags]=process.argv.slice(2);
  const apply=flags.includes('--apply'),fillEmpty=flags.includes('--fill-empty');
  if(!directory||directory.startsWith('-')||flags.some(f=>!['--apply','--fill-empty'].includes(f))||new Set(flags).size!==flags.length||fillEmpty&&!apply)throw Error('Usage: pronunciation:import <local directory> [--apply [--fill-empty]]');
  config({path:resolve(__dirname,'../../../../../.env')});
  const db=new PrismaClient();
  try{console.log(JSON.stringify(await importPronunciations(db,directory,apply,fillEmpty),null,2))}finally{await db.$disconnect()}
}
if(require.main===module)void main().catch(e=>{console.error(e instanceof Error?e.message:e);process.exitCode=1});
