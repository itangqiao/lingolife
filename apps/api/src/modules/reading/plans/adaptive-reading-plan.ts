import type { PrismaClient } from '@prisma/client';
import type { PublishedLevel } from '../../story/story-content';
import { adaptiveReadingUnits } from './adaptive-reading-content';
import { coreReadingUnits } from '../materials/core-reading-content';
import { relationNodes } from '../../core/core-relations';
import { readCoreGrowth } from '../../core/core-vocabulary-growth';
import { readAdaptivePlan } from '../../story/story-adaptive';
import { readCoreReadingAudits, type analyzeCoreReading } from './adaptive-reading-audit';
type Audit=ReturnType<typeof analyzeCoreReading>;
type Growth=Awaited<ReturnType<typeof readCoreGrowth>>;
type Attempt={id:string;unitId:string;level:string;answers:unknown;createdAt:Date};
type ReadingSignal={unitId:string;itemId:string;level:string;kind:string};
type Difficulty='insufficient'|'consolidate'|'steady'|'stretch';
export function planCoreReading(level:PublishedLevel,growth:Growth,attempts:Attempt[],signals:ReadingSignal[],difficulty:Difficulty='insufficient',audits:Record<string,Audit>={}){
 const original=coreReadingUnits.flatMap(u=>u.items.map(item=>({item,unitId:u.id,level:u.level})));
 const evidence=growth.items.flatMap(w=>w.senses.flatMap(s=>s.expressions));
 const originalEntry=(id:string)=>{const item=original.find(x=>x.item.id===id&&x.level===level);return item?evidence.find(e=>e.id===item.unitId+':'+id):undefined};
 const candidates=adaptiveReadingUnits.filter(u=>u.level===level).map(unit=>{
  const valid=attempts.filter(a=>a.unitId===unit.id&&a.level===level&&Array.isArray(a.answers)&&a.answers.length===unit.items.length&&a.answers.every((n,i)=>Number.isInteger(n)&&n>=0&&n<unit.items[i].options.length)).sort((a,b)=>b.createdAt.getTime()-a.createdAt.getTime()||a.id.localeCompare(b.id));
  const history=[...new Map(valid.map(a=>[a.id,a])).values()];
  const last=history[0];
  let priority=0;
  const targets=unit.items.map((item,index)=>{
   const review=item.id.startsWith('review:');
   const ref=item.id.slice(7);
   const relation=review?undefined:relationNodes.find(n=>n.id===ref&&n.level===level);
   const anchor=originalEntry(review?ref:relation?.itemId||'');
   const sourceMisses=review?[anchor?.latestCorrect,...(anchor?.transfer.map(t=>t.latestCorrect)||[])].filter(x=>x===false).length:anchor?.relations.filter(t=>t.questionId==='relation:'+ref+':v1'&&t.latestCorrect===false).length||0;
   const tested=review?anchor?.latestCorrect!==null&&anchor?.latestCorrect!==undefined||!!anchor?.transfer.some(t=>t.attempts>0):!!anchor?.relations.some(t=>t.questionId==='relation:'+ref+':v1'&&t.attempts>0);
   const latestCorrect=last?(last.answers as number[])[index]===item.correct:null;
   const lookedUp=signals.some(s=>s.unitId===unit.id&&s.itemId===item.id&&s.level===level&&s.kind==='lookup');
   const reason=latestCorrect===false?'本篇最近答错':latestCorrect===true?(sourceMisses?'本篇最近答对，其他场景仍有错题':'本篇最近答对'):sourceMisses?'原课程或对应练习最近答错':lookedUp?'本篇已查词，待检验':tested?'已有练习记录':'待首次检验';
   // Recent evidence in the current passage gets priority. Source misses remain a
   // separate signal; do not promote a correct answer to mastery elsewhere.
   priority+=latestCorrect===false?9:latestCorrect===true?Math.min(2,sourceMisses):sourceMisses?Math.min(6,sourceMisses*3):lookedUp?3:tested?1:2;
   return {id:item.id,phrase:item.phrase,meaning:item.meaning,kind:review?'review':'extension',reason,latestCorrect,sourceMisses,lookedUp,sources:item.core?.sources||[]};
  });
  if(!last)priority+=4;
  if(difficulty==='consolidate')priority+=targets.filter(t=>t.kind==='review'&&t.latestCorrect!==true&&(t.sourceMisses||t.latestCorrect===false)).length*2;
  const audit=audits[unit.id];
  const words=audit?.total??unit.series!.reading.map(p=>p.en).join(' ').trim().split(/\s+/).length;
  // Coverage can break near ties only when enough personal evidence exists.
  // No penalty for unassessed tokens or missing vocabulary records.
  const coverageBonus=audit&&audit.recordedPercent>=50?Math.min(2,audit.percentages.active/50):0;
  priority+=coverageBonus;
  const correct=last?unit.items.filter((item,i)=>(last.answers as number[])[i]===item.correct).length:null;
  return {unitId:unit.id,title:unit.title,zh:unit.zh,level,words,audit,targets,attempts:history.length,lastAttempt:last?.createdAt.toISOString()??null,correct,priority,estimatedMinutes:Math.max(5,Math.ceil(words/70)+4)};
 }).sort((a,b)=>b.priority-a.priority||a.attempts-b.attempts||(a.lastAttempt||'').localeCompare(b.lastAttempt||'')||a.unitId.localeCompare(b.unitId));
 return {level,difficulty,recommended:candidates[0]??null,alternatives:candidates.slice(1),notice:'从人工编写的同等级文章中选择；每篇两个核心复现表达、两个关联拓展表达。依据真实错题、查词和练习记录排序，未评估保持未知。当前属于 i+1 导向的内容编排，全文词头覆盖率仅作为辅助参考，具体义项及实际理解仍需验证；未自动生成新文章。'};
}
export async function readCoreReadingPlan(db:PrismaClient,level:PublishedLevel){
 const ids=adaptiveReadingUnits.filter(u=>u.level===level).map(u=>u.id);
 const [growth,attempts,signals,adaptive,audits]=await Promise.all([readCoreGrowth(db),db.topicVocabularyAttempt.findMany({where:{level,unitId:{in:ids}},select:{id:true,unitId:true,level:true,answers:true,createdAt:true}}),db.coreReadingSignal.findMany({where:{level,unitId:{in:ids}},select:{unitId:true,itemId:true,level:true,kind:true}}),readAdaptivePlan(db,level),readCoreReadingAudits(db,level)]);
 return planCoreReading(level,growth,attempts,signals,adaptive.plan.mode,audits);
}
