import {createHash} from 'node:crypto';
import {writeFileSync} from 'node:fs';
import {resolve} from 'node:path';
import {config} from 'dotenv';
import {PrismaClient} from '@prisma/client';
import {readingPassages,type Passage} from './reading-lab-content';
import {readReadingPassages} from './reading-lab-publications';
import {passageDigest} from './reading-lab';

type SessionIdentity={passageId:string;passageDigest:string;level:string;count:number};
const sha=(s:string)=>createHash('sha256').update(s).digest('hex');
const normalize=(s:string)=>s.normalize('NFKC').replace(/\s+/gu,' ').trim().toLowerCase();

export function readingContentInventory(passages:readonly Passage[],sessions:readonly SessionIdentity[]=[]){
 const ids=new Set<string>(),questionIds=new Map<string,string[]>(),bodies=new Map<string,string[]>();
 const duplicatePassageIds=new Set<string>(),evidenceIssues:{passageId:string;questionId:string}[]=[],invalidQuestions:{passageId:string;questionId:string}[]=[];
 const entries=passages.map(p=>{
  if(ids.has(p.id))duplicatePassageIds.add(p.id);ids.add(p.id);
  const serialized=JSON.stringify(p),digest=passageDigest(p),body=p.paragraphs.join('\n\n').trim(),bodyDigest=sha(body);
  const bodyIds=bodies.get(bodyDigest)??[];bodyIds.push(p.id);bodies.set(bodyDigest,bodyIds);
  for(const q of p.questions){
   const owners=questionIds.get(q.id)??[];owners.push(p.id);questionIds.set(q.id,owners);
   if(!q.quote.trim()||!normalize(body).includes(normalize(q.quote)))evidenceIssues.push({passageId:p.id,questionId:q.id});
   if(!q.id||!q.prompt.trim()||!q.explanation.trim()||q.options.length!==3||q.options.some(o=>!o.trim())||new Set(q.options.map(normalize)).size!==3||!Number.isInteger(q.correct)||q.correct<0||q.correct>=q.options.length)invalidQuestions.push({passageId:p.id,questionId:q.id});
  }
  // Preserve exact legacy JSON bytes, including key order. JSONB object ordering alone is insufficient.
  return {id:p.id,level:p.level,digest,bodyDigest,questionIds:p.questions.map(q=>q.id),serialized};
 });
 const byId=new Map(entries.map(e=>[e.id,e]));
 const unresolved=sessions.flatMap(s=>{
  const p=byId.get(s.passageId);
  const reason=!p?'missing-passage':p.digest!==s.passageDigest?'digest-mismatch':p.level!==s.level?'level-mismatch':null;
  return reason?[{...s,reason}]:[];
 });
 const duplicateQuestionIds=[...questionIds].filter(([,owners])=>owners.length>1).map(([id,passageIds])=>({id,passageIds}));
 const equivalentBodies=[...bodies].filter(([,owners])=>owners.length>1).map(([bodyDigest,passageIds])=>({bodyDigest,passageIds}));
 return {format:1 as const,entries,report:{passages:entries.length,questions:entries.reduce((n,p)=>n+p.questionIds.length,0),levels:Object.fromEntries(['A1','A2','B1','B2','C1','C2'].map(l=>[l,entries.filter(p=>p.level===l).length])),duplicatePassageIds:[...duplicatePassageIds],duplicateQuestionIds,equivalentBodies,evidenceIssues,invalidQuestions,sessions:sessions.reduce((n,s)=>n+s.count,0),unresolvedSessions:unresolved.reduce((n,s)=>n+s.count,0),unresolved}};
}
export async function readSessionIdentities(db:PrismaClient):Promise<SessionIdentity[]>{
 // Aggregate identities only; no answers, personal vocabulary or user text are exported.
 const groups=await db.readingLabSession.groupBy({by:['passageId','passageDigest','level'],_count:{_all:true}});
 return groups.map(g=>({passageId:g.passageId,passageDigest:g.passageDigest,level:g.level,count:g._count._all}));
}
async function main(){
 const [file,...flags]=process.argv.slice(2);
 if(!file||flags.some(f=>f!=='--check-db')||flags.length>1)throw Error('Usage: npm run reading:audit -- <new-file.json> [--check-db]');
 let sessions:SessionIdentity[]=[],passages:readonly Passage[]=readingPassages;
 if(flags.includes('--check-db')){
  config({path:resolve(__dirname,'../../../.env')});
  const db=new PrismaClient();try{
   const [loaded,identities]=await Promise.all([readReadingPassages(db),readSessionIdentities(db)]);
   passages=loaded.all;sessions=identities;
  }finally{await db.$disconnect()}
 }
 const inventory=readingContentInventory(passages,sessions);
 const result={...inventory,report:{...inventory.report,databaseChecked:flags.includes('--check-db')}};
 const destination=resolve(process.env.INIT_CWD||process.cwd(),file);
 writeFileSync(destination,JSON.stringify(result,null,2)+'\n',{flag:'wx',mode:0o600});
 console.log(JSON.stringify(result.report,null,2));
 console.log('Inventory exported to '+destination);
}
if(require.main===module)void main().catch(e=>{console.error(e instanceof Error?e.message:e);process.exitCode=1});
