import { createHash } from 'node:crypto';
import { BadRequestException, ConflictException } from '@nestjs/common';
import { Prisma, PrismaClient } from '@prisma/client';
import { parseCsv } from './vocabulary-profile-import';
import { normalizeStoryTerm } from './story-forms';
import { registerLexemes } from './shared-lexicon';
import { relationNodes } from './core-relations';
const single=(s:string)=>/^[a-z]+(?:[-'][a-z]+)*$/.test(s);
const known=(s:string)=>['PASSIVE','LEARNING','ACTIVE'].includes(s);
type Input={text:string;format:'txt'|'csv';column?:string};
export function parseKnownExport(text:string,format:'txt'|'csv',column?:string){
 if(text.length>2000000)throw new BadRequestException('文本超过大小限制');
 const raw=text.replace(/^\uFEFF/,'');let rows:string[];
 if(format==='txt')rows=raw.split(/\r\n|\n|\r/);
 else{
  let parsed:string[][];
  try{parsed=parseCsv(raw)}catch{throw new BadRequestException('CSV 格式无效')}
  const [header,...body]=parsed;if(!header)throw new BadRequestException('CSV 为空');
  const labels=header.map(h=>h.trim());
  const candidates=labels.flatMap((h,i)=>(column?h===column:['word','headword','单词','词汇','词条'].includes(h.toLowerCase()))?[i]:[]);
  if(candidates.length!==1||body.some(r=>r.length!==header.length))throw new BadRequestException('请指定唯一单词列，CSV 必须有表头且列数一致');
  rows=body.map(r=>r[candidates[0]]);
 }
 if(rows.length>50000)throw new BadRequestException('最多 50000 行');
 const keys=new Set<string>();let rejected=0,duplicates=0;
 for(const row of rows){if(!row.trim())continue;const key=normalizeStoryTerm(row);if(key.length>200||!single(key)){rejected++;continue}if(keys.has(key))duplicates++;else keys.add(key)}
 const words=[...keys].sort();if(!words.length)throw new BadRequestException('没有有效英文单词');
 return {words,rejected,duplicates,digest:createHash('sha256').update(JSON.stringify(words)).digest('hex')};
}
export async function previewKnown(db:PrismaClient,input:Input){
 const p=parseKnownExport(input.text,input.format,input.column),matches:{mastery:string}[]=[];
 for(let i=0;i<p.words.length;i+=500)matches.push(...await db.word.findMany({where:{normalized:{in:p.words.slice(i,i+500)}},select:{mastery:true}}));
 return {digest:p.digest,total:p.words.length,rejected:p.rejected,duplicates:p.duplicates,newWords:p.words.length-matches.length,promote:matches.filter(w=>w.mastery==='NEW').length,preserve:matches.filter(w=>known(w.mastery)).length,alreadyImported:!!(await db.knownVocabularyImport.findUnique({where:{id:p.digest}})),sample:p.words.slice(0,30)};
}
export async function applyKnown(db:PrismaClient,input:Input&{digest:string;confirmed:boolean}){
 const p=parseKnownExport(input.text,input.format,input.column);
 if(input.confirmed!==true||p.digest!==input.digest)throw new BadRequestException('请重新预览并确认这些都是熟悉词汇');
 try{return await db.$transaction(async tx=>{
  const old=await tx.knownVocabularyImport.findUnique({where:{id:p.digest}});
  if(old)return {id:old.id,createdCount:old.createdCount,promotedCount:old.promotedCount,preservedCount:old.preservedCount,replayed:true};
  let createdCount=0,promotedCount=0,preservedCount=0;
  for(let i=0;i<p.words.length;i+=500){
   const words=p.words.slice(i,i+500);await registerLexemes(tx,words.map(text=>({text})));
   const created=await tx.word.createMany({data:words.map(text=>({text,normalized:text,lexemeKey:text,mastery:'PASSIVE' as const})),skipDuplicates:true});
   const promoted=await tx.word.updateMany({where:{normalized:{in:words},mastery:'NEW'},data:{mastery:'PASSIVE'}});
   createdCount+=created.count;promotedCount+=promoted.count;preservedCount+=words.length-created.count-promoted.count;
   await tx.wordBreadthState.deleteMany({where:{word:{normalized:{in:words},mastery:{not:'NEW'}}}});
  }
  const saved=await tx.knownVocabularyImport.create({data:{id:p.digest,words:p.words,createdCount,promotedCount,preservedCount}});
  return {id:saved.id,createdCount,promotedCount,preservedCount,replayed:false};
 },{timeout:120000,isolationLevel:Prisma.TransactionIsolationLevel.Serializable})}catch(e){if(e instanceof Prisma.PrismaClientKnownRequestError&&['P2002','P2034'].includes(e.code))throw new ConflictException('并发导入，请重新预览');throw e}
}
export type WordRow={normalized:string;mastery:string;meaning:string};
type ExchangeRow={normalized:string;exchange:string;snapshotId:string};
const inflectionTypes=new Set(['p','d','i','3','r','t','s']);
function fields(exchange:string){return exchange.split('/').flatMap(x=>{const i=x.indexOf(':');return i>0?[[x.slice(0,i),normalizeStoryTerm(x.slice(i+1))] as [string,string]]:[]})}
export function explicitLemmaMap(rows:ExchangeRow[]){
 const indexed=new Map(rows.map(r=>[JSON.stringify([r.snapshotId,r.normalized]),r])),proposals=new Map<string,Set<string>>();
 for(const r of rows){
  const roots=[...new Set(fields(r.exchange).filter(([k])=>k==='0').map(([,v])=>v))];if(roots.length!==1)continue;
  const base=roots[0];if(!single(base)||base===r.normalized)continue;
  const parent=indexed.get(JSON.stringify([r.snapshotId,base]));if(!parent)continue;
  const reverse=fields(parent.exchange);if(reverse.some(([k,v])=>k==='0'&&v!==base)||!reverse.some(([k,v])=>inflectionTypes.has(k)&&v===r.normalized))continue;
  const choices=proposals.get(r.normalized)??new Set<string>();choices.add(base);proposals.set(r.normalized,choices);
 }
 const candidates=new Map([...proposals].flatMap(([word,roots])=>roots.size===1?[[word,[...roots][0]] as [string,string]]:[]));
 return new Map([...candidates].filter(([,base])=>!candidates.has(base)));
}
export function summarizeGrowth(words:WordRow[],exchanges:ExchangeRow[]){
 const lemmas=explicitLemmaMap(exchanges),accepted=words.filter(w=>single(w.normalized)&&known(w.mastery)),roots=new Set(accepted.map(w=>lemmas.get(w.normalized)??w.normalized));
 const knownSet=new Set(accepted.map(w=>w.normalized)),families=new Map<string,Set<string>>();
 for(const r of relationNodes.filter(r=>r.kind==='family')){const base=normalizeStoryTerm(r.headword),member=normalizeStoryTerm(r.related);if(!single(base)||!single(member)||base===member)continue;const s=families.get(base)??new Set([base]);s.add(member);families.set(base,s)}
 return {knownForms:accepted.length,knownWithMeaning:accepted.filter(w=>w.meaning.trim()).length,knownPhrases:words.filter(w=>!single(w.normalized)&&known(w.mastery)).length,estimatedLemmaGroups:roots.size,mergedInflections:accepted.length-roots.size,verifiedMappings:lemmas.size,active:accepted.filter(w=>w.mastery==='ACTIVE').length,milestones:[2000,3000,5000,8000,10000].map(target=>({target,reached:roots.size>=target,remaining:Math.max(0,target-roots.size)})),families:[...families].map(([root,members])=>({root,total:members.size,known:[...members].filter(m=>knownSet.has(m)).length}))};
}
export const englishTokens=(text:string)=>(text.match(/[A-Za-z]+(?:['’-][A-Za-z]+)*/g)||[]).map(normalizeStoryTerm);
export function coverage(text:string,words:WordRow[]){
 const tokens=englishTokens(text),freq=new Map<string,number>(),map=new Map(words.map(w=>[w.normalized,w]));
 for(const token of tokens)freq.set(token,(freq.get(token)??0)+1);
 let knownTokens=0,newTokens=0,unassessedTokens=0;const unknown:{word:string;count:number;state:string}[]=[];
 for(const [word,count] of freq){const w=map.get(word);if(w&&known(w.mastery)){knownTokens+=count;continue}const state=w&&w.meaning.trim()?'new':'unassessed';if(state==='new')newTokens+=count;else unassessedTokens+=count;unknown.push({word,count,state})}
 return {tokens:tokens.length,uniqueForms:freq.size,knownTokens,newTokens,unassessedTokens,knownPercent:tokens.length?Math.round(knownTokens/tokens.length*1000)/10:0,unknown:unknown.sort((a,b)=>b.count-a.count||a.word.localeCompare(b.word)).slice(0,30)};
}
export async function growthDashboard(db:PrismaClient){
 return db.$transaction(async tx=>{
  const [words,refs,senses,collocations,snapshot]=await Promise.all([
   tx.word.findMany({select:{normalized:true,mastery:true,meaning:true}}),
   tx.dictionaryEntryReference.findMany({select:{normalized:true,exchange:true,snapshotId:true}}),
   tx.wordSense.findMany({where:{archivedAt:null},select:{mastery:true}}),
   tx.wordSenseCollocation.findMany({where:{archivedAt:null,sense:{archivedAt:null}},select:{mastery:true,senseFingerprint:true,sense:{select:{fingerprint:true}}}}),
   tx.vocabularyFrequencySnapshot.findFirst({where:{unit:'lemma'},orderBy:[{importedAt:'desc'},{id:'asc'}]})
  ]);
  const knownSet=new Set(words.filter(w=>known(w.mastery)).map(w=>w.normalized));
  const ranked=snapshot?await tx.lexemeFrequency.findMany({where:{snapshotId:snapshot.id},select:{lexemeKey:true,rank:true}}):[];
  const valid=collocations.filter(c=>c.senseFingerprint===c.sense.fingerprint);
  const bands=Array.from({length:Math.ceil(ranked.length/1000)},(_,i)=>{const rows=ranked.filter(r=>r.rank>i*1000&&r.rank<=(i+1)*1000);return {band:i+1,total:rows.length,known:rows.filter(r=>knownSet.has(r.lexemeKey)).length}});
  return {...summarizeGrowth(words,refs),senses:{total:senses.length,known:senses.filter(s=>known(s.mastery)).length},collocations:{total:valid.length,known:valid.filter(s=>known(s.mastery)).length},bands,notice:'词头组为有限映射证据下的估计，词族为已有课程明确关系；不自动传递掌握度。欧路记录为自评，覆盖率为词形匹配。'};
 },{isolationLevel:Prisma.TransactionIsolationLevel.RepeatableRead});
}
