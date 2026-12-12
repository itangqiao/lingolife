import {normalizeSeriesCanon,canonInstruction,type SeriesCanon} from '../../reading/model/studio-series-canon-rules.ts';
import {seriesPrompt} from '../../reading/model/studio-series-rules.ts';
export const modes=['cards','reading','exercise','story'] as const;
export const levels=['A1','A2','B1','B2','C1','C2'] as const;
export type Mode=typeof modes[number];
export type Level=typeof levels[number];
export type PlanInput={id:string;title:string;provider:'codex'|'api';mode:Mode;levels:Level[];topics:string[];requirements:string;targetBankId?:string;targetCount?:number;reuseHistory?:boolean;adaptiveReading?:boolean;prioritizeGaps?:boolean;matchTopics?:boolean;seriesPremise?:string;seriesCanon?:SeriesCanon};
export type TaskSpec={ordinal:number;level:Level;title:string;prompt:string};
export const maxTasks=12,maxAttempts=5,staleAfterMs=600000;
export function buildBatchPlan(raw:unknown):{plan:PlanInput;tasks:TaskSpec[]}{
 if(!raw||typeof raw!=='object'||Array.isArray(raw))throw Error('计划参数无效');
 const x=raw as Partial<PlanInput>;
 if(typeof x.id!=='string'||!/^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(x.id)||typeof x.title!=='string'||!x.title.trim()||x.title.trim().length>120||!['codex','api'].includes(x.provider as string)||!modes.includes(x.mode as Mode)||!Array.isArray(x.levels)||!x.levels.length||!x.levels.every(l=>levels.includes(l))||new Set(x.levels).size!==x.levels.length||!Array.isArray(x.topics)||!x.topics.length||!x.topics.every(t=>typeof t==='string'&&!!t.trim()&&t.trim().length<=160)||typeof x.requirements!=='string'||x.requirements.length>1800)throw Error('请检查计划名称、模型、类型、等级、主题及要求');
 if(x.targetBankId!==undefined||x.targetCount!==undefined){if(!['reading','cards'].includes(x.mode as string)||typeof x.targetBankId!=='string'||!x.targetBankId.trim()||x.targetBankId.length>100||typeof x.targetCount!=='number'||!Number.isInteger(x.targetCount)||x.targetCount<4||x.targetCount>10)throw Error('分级目标词支持阅读或建卡计划，每项4–10词');}
 if(x.reuseHistory!==undefined&&(typeof x.reuseHistory!=='boolean'||x.mode!=='reading'||!x.targetBankId||!x.targetCount))throw Error('跨计划复现须启用阅读目标词分配');
 if(x.adaptiveReading!==undefined&&(typeof x.adaptiveReading!=='boolean'||x.mode!=='reading'||!x.targetBankId||!x.targetCount))throw Error('自适应生产须启用阅读目标词分配');
 if(x.prioritizeGaps!==undefined&&(typeof x.prioritizeGaps!=='boolean'||x.mode!=='reading'||!x.targetBankId||!x.targetCount))throw Error('覆盖缺口优先须启用阅读目标词分配');
 if(x.matchTopics!==undefined&&(typeof x.matchTopics!=='boolean'||x.mode!=='reading'||!x.targetBankId||!x.targetCount))throw Error('题材匹配须启用阅读目标词分配');
 if(x.seriesPremise!==undefined&&(typeof x.seriesPremise!=='string'||!x.seriesPremise.trim()||x.seriesPremise.trim().length>350||x.mode!=='reading'||x.levels.length!==1||x.topics.length<2||x.topics.length>8))throw Error('连续课程仅支持单等级阅读、2–8章和350字内的共同设定');
 if(x.seriesCanon!==undefined&&!x.seriesPremise)throw Error('课程档案仅用于连续阅读课程');
 const canon=x.seriesCanon===undefined?undefined:normalizeSeriesCanon(x.seriesCanon);
 const topics=x.topics.map(t=>t.trim());
 if(new Set(topics.map(t=>t.normalize('NFKC').toLowerCase())).size!==topics.length)throw Error('主题重复，请整理后再创建');
 if(topics.length*x.levels.length>maxTasks)throw Error('每个计划最多12个生成任务');
 const plan:PlanInput={id:x.id,title:x.title.trim(),provider:x.provider!,mode:x.mode!,levels:[...x.levels],topics,requirements:x.requirements.trim(),...(x.seriesPremise===undefined?{}:{seriesPremise:x.seriesPremise.trim()}),...(canon?{seriesCanon:canon}:{}),...(x.targetBankId?{targetBankId:x.targetBankId,targetCount:x.targetCount,...(x.reuseHistory===undefined?{}:{reuseHistory:x.reuseHistory}),...(x.adaptiveReading===undefined?{}:{adaptiveReading:x.adaptiveReading}),...(x.prioritizeGaps===undefined?{}:{prioritizeGaps:x.prioritizeGaps}),...(x.matchTopics===true?{matchTopics:true}:{})}: {})};
 const tasks=plan.levels.flatMap(level=>topics.map(topic=>({level,title:(level+' · '+topic).slice(0,120),prompt:'主题：'+topic+'\n目标等级：'+level+'\n'+plan.requirements+'\n只生成当前主题的一份独立候选，保持内容连贯、符合等级，优先高频词汇和搭配。'}))).map((task,ordinal)=>({...task,ordinal}));
 if(plan.seriesPremise)for(const task of tasks)task.prompt=seriesPrompt(plan.title,plan.seriesPremise,plan.topics,task.ordinal,task.prompt.replace('只生成当前主题的一份独立候选','只生成当前章节的一份完整候选')+(canon?canonInstruction(canon):''));
 return {plan,tasks};
}
export type TaskState='pending'|'running'|'failed'|'succeeded';
export function canRunTask(status:string,attempts:number){return (status==='pending'||status==='failed')&&Number.isInteger(attempts)&&attempts>=0&&attempts<maxAttempts}
export function canRecoverTask(status:string,startedAt:string|Date|null,now:number){return status==='running'&&startedAt!==null&&Number.isFinite(new Date(startedAt).getTime())&&now-new Date(startedAt).getTime()>=staleAfterMs}

/** Topic matching is proven by the persisted per-target snapshot; null is a valid no-match result. */
export function savedTopicMatching(tasks:unknown){
 return Array.isArray(tasks)&&tasks.length>0&&tasks.every(task=>{
  if(!task||typeof task!=='object')return false;
  const targets=(task as {targets?:unknown}).targets;
  return Array.isArray(targets)&&targets.length>0&&targets.every(t=>!!t&&typeof t==='object'&&!Array.isArray(t)&&Object.prototype.hasOwnProperty.call(t,'topicHint'));
 });
}
