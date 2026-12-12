import {BadRequestException,ConflictException} from '@nestjs/common';
import {createHash} from 'node:crypto';
import type {Database} from '../../../infrastructure/database';
import {getBatchPlan} from '../production/studio-batch';
import {reviewStudioCandidate,readingCandidateIssues} from './studio-reading-candidate';
import {coverageReport,type ScheduledTarget} from './studio-reading-sequence';
import type {CreationLevel} from '../catalog/studio-library-snapshot';
import type {Passage} from '../../reading/materials/reading-lab-content';
import {createReadingLabPassageEnvelope,validateIndependentReadingLabContent} from '../../reading/materials/reading-lab-publication-contract';

const record=(v:unknown):v is Record<string,unknown>=>!!v&&typeof v==='object'&&!Array.isArray(v);
const sha=(v:string)=>createHash('sha256').update(v).digest('hex');
type SourceTask={id:string;title:string;level:string;status:string;result:string|null;targets:unknown};
export function labTaskAssetId(taskId:string){
 const hex=sha('lingolife:reading-lab:batch-task:'+taskId);
 return 'cms:'+hex.slice(0,8)+'-'+hex.slice(8,12)+'-4'+hex.slice(13,16)+'-8'+hex.slice(17,20)+'-'+hex.slice(20,32);
}
export function describeLabTask(task:SourceTask){
 const base={taskId:task.id,taskTitle:task.title,level:task.level,assetId:labTaskAssetId(task.id),sourceDigest:sha(JSON.stringify([task.id,task.title,task.level,task.result,task.targets]))};
 const fail=(issues:string[])=>({...base,candidate:null,coverage:null,issues});
 if(task.status!=='succeeded'||!task.result)return fail(['仅可交接已成功的阅读候选']);
 const reviewed=reviewStudioCandidate(task.result,'reading',task.level as CreationLevel);
 const candidate=reviewed.candidate;
 if(!candidate)return fail(reviewed.issues);
 const issues=readingCandidateIssues(candidate);
 if(candidate.questions.some(q=>q.options.length!==3))issues.push('分级阅读每道题须有三个选项，请先修订候选');
 if(issues.length)return fail(issues);
 const targets=(Array.isArray(task.targets)?task.targets:[]).filter(t=>record(t)&&typeof t.id==='string'&&typeof t.text==='string'&&['new','review','repeat'].includes(String(t.role))) as ScheduledTarget[];
 return {...base,candidate,coverage:coverageReport(candidate.paragraphs??[],candidate.vocabulary??[],targets),issues:[]};
}
export function prepareLabCandidate(source:ReturnType<typeof describeLabTask>,raw:unknown){
 if(!record(raw)||raw.taskId!==source.taskId||raw.sourceDigest!==source.sourceDigest)throw new ConflictException('候选身份或内容已变化，请重新加载');
 const candidate=source.candidate;
 if(!candidate||!candidate.paragraphs)throw new BadRequestException('候选尚未通过结构检查');
 if(typeof raw.zh!=='string'||raw.zh.length>500||!Array.isArray(raw.annotations)||raw.annotations.length!==candidate.questions.length)throw new BadRequestException('请为每道题填写考查维度和原文引用');
 const annotations=raw.annotations;
 const passage:Passage={id:source.assetId,level:candidate.level,title:candidate.title,zh:raw.zh.trim(),paragraphs:candidate.paragraphs,questions:candidate.questions.map((q,i)=>{
  const a=annotations[i];
  if(!record(a)||typeof a.focus!=='string'||typeof a.quote!=='string'||!a.quote.trim()||a.quote.length>2000)throw new BadRequestException('第 '+(i+1)+' 题缺少原文引用或考查维度');
  return {id:source.assetId+':q'+(i+1),focus:a.focus as Passage['questions'][number]['focus'],quote:a.quote.trim(),prompt:q.prompt,options:q.options as [string,string,string],correct:q.answer as 0|1|2,explanation:q.explanation};
 }),source:'LingoLife AI 批量候选 · '+source.taskId,theme:source.taskTitle};
 try{validateIndependentReadingLabContent(passage);return {assetId:passage.id,envelope:createReadingLabPassageEnvelope(passage)}}catch(e){throw new BadRequestException(e instanceof Error?e.message:'候选快照无效')}
}
async function readPlanSources(db:Database,planId:unknown){
 if(typeof planId!=='string'||!planId.trim()||planId.length>160)throw new BadRequestException('请选择有效阅读生产计划');
 const plan=await getBatchPlan(db,planId);
 if(plan.mode!=='reading')throw new BadRequestException('仅支持阅读生产计划');
 return plan.tasks.map(describeLabTask);
}
export async function readIndependentLabCandidates(db:Database,raw:unknown){
 if(!record(raw))throw new BadRequestException('请选择阅读计划');
 return {items:await readPlanSources(db,raw.planId)};
}
export async function prepareIndependentLabCandidates(db:Database,raw:unknown){
 if(!record(raw)||!Array.isArray(raw.items)||raw.items.length<1||raw.items.length>12||raw.items.some(x=>!record(x)||typeof x.taskId!=='string'))throw new BadRequestException('请选择 1–12 篇候选');
 const selections=raw.items as Record<string,unknown>[];
 if(new Set(selections.map(x=>x.taskId)).size!==selections.length)throw new BadRequestException('候选任务重复');
 const sources=await readPlanSources(db,raw.planId);
 return {items:selections.map(selection=>{
  const source=sources.find(s=>s.taskId===selection.taskId);
  if(!source)throw new BadRequestException('候选不属于所选阅读计划');
  return prepareLabCandidate(source,selection);
 })};
}
