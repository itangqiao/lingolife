import type {PrismaClient} from '@prisma/client';
import type {CreationLevel} from '../catalog/studio-library-snapshot';
import {reviewStudioCandidate,readingCandidateIssues} from '../reading/studio-reading-candidate';
import {countTargetOccurrences} from '../reading/studio-reading-sequence';
import {productionTerm,summarizeProduction,type ProductionTask,type ProductionPublication} from './studio-production-efficiency-rules';
import {summarizeReadingContribution,type ArticleEvidence,type EncounterEvidence} from '../reading/studio-reading-contribution-rules';
const planCap=30,taskCap=12,publicationCap=500,eventCap=5000;
const record=(v:unknown):v is Record<string,unknown>=>!!v&&typeof v==='object'&&!Array.isArray(v);
export async function readProductionEfficiency(db:PrismaClient){
 const all=await db.studioBatchPlan.findMany({where:{mode:'reading'},orderBy:[{createdAt:'desc'},{id:'desc'}],take:planCap+1,select:{id:true,title:true,provider:true,createdAt:true,tasks:{orderBy:{ordinal:'asc'},take:taskCap+1,select:{id:true,planId:true,level:true,status:true,attempts:true,completedAt:true,result:true,targets:true}}}});
 const sampled=all.slice(0,planCap),taskLimited=sampled.some(p=>p.tasks.length>taskCap);
 const plans=sampled.map(p=>({id:p.id,title:p.title,provider:p.provider,createdAt:p.createdAt.toISOString()}));
 const tasks:ProductionTask[]=sampled.flatMap(p=>p.tasks.slice(0,taskCap).map(t=>{
  const candidate=t.status==='succeeded'&&t.result?reviewStudioCandidate(t.result,'reading',t.level as CreationLevel).candidate:null;
  const validCandidate=!!candidate&&readingCandidateIssues(candidate).length===0;
  const listed=new Set((candidate?.vocabulary??[]).map(v=>productionTerm(v.text)));
  const coveredTerms=validCandidate&&Array.isArray(t.targets)?t.targets.flatMap(target=>record(target)&&typeof target.text==='string'&&listed.has(productionTerm(target.text))&&countTargetOccurrences(candidate?.paragraphs??[],target.text)>0?[target.text]:[]):[];
  return {id:t.id,planId:t.planId,status:t.status,attempts:t.attempts,completedAt:t.completedAt?.toISOString()??null,validCandidate,coveredTerms};
 }));
 const assetIds=tasks.filter(t=>t.status==='succeeded').map(t=>'batch-asset:'+t.id);
 const pubs=assetIds.length?await db.studioReadingPublication.findMany({where:{assetId:{in:assetIds}},orderBy:[{createdAt:'desc'},{documentId:'desc'}],take:publicationCap+1,select:{assetId:true,documentId:true,level:true,createdAt:true,document:{select:{name:true}},attempts:{orderBy:[{createdAt:'asc'},{id:'asc'}],take:1,select:{createdAt:true,correct:true,total:true}},_count:{select:{attempts:true}}}}):[];
 const publications=pubs.slice(0,publicationCap),docIds=publications.map(p=>p.documentId);
 const evidence:ProductionPublication[]=publications.map(p=>({assetId:p.assetId,documentId:p.documentId,createdAt:p.createdAt.toISOString(),firstAttempt:p.attempts[0]?{...p.attempts[0],createdAt:p.attempts[0].createdAt.toISOString()}:null}));
 const found=docIds.length?await db.vocabularyEncounter.findMany({where:{readingDocumentId:{in:docIds},kind:{in:['reading_lookup','reading_understood']}},orderBy:[{createdAt:'asc'},{id:'asc'}],take:eventCap+1,select:{id:true,readingDocumentId:true,wordId:true,kind:true,createdAt:true,readingBaselineMastery:true,readingBaselineHasMeaning:true,word:{select:{text:true,mastery:true,meaning:true}}}}):[];
 const events:EncounterEvidence[]=found.slice(0,eventCap).flatMap(e=>e.readingDocumentId&&(e.kind==='reading_lookup'||e.kind==='reading_understood')?[{id:e.id,documentId:e.readingDocumentId,wordId:e.wordId,text:e.word.text,kind:e.kind,createdAt:e.createdAt.toISOString(),baselineMastery:e.readingBaselineMastery,baselineHasMeaning:e.readingBaselineHasMeaning,currentMastery:e.word.mastery,currentHasMeaning:!!e.word.meaning.trim()}]:[]);
 const articles:ArticleEvidence[]=publications.map(p=>({documentId:p.documentId,assetId:p.assetId,title:p.document.name,level:p.level,attempts:p._count.attempts,targetCount:0}));
 const growth=(rows:readonly ArticleEvidence[])=>{const ids=new Set(rows.map(a=>a.documentId)),s=summarizeReadingContribution(rows,events.filter(e=>ids.has(e.documentId))).summary;return {lookedUp:s.lookedUp,baselineNew:s.baselineNew,recognizedNow:s.recognizedNow,meaningFilledNow:s.meaningFilledNow}};
 const report=summarizeProduction(plans,tasks,evidence);
 const planAssets=new Map<string,Set<string>>();for(const t of tasks){const set=planAssets.get(t.planId)||new Set<string>();set.add('batch-asset:'+t.id);planAssets.set(t.planId,set)}
 const publicationLimited=pubs.length>publicationCap,eventLimited=found.length>eventCap;
 return {summary:{...report.summary,...growth(articles)},plans:report.plans.map(p=>({...p,...growth(articles.filter(a=>planAssets.get(p.id)?.has(a.assetId)))})),planLimited:all.length>planCap,taskLimited,publicationLimited,eventLimited,eventCount:events.length,notice:'最近30个阅读生产计划；领取次数包含失败、重试、中断及运行中，可能在实际模型调用前中断，不是计费次数、token或费用。有效候选通过现有结构与目标词正文检查，非人工质量/CEFR认证。指定词覆盖仅来自原始有效候选中确切出现且列入词表的指定词，按规范词形去重；首次覆盖按本次计划样本中的任务完成顺序归属，非全库历史首次。出版与首答按资产去重，学习成长按所扫描的来源明确事件去重；不同计划的学习词可重叠，认识变化不证明由该计划造成。尚未出版或阅读的近期计划可能仍在积累效果。达到扫描上限时相应指标为部分样本。'};
}
