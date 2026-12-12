import type { PrismaClient } from '@prisma/client';
import { coreReadingUnits } from '../reading/materials/core-reading-content';
import { expansionSenseKeys } from '../reading/materials/core-reading-expansion';
import { themeSenseKeys } from './core-theme-content';
import { consensusSenseKeys } from './core-consensus-content';
import { advancedConsensusSenses } from './core-consensus-advanced';
import { finalConsensusSenses } from './core-consensus-final';
import { transferEvidence } from './core-transfer';
import type { ReadingSignal } from '../reading/materials/core-reading-signals';
import type { TopicUnit } from '../immersion/topic-vocabulary-content';

export type GrowthAttempt={id:string;unitId:string;level:string;answers:unknown;expression:string;selfAssessment:string;createdAt:Date};
const senseKeys:Record<string,{id:string;meaning:string}>={
 ...expansionSenseKeys,
 ...themeSenseKeys,
 ...consensusSenseKeys,
 ...advancedConsensusSenses,
 ...finalConsensusSenses,
 'address-home':{id:'address:n:postal',meaning:'住址、通信地址'},
 'address-issue':{id:'address:v:deal-with',meaning:'着手处理、应对'},
 'form-fill':{id:'form:n:document',meaning:'表格'},
 'form-application':{id:'form:n:document',meaning:'表格'},
 'position-place':{id:'position:n:location',meaning:'位置'},
 'approach-method':{id:'approach:n:method',meaning:'方法、途径'},
 'access-service':{id:'access:n:availability',meaning:'获取或使用的机会'},
 'develop-plan':{id:'develop:v:plan',meaning:'制定、逐步完善'},
 'measure-effect':{id:'measure:v:evaluate',meaning:'衡量'},
 'measure-action':{id:'measure:n:action',meaning:'措施'},
 'account-factors':{id:'account:phr:consider',meaning:'解释、考虑相关因素'},
 'capacity-limit':{id:'capacity:n:space',meaning:'容纳能力、容量'}
};
// Literal expression presence is a retrieval hint only; it is not a grammar
// or contextual sense judgement. Keep it independent of correct choices.
export function includesExpression(text:string,phrase:string){
 const escape=(s:string)=>s.replace(/[.*+?^${}()|[\]\\]/g,'\\$&');
 const pattern=phrase.trim().split(/\s+/u).map(escape).join('\\s+');
 return !!pattern&&new RegExp('(?:^|[^A-Za-z])'+pattern+'(?=$|[^A-Za-z])','iu').test(text);
}
export function buildCoreGrowth(attempts:GrowthAttempt[],units:TopicUnit[]=coreReadingUnits,signals:ReadingSignal[]=[]){
 const valid=new Map<string,GrowthAttempt[]>();
 for(const attempt of attempts){
  const unit=units.find(u=>u.id===attempt.unitId&&u.level===attempt.level);
  if(!unit||!Array.isArray(attempt.answers)||attempt.answers.length!==unit.items.length||!attempt.answers.every((a,i)=>Number.isInteger(a)&&a>=0&&a<unit.items[i].options.length))continue;
  const list=valid.get(unit.id)||[];
  if(!list.some(a=>a.id===attempt.id))list.push(attempt);
  valid.set(unit.id,list);
 }
 for(const rows of valid.values())rows.sort((a,b)=>b.createdAt.getTime()-a.createdAt.getTime()||a.id.localeCompare(b.id));
 const entries=units.flatMap(unit=>unit.items.flatMap((item,index)=>{
  if(!item.core)return [];
  const sense=senseKeys[item.id];if(!sense)throw Error('Missing explicit core sense identity: '+item.id);
  const history=valid.get(unit.id)||[],latest=history[0];
  const correct=history.filter(a=>(a.answers as number[])[index]===item.correct).length;
  const latestCorrect=latest?(latest.answers as number[])[index]===item.correct:null;
  const expressionMatches=history.filter(a=>includesExpression(a.expression,item.phrase)).length;
  const contexts=signals.filter(s=>s.unitId===unit.id&&s.itemId===item.id&&s.level===unit.level&&unit.series?.reading.some((p,i)=>s.contextId==='p'+(i+1)&&includesExpression(p.en,item.phrase)));
  const lookupContexts=new Set(contexts.filter(s=>s.kind==='lookup').map(s=>s.contextId));
  const understoodContexts=new Set(contexts.filter(s=>s.kind==='understood'&&lookupContexts.has(s.contextId)).map(s=>s.contextId));
  return [{id:unit.id+':'+item.id,unitId:unit.id,unitTitle:unit.zh,level:unit.level,episode:unit.series?.episode??0,headword:item.core.headword,pos:item.core.pos,sourceIds:item.core.sources,senseId:sense.id,senseMeaning:sense.meaning,phrase:item.phrase,meaning:item.meaning,attempts:history.length,correct,latestCorrect,expressionMatches,lookupContexts:lookupContexts.size,understoodContexts:understoodContexts.size,lastAttempt:latest?.createdAt.toISOString()??null,status:latestCorrect===null?'unassessed':latestCorrect?'recent-correct':'needs-review'}];
 }));
 const words=new Map<string,typeof entries>();
 for(const entry of entries){const list=words.get(entry.headword)||[];list.push(entry);words.set(entry.headword,list)}
 const items=[...words].map(([headword,rows])=>{
  const senses=[...new Set(rows.map(r=>r.senseId))].map(id=>{
   const expressions=rows.filter(r=>r.senseId===id);
   return {id,meaning:expressions[0].senseMeaning,pos:expressions[0].pos,expressions};
  });
  return {headword,sources:[...new Set(rows.flatMap(r=>r.sourceIds))],senses,expressions:rows.length,assessed:rows.filter(r=>r.attempts>0).length,needsReview:rows.filter(r=>r.latestCorrect===false).length};
 }).sort((a,b)=>b.needsReview-a.needsReview||a.headword.localeCompare(b.headword));
 return {items,summary:{headwords:items.length,senses:new Set(entries.map(e=>e.senseId)).size,expressions:entries.length,assessed:entries.filter(e=>e.attempts>0).length,needsReview:entries.filter(e=>e.latestCorrect===false).length,latestCorrect:entries.filter(e=>e.latestCorrect===true).length,expressionMatches:entries.filter(e=>e.expressionMatches>0).length},reading:{lookedUp:entries.filter(e=>e.lookupContexts>0).length,understood:entries.filter(e=>e.understoodContexts>0).length},notice:'已答对表示最近一道指定搭配题正确；阅读记录按课程段落去重，理解来自本人自评；表达命中仅表示原样短语出现在提交文本中。具体义项掌握度和 FSRS 仍独立。'};
}
export async function readCoreGrowth(db:PrismaClient){
 const rows=await db.topicVocabularyAttempt.findMany({where:{unitId:{in:coreReadingUnits.map(u=>u.id)}},select:{id:true,unitId:true,level:true,answers:true,expression:true,selfAssessment:true,createdAt:true}});
 const signals=await db.coreReadingSignal.findMany({where:{unitId:{in:coreReadingUnits.map(u=>u.id)}},select:{unitId:true,itemId:true,level:true,contextId:true,kind:true,createdAt:true}});
 const growth=buildCoreGrowth(rows,coreReadingUnits,signals);
 const practiceRows=await db.coreTransferAttempt.findMany();
 const transfers=transferEvidence(practiceRows),relations=transferEvidence(practiceRows,'relations');
 return {...growth,relations:{total:relations.length,attempted:relations.filter(e=>e.attempts>0).length,missed:relations.filter(e=>e.latestCorrect===false).length},transfer:{total:transfers.length,attempted:transfers.filter(e=>e.attempts>0).length,latestCorrect:transfers.filter(e=>e.latestCorrect===true).length,missed:transfers.filter(e=>e.latestCorrect===false).length},items:growth.items.map(word=>({...word,senses:word.senses.map(sense=>({...sense,expressions:sense.expressions.map(e=>({...e,transfer:transfers.filter(t=>t.unitId===e.unitId&&e.id===t.unitId+':'+t.itemId),relations:relations.filter(t=>t.unitId===e.unitId&&e.id===t.unitId+':'+t.itemId)}))}))}))};
}
