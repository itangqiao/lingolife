import type { PrismaClient } from '@prisma/client';
import { examSources,planExamBanks } from '../vocabulary/imports/exam-wordlist-import';
import { normalizeName,normalizeWord } from '../../shared/normalize';
import { readCoreGrowth } from './core-vocabulary-growth';
type Growth=Awaited<ReturnType<typeof readCoreGrowth>>;
type Bank={name:string;words:string[]};
const referenceTotal=586;
const emptyPlan=planExamBanks(examSources.map(source=>({source,words:[]})));
const targetName=emptyPlan.banks[0].name;
const expectedSources=examSources.map(source=>({source,name:source.title+' ['+source.sha+']'}));
export function verifyCoverageTarget(banks:Bank[]){
 const find=(name:string)=>banks.find(b=>b.name===name);
 const sourceChecks=expectedSources.map(({source,name})=>{
  const bank=find(name);
  const words=bank?[...new Set(bank.words.map(normalizeWord).filter(Boolean))]:[];
  return {id:source.id,title:source.title,expected:source.unique,actual:bank?words.length:null,ready:!!bank&&words.length===source.unique,source,words};
 });
 const target=find(targetName);
 const sourceReady=sourceChecks.every(s=>s.ready);
 const derived=sourceReady?planExamBanks(sourceChecks.map(s=>({source:s.source,words:s.words}))).banks[0].words:[];
 const actual=target?[...new Set(target.words.map(normalizeWord).filter(Boolean))]:[];
 const derivedSet=new Set(derived);
 const same=actual.length===derived.length&&actual.every(w=>derivedSet.has(w));
 const status:'missing'|'inconsistent'|'ready'=!target||sourceChecks.some(s=>s.actual===null)?'missing':!sourceReady||derived.length!==referenceTotal||!same?'inconsistent':'ready';
 const membership=new Map<string,string[]>();
 if(status==='ready')for(const s of sourceChecks)for(const word of s.words){const ids=membership.get(word)||[];ids.push(s.id);membership.set(word,ids)}
 return {status,targetName,referenceTotal,actualTotal:target?actual.length:null,sources:sourceChecks.map(({id,title,expected,actual,ready})=>({id,title,expected,actual,ready})),words:status==='ready'?derived.map(headword=>({headword,sourceIds:membership.get(headword)||[]})):[]};
}
type Target=ReturnType<typeof verifyCoverageTarget>;
export function buildCoverage(target:Target,growth:Growth,personal:Map<string,string>){
 const authored=new Map(growth.items.map(w=>[normalizeWord(w.headword),w]));
 const targetKeys=new Set(target.words.map(w=>w.headword));
 // Keep authoring inventory visible independently of local import readiness.
 const entries=target.status==='ready'?target.words:growth.items.map(w=>({headword:normalizeWord(w.headword),sourceIds:w.sources}));
 const rows=entries.map(({headword,sourceIds})=>{
  const item=authored.get(headword);
  const expressions=item?.senses.flatMap(s=>s.expressions)||[];
  const transfer=expressions.flatMap(e=>e.transfer),relations=expressions.flatMap(e=>e.relations);
  const readings=[...new Map(expressions.map(e=>[e.unitId,{id:e.unitId,title:e.unitTitle,level:e.level}])).values()];
  const levels=[...new Set(expressions.map(e=>e.level))].sort();
  const hasLesson=expressions.length>0,hasTransfer=expressions.length>0&&expressions.every(e=>e.transfer.length>=2);
  const status:'missing'|'transfer-gap'|'relation-gap'|'built'=!hasLesson?'missing':!hasTransfer?'transfer-gap':expressions.some(e=>e.relations.length===0)?'relation-gap':'built';
  return {headword,sourceIds,levels,status,personalMeaning:!!personal.get(headword)?.trim(),senses:item?.senses.length||0,expressions:expressions.length,readings,transfer:transfer.length,relations:relations.length,relationExpressions:expressions.filter(e=>e.relations.length>0).length,relationMissing:expressions.filter(e=>e.relations.length===0).map(e=>({id:e.id,phrase:e.phrase,level:e.level,unitId:e.unitId})),relationAssessed:relations.filter(t=>t.attempts>0).length,relationMissed:relations.filter(t=>t.latestCorrect===false).length,assessed:expressions.filter(e=>e.attempts>0).length,missed:expressions.filter(e=>e.latestCorrect===false).length,transferAssessed:transfer.filter(t=>t.attempts>0).length,transferMissed:transfer.filter(t=>t.latestCorrect===false).length,lookedUp:expressions.filter(e=>e.lookupContexts>0).length,understood:expressions.filter(e=>e.understoodContexts>0).length,sourceCount:sourceIds.length};
 }).sort((a,b)=>({missing:0,'transfer-gap':1,'relation-gap':2,built:3}[a.status]-{missing:0,'transfer-gap':1,'relation-gap':2,built:3}[b.status])||b.sourceCount-a.sourceCount||a.headword.localeCompare(b.headword));
 const covered=rows.filter(w=>w.expressions>0).length;
 return {target:{status:target.status,name:target.targetName,referenceTotal:target.referenceTotal,actualTotal:target.actualTotal,sources:target.sources},inventory:{headwords:growth.summary.headwords,senses:growth.summary.senses,expressions:growth.summary.expressions,transfer:growth.transfer.total,relations:growth.relations.total},summary:{total:target.status==='ready'?rows.length:null,covered:target.status==='ready'?covered:null,coveragePercent:target.status==='ready'&&rows.length?Math.round(1000*covered/rows.length)/10:null,missing:target.status==='ready'?rows.length-covered:null,authoredOutsideTarget:target.status==='ready'?growth.items.filter(w=>!targetKeys.has(normalizeWord(w.headword))).length:null,personalDefined:rows.filter(w=>w.personalMeaning).length,transferComplete:rows.filter(w=>w.expressions>0&&w.status!=='transfer-gap').length,relationCovered:rows.filter(w=>w.relations>0).length,relationComplete:rows.filter(w=>w.expressions>0&&w.relationExpressions===w.expressions).length,assessed:rows.filter(w=>w.assessed>0).length},rows,notice:'目标词库必须有六个固定版本来源库及相符的双侧交集，才计算覆盖率。586 是原词表快照参考数量；本地词库检查只能验证记录数量和交集一致性，不能重新证明原始文件哈希。课程覆盖、个人释义、练习和具体义项掌握是独立指标。来源数仅代表词表收录共识。'};
}
export async function readCoreCoverage(db:PrismaClient){
 const names=[targetName,...expectedSources.map(s=>s.name)];
 const [banks,growth]=await Promise.all([db.bank.findMany({where:{nameKey:{in:names.map(normalizeName)}},select:{name:true,words:{select:{word:{select:{normalized:true,meaning:true}}}}}}),readCoreGrowth(db)]);
 const target=verifyCoverageTarget(banks.map(b=>({name:b.name,words:b.words.map(w=>w.word.normalized)})));
 const keys=target.status==='ready'?target.words.map(w=>w.headword):growth.items.map(w=>normalizeWord(w.headword));
 const words=await db.word.findMany({where:{normalized:{in:keys}},select:{normalized:true,meaning:true}});
 return buildCoverage(target,growth,new Map(words.map(w=>[w.normalized,w.meaning])));
}
