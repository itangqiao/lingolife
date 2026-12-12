import { resolve } from 'node:path';
import { config } from 'dotenv';
import { PrismaClient } from '@prisma/client';
import { prepareBreadthFiles,readBreadthFiles } from './verify-breadth-data';
import { importOancBanks } from '../vocabulary/imports/oanc-frequency-import';
import { importCorpusCollocations } from '../collocations/oanc-collocation-import';
import { applyDictionary } from '../vocabulary/imports/ecdict-import';

export type BootstrapPlan=ReturnType<typeof prepareBreadthFiles>;
type Stage='written'|'spoken'|'collocations'|'dictionary';
export async function applyBootstrap(db:PrismaClient,plan:BootstrapPlan,onStage:(stage:Stage,result:unknown)=>void=()=>{}){
 // Each existing importer commits its own transaction. Successful stages remain
 // resumable by the exact source hash; do not imply all four are atomic.
 const written=await importOancBanks(db,plan.written);onStage('written',written);
 const spoken=await importOancBanks(db,plan.spoken);onStage('spoken',spoken);
 const collocations=await importCorpusCollocations(db,plan.collocations);onStage('collocations',collocations);
 const dictionary=await applyDictionary(db,plan.dictionarySha256,plan.dictionary);onStage('dictionary',dictionary);
 return {written,spoken,collocations,dictionary};
}
export function bootstrapArgs(args:string[]){
 const usage='Usage: breadth-bootstrap <written.csv> <spoken.csv> <collocations.json> <ecdict.csv> [--apply]';
 if((args.length!==4&&args.length!==5)||args.slice(0,4).some(a=>!a||a.startsWith('-'))||(args.length===5&&args[4]!=='--apply'))throw Error(usage);
 return {files:args.slice(0,4),apply:args.length===5};
}
async function main(){
 const args=bootstrapArgs(process.argv.slice(2)),files=readBreadthFiles(args.files);
 if(!args.apply){
  const plan=prepareBreadthFiles(...files);
  console.log(JSON.stringify({mode:'preview',scope:'frequency-source-words',...plan.summary},null,2));
  return;
 }
 config({path:resolve(__dirname,'../../../../../.env')});
 const db=new PrismaClient();
 try{
  const existing=await db.word.findMany({select:{normalized:true}});
  // Validate all four complete inputs before any write, including the dictionary
  // against existing personal words as well as new frequency entries.
  const plan=prepareBreadthFiles(...files,existing.map(w=>w.normalized));
  console.log(JSON.stringify({mode:'apply',scope:'frequency-and-existing-words',...plan.summary},null,2));
  await applyBootstrap(db,plan,(stage,result)=>console.log(JSON.stringify({stage,result})));
  console.log(JSON.stringify({complete:true}));
 }finally{await db.$disconnect()}
}
if(require.main===module)void main().catch(e=>{console.error(e instanceof Error?e.message:e);console.error('Import incomplete. Inspect printed stage results; successful stages can be reused by running the same files again.');process.exitCode=1});
