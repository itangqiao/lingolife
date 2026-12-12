import { resolve } from 'node:path';
import { config } from 'dotenv';
import { Prisma, PrismaClient } from '@prisma/client';
import { examSources } from './exam-wordlist-import';
import { normalizeStoryTerm } from '../../story/story-forms';
import {dictionaryCurationCandidates} from '../senses/sense-curation';

type AuditWord = {
 id:string; text:string; normalized:string; part:string; meaning:string; phonetic:string; example:string;
 personalSenses:{part:string; meaning:string; archivedAt:Date|null}[];
 lexeme:{profiles:{pos:string}[]; senses:{reviewedAt:Date|null}[]}|null;
};
type AuditBank = {name:string; words:AuditWord[]};
type DictionaryRef = {snapshotId:string; normalized:string; part:string; translation:string; filledFields:string[]};
type DictionarySnapshot = {id:string; sourceSha256:string; sourceUrl:string};
const present=(s:string)=>s.trim().length>0;
// Only classify explicit, recognized labels. An unfamiliar label remains unclassified.
const aliases:Record<string,string>={
 n:'noun',noun:'noun','名词':'noun',v:'verb',verb:'verb',vt:'verb',vi:'verb','动词':'verb','及物动词':'verb','不及物动词':'verb',
 adj:'adjective',adjective:'adjective','形容词':'adjective',adv:'adverb',adverb:'adverb','副词':'adverb',
 prep:'preposition',preposition:'preposition','介词':'preposition',pron:'pronoun',pronoun:'pronoun','代词':'pronoun',
 conj:'conjunction',conjunction:'conjunction','连词':'conjunction',det:'determiner',determiner:'determiner','限定词':'determiner',
 num:'numeral',numeral:'numeral','数词':'numeral',int:'interjection',interj:'interjection',interjection:'interjection','感叹词':'interjection',
 art:'article',article:'article','冠词':'article',aux:'auxiliary',auxiliary:'auxiliary',modal:'modal'
};
export function explicitPosGroups(labels:readonly string[]){
 return new Set(labels.flatMap(s=>s.toLowerCase().split(/[\s;,/、，；|]+/u).map(x=>x.replace(/\.$/u,'')).filter(x=>Object.prototype.hasOwnProperty.call(aliases,x)).map(x=>aliases[x])));
}
// Compare literal POS/gloss pairs conservatively; do not equate synonyms or split gloss groups.
const pairKey=(part:string,meaning:string)=>JSON.stringify([part.normalize('NFKC').trim().toLowerCase().replace(/\.$/u,''),meaning.normalize('NFKC').trim().replace(/\s+/gu,' ')]);
export function auditReferencePairs(senses:AuditWord['personalSenses'],refs:readonly DictionaryRef[]){
 const candidates=new Map<string,{part:string;meaning:string;snapshotIds:string[]}>();
 for(const ref of refs)for(const row of dictionaryCurationCandidates(ref.translation,ref.snapshotId,{uncapped:true})){
  const key=pairKey(row.part,row.meaning),prior=candidates.get(key);
  if(prior){if(!prior.snapshotIds.includes(row.snapshotId))prior.snapshotIds.push(row.snapshotId)}
  else candidates.set(key,{part:row.part,meaning:row.meaning,snapshotIds:[row.snapshotId]});
 }
 const active=new Set(senses.filter(s=>s.archivedAt===null).map(s=>pairKey(s.part,s.meaning)));
 const archived=new Set(senses.filter(s=>s.archivedAt!==null).map(s=>pairKey(s.part,s.meaning)));
 return [...candidates].map(([key,row])=>({...row,status:active.has(key)?'active' as const:archived.has(key)?'archived' as const:'unmatched' as const}));
}
export function auditExamVocabulary(banks:readonly AuditBank[],snapshots:readonly DictionarySnapshot[],refs:readonly DictionaryRef[],details=false){
 const references=new Map<string,DictionaryRef[]>();
 for(const ref of refs){
  const list=references.get(ref.normalized)??[];
  list.push(ref);references.set(ref.normalized,list);
 }
 const unique=(words:readonly AuditWord[])=>[...new Map(words.map(w=>[w.id,w])).values()];
 function coverage(input:readonly AuditWord[]){
  const words=unique(input);
  const canonical=new Map<string,AuditWord[]>();
  for(const w of words){const key=normalizeStoryTerm(w.text);const group=canonical.get(key)??[];group.push(w);canonical.set(key,group)}
  const collisions=[...canonical.entries()].filter(([,group])=>group.length>1);
  const missingPart=words.filter(w=>!present(w.part));
  const missingMeaning=words.filter(w=>!present(w.meaning));
  const noActiveSense=words.filter(w=>!w.personalSenses.some(s=>s.archivedAt===null));
  const multiPos=words.filter(w=>explicitPosGroups([w.part,...w.personalSenses.filter(s=>s.archivedAt===null).map(s=>s.part)]).size>1);
  const referenceWords=words.filter(w=>(references.get(w.normalized)?.length??0)>0);
  const referencePartPending=missingPart.filter(w=>references.get(w.normalized)?.some(r=>explicitPosGroups([r.part]).size>0));
  const pairRows=words.map(w=>({word:w,pairs:auditReferencePairs(w.personalSenses,references.get(w.normalized)??[])}));
  const pairCounts={wordsWithCandidates:0,wordsWithUnmatched:0,wordsWithArchivedOnly:0,candidates:0,active:0,archived:0,unmatched:0};
  for(const {pairs} of pairRows){
   if(pairs.length)pairCounts.wordsWithCandidates++;
   if(pairs.some(p=>p.status==='unmatched'))pairCounts.wordsWithUnmatched++;
   if(pairs.some(p=>p.status==='archived'))pairCounts.wordsWithArchivedOnly++;
   pairCounts.candidates+=pairs.length;
   for(const p of pairs)pairCounts[p.status]++;
  }
  const snapshotCoverage=snapshots.map(s=>{
   const entries=words.flatMap(w=>(references.get(w.normalized)??[]).filter(r=>r.snapshotId===s.id));
   return {...s,matched:entries.length,explicitPart:entries.filter(r=>explicitPosGroups([r.part]).size>0).length,
    withTranslation:entries.filter(r=>present(r.translation)).length,historicallyFilledPart:entries.filter(r=>r.filledFields.includes('part')).length};
  });
  return {uniqueWords:words.length,missingPart:missingPart.length,unclassifiedNonemptyPart:words.filter(w=>present(w.part)&&explicitPosGroups([w.part]).size===0).length,
   missingMeaning:missingMeaning.length,missingPhonetic:words.filter(w=>!present(w.phonetic)).length,missingExample:words.filter(w=>!present(w.example)).length,
   noActivePersonalSense:noActiveSense.length,multipleExplicitPersonalPosGroups:multiPos.length,
   withSharedProfilePos:words.filter(w=>w.lexeme?.profiles.some(p=>present(p.pos))).length,
   withReviewedSharedSense:words.filter(w=>w.lexeme?.senses.some(s=>s.reviewedAt!==null)).length,
   withDictionaryReference:referenceWords.length,missingPartWithExplicitDictionaryLabel:referencePartPending.length,
   canonicalCollisionGroups:collisions.length,canonicalCollisionWords:collisions.reduce((n,[,group])=>n+group.length,0),snapshotCoverage,referencePairs:pairCounts,
   ...(details?{details:{missingPart:missingPart.map(w=>w.text),missingMeaning:missingMeaning.map(w=>w.text),noActivePersonalSense:noActiveSense.map(w=>w.text),referencePairReview:pairRows.filter(r=>r.pairs.some(p=>p.status!=='active')).map(({word,pairs})=>({wordId:word.id,text:word.text,pairs:pairs.filter(p=>p.status!=='active')})),
    canonicalCollisions:collisions.map(([key,group])=>({key,words:group.map(w=>({id:w.id,text:w.text,normalized:w.normalized}))}))}}:{})};
 }
 const sourceRows=examSources.map(source=>{
  const bank=banks.find(b=>b.name===source.title+' ['+source.sha+']');
  return {source,bank};
 });
 const graduate=unique(sourceRows.filter(x=>x.source.exam==='graduate').flatMap(x=>x.bank?.words??[]));
 const ielts=unique(sourceRows.filter(x=>x.source.exam==='ielts').flatMap(x=>x.bank?.words??[]));
 const gradIds=new Set(graduate.map(w=>w.id));
 return {scope:'pinned-exam-source-banks',presentSources:sourceRows.filter(x=>x.bank).length,expectedSources:examSources.length,
  sources:sourceRows.map(({source,bank})=>({id:source.id,exam:source.exam,title:source.title,sourceBlobSha:source.sha,
   expectedRawRows:source.rows,expectedUnique:source.unique,expectedCollapsedRows:source.rows-source.unique,
   present:Boolean(bank),memberCountMatches:bank?unique(bank.words).length===source.unique:null,
   coverage:bank?coverage(bank.words):null})),
  graduate:coverage(graduate),ielts:coverage(ielts),combined:coverage([...graduate,...ielts]),
  sharedWords:ielts.filter(w=>gradIds.has(w.id)).length,
  limitations:['Only the exact pinned exam source bank names are included; custom and derived banks are excluded.',
   'Matching member counts do not prove snapshot membership integrity; compare against verified original TXT files separately.',
   'POS counts reflect recorded explicit labels; they do not establish correct contextual usage or complete dictionary coverage.',
   'Dictionary references and historical filledFields are separate from current personal fields.',
   'Reference pairs use explicit same-line POS/gloss candidates, deduplicated across imported snapshots per personal word. Literal matching does not establish semantic equivalence or dictionary completeness. Archived-only pairs are review references, not automatic restoration candidates.']};
}

export async function readExamAudit(db:PrismaClient,details=false){
 return db.$transaction(async tx=>{
  await tx.$executeRaw`SET TRANSACTION READ ONLY`;
  const banks=await tx.bank.findMany({
   where:{name:{in:examSources.map(s=>s.title+' ['+s.sha+']')}},
   select:{
    name:true,
    words:{select:{word:{select:{
     id:true,text:true,normalized:true,part:true,meaning:true,phonetic:true,example:true,
     personalSenses:{select:{part:true,meaning:true,archivedAt:true}},
     lexeme:{select:{profiles:{select:{pos:true}},senses:{select:{reviewedAt:true}}}}
    }}}}
   },
   orderBy:{name:'asc'}
  });
  const data=banks.map(b=>({name:b.name,words:b.words.map(x=>x.word).sort((a,b)=>a.normalized.localeCompare(b.normalized))}));
  const keys=[...new Set(data.flatMap(b=>b.words.map(w=>w.normalized)))];
  const snapshots=await tx.dictionaryImportSnapshot.findMany({select:{id:true,sourceSha256:true,sourceUrl:true},orderBy:{id:'asc'}});
  const refs:DictionaryRef[]=[];
  for(let i=0;i<keys.length;i+=500){
   refs.push(...await tx.dictionaryEntryReference.findMany({where:{normalized:{in:keys.slice(i,i+500)}},select:{snapshotId:true,normalized:true,part:true,translation:true,filledFields:true}}));
  }
  return auditExamVocabulary(data,snapshots,refs,details);
 },{isolationLevel:Prisma.TransactionIsolationLevel.RepeatableRead,timeout:120000});
}
async function main(){
 const args=process.argv.slice(2);
 if(args.length>1||(args.length===1&&args[0]!=='--details'))throw Error('Usage: exam-vocabulary-audit [--details]');
 config({path:resolve(__dirname,'../../../../../../.env')});
 const db=new PrismaClient();
 try{console.log(JSON.stringify(await readExamAudit(db,args[0]==='--details'),null,2))}
 finally{await db.$disconnect()}
}
if(require.main===module)void main().catch(e=>{console.error(e instanceof Error?e.message:e);process.exitCode=1});
