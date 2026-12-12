import {BadRequestException,NotFoundException} from '@nestjs/common';
import type {PrismaClient} from '@prisma/client';
import {levels,type Level} from '../studio-i-plus-one';
import {readVerifiedTargetPool} from './studio-target-pool';
import {readLibraryCoverageEvidence} from '../catalog/studio-library-coverage';
import {readReadingFeedback} from '../reading/studio-reading-feedback';
import {buildReadingStrategy} from './studio-batch-adaptive';
import {readStudioTopicInsights} from './studio-topic-insights';
import {readProductionEfficiency} from './studio-production-efficiency';
import {topicSimilarity} from './studio-topic-insight-rules';
import {recommendNextPlan,type PlannerEvidence} from './studio-next-plan-rules';
export async function readNextPlan(db:PrismaClient,bankId:unknown,level:unknown,provider:unknown,cap:unknown,requested:unknown){
 if(typeof bankId!=='string'||!bankId.trim()||bankId.length>100||!levels.includes(level as Level)||(provider!=='codex'&&provider!=='api')||typeof cap!=='string'||!/^(?:[4-9]|10)$/.test(cap)||typeof requested!=='string'||!/^[1-6]$/.test(requested))throw new BadRequestException('请选择词库、等级、模型渠道、目标词上限及批次大小');
 const bank=await db.bank.findUnique({where:{id:bankId},select:{id:true,name:true,_count:{select:{words:true}}}});
 if(!bank)throw new NotFoundException('词库不存在');
 const targetCap=Number(cap),requestedTasks=Number(requested),chosenLevel=level as Level;
 const pool=(await readVerifiedTargetPool(db,bankId,chosenLevel)).filter(w=>w.text.trim()&&w.text.length<=100&&w.meaning.trim()&&w.meaning.length<=180&&w.part.length<=50);
 const [coverage,feedback,topics,efficiency]=await Promise.all([readLibraryCoverageEvidence(db,pool),readReadingFeedback(db,chosenLevel),readStudioTopicInsights(db,chosenLevel),readProductionEfficiency(db)]);
 const strategy=buildReadingStrategy(chosenLevel,targetCap,feedback);
 const eligible=pool.filter(w=>coverage.metrics.get(w.id)?.matchable),gaps=eligible.filter(w=>!coverage.metrics.get(w.id)?.bodyAssets);
 const providerPlans=efficiency.plans.filter(p=>p.provider===provider);
 const evidence:PlannerEvidence={eligible:eligible.length,uncovered:gaps.length,uncoveredFresh:gaps.filter(w=>!coverage.metrics.get(w.id)?.generated).length,targetCount:strategy.count,reviewRatio:strategy.reviewRatio,providerAttempts:providerPlans.reduce((n,p)=>n+p.attempts,0),providerValid:providerPlans.reduce((n,p)=>n+p.validCandidates,0),pending:efficiency.summary.pending,running:efficiency.summary.running,unansweredAssets:Math.max(0,efficiency.summary.publishedAssets-efficiency.summary.answeredAssets),coverageLimited:bank._count.words>20000||coverage.publicationLimited||coverage.taskLimited||coverage.invalidPublications>0,topicsLimited:topics.limited,efficiencyLimited:efficiency.taskLimited||efficiency.publicationLimited};
 const recommendation=recommendNextPlan(evidence,topics.topics,requestedTasks,topicSimilarity);
 return {bank:{id:bank.id,name:bank.name},level:chosenLevel,provider,targetCap,requestedTasks,evidence,strategy,recommendation,planWindowLimited:efficiency.planLimited,notice:'只读建议；预设六领域24个场景，按当前等级历史名称字面去重，只有与场景目录精确对应且证据充分的历史主题影响同领域排序。题材与目标词的语义适配仍需编辑审核。近期计划与词汇覆盖均为已有扫描窗口；领取次数是生成尝试代理量，缺首答不等于未阅读。建议批次为启发式，用户可编辑，保存时由现有分配规则重新计算目标词与策略。未自动创建任务、调用模型或修改学习数据。'};
}
