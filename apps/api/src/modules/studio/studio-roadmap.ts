import {BadRequestException,NotFoundException} from '@nestjs/common';
import type {PrismaClient} from '@prisma/client';
import {levels} from './studio-i-plus-one';
import {readRoadmapTargetPool} from './production/studio-target-pool';
import {readLibraryCoverageEvidence} from './catalog/studio-library-coverage';
import {coverageSummary} from './catalog/studio-library-coverage-rules';
import {readReadingFeedback} from './reading/studio-reading-feedback';
import {buildReadingStrategy} from './production/studio-batch-adaptive';
import {readProductionEfficiency} from './production/studio-production-efficiency';
import {vocabularySnapshotMethod} from '../progress/assessment-growth';
import {buildRoadmap,milestoneProgress,type RoadmapWord} from './studio-roadmap-rules';
const bankCap=20000;
export async function readStudioRoadmap(db:PrismaClient,bankId:unknown,cap:unknown,weekly:unknown){
 if(typeof bankId!=='string'||!bankId.trim()||bankId.length>100||typeof cap!=='string'||!/^(?:[4-9]|10)$/.test(cap)||typeof weekly!=='string'||!/^(?:[1-9]|[12][0-9]|30)$/.test(weekly))throw new BadRequestException('请选择词库、每篇目标词上限与每周篇数');
 const bank=await db.bank.findUnique({where:{id:bankId},select:{id:true,name:true,_count:{select:{words:true}}}});
 if(!bank)throw new NotFoundException('词库不存在');
 const [words,pool,snapshot,feedback,efficiency]=await Promise.all([
  db.word.findMany({where:{banks:{some:{bankId}}},orderBy:{id:'asc'},take:bankCap,select:{id:true,text:true,meaning:true,mastery:true}}),
  readRoadmapTargetPool(db,bankId),
  db.vocabularyDailySnapshot.findFirst({where:{method:vocabularySnapshotMethod},orderBy:[{date:'desc'}],select:{date:true,capturedAt:true,method:true,knownForms:true,headwordEstimate:true,knownPhrases:true}}),
  Promise.all(levels.map(level=>readReadingFeedback(db,level))),
  readProductionEfficiency(db)
 ]);
 const union=[...new Map([...words,...pool.eligible].map(w=>[w.id,w])).values()];
 const {metrics,...coverage}=await readLibraryCoverageEvidence(db,union);
 const strategies=levels.map((level,i)=>buildReadingStrategy(level,Number(cap),feedback[i]));
 const production={attempts:efficiency.summary.attempts,validCandidates:efficiency.summary.validCandidates,limited:efficiency.taskLimited||efficiency.publicationLimited};
 const staged:RoadmapWord[]=pool.eligible.flatMap(w=>{const m=metrics.get(w.id);return w.level&&m?[{id:w.id,level:w.level,role:w.role,...m}]:[]});
 const roadmap=buildRoadmap(staged,strategies,Number(weekly),production);
 return {bank:{id:bank.id,name:bank.name,total:bank._count.words},targetCap:Number(cap),snapshot:snapshot?{...snapshot,capturedAt:snapshot.capturedAt.toISOString()}:null,milestones:milestoneProgress(snapshot?.headwordEstimate??null),bankCoverage:coverageSummary(words,metrics),pool:{scanned:pool.scanned,unresolved:pool.unresolved,oversized:pool.oversized,limited:pool.limited},coverage,limited:bank._count.words>bankCap||pool.limited||coverage.publicationLimited||coverage.taskLimited||coverage.invalidPublications>0,production:{...production,planWindowLimited:efficiency.planLimited},...roadmap,notice:'全局万词目标沿用最近一次 lexical-v1 词汇快照的归并词头估计，可能滞后；当前词库词条认识数为独立口径。分级阶段只含当前有唯一等级依据、待掌握且满足分配长度限制的词条，按自身等级归属；无等级、歧义及格式不可用词不作推断。已生成指定词且正文未命中是待核查线索，需检查候选/出版记录。篇数按每篇预留巩固配额后的新安排位置假设全部用于不同缺口词，逐级向上取整；周数按用户生产预算估算，尝试次数基于最近30个阅读计划、至少8次领取且有有效候选的历史比率，均为条件情景，不预测实际掌握时间、金额或成功覆盖。扫描范围有限，未命中不等于全库缺失。'};
}
