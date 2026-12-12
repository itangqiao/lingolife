import type { ArgumentFocus, TopicLevel, TopicUnit } from '../immersion/topic-vocabulary-content';
export type ArgumentAttempt={id:string;unitId:string;level:string;analysisAnswers:unknown;analysisCorrect:number|null;analysisTotal:number|null;createdAt:Date};
const focuses:ArgumentFocus[]=['detail','sequence','purpose','main-idea','cause','thesis','evidence','concession','counterargument','inference','implication'];
type Evidence={questionId:string;focus:ArgumentFocus;correct:boolean;unitId:string};
export function buildArgumentRoute(level:TopicLevel,catalog:TopicUnit<TopicLevel>[],attempts:ArgumentAttempt[]){
 const units=catalog.filter(u=>u.level===level&&u.argument?.questions.length);
 if(!units.length)return null;
 const seen=new Set<string>();
 const stages=units.map(u=>{
  const questions=u.argument!.questions;
  const valid=attempts.filter(a=>a.unitId===u.id&&a.level===level&&Array.isArray(a.analysisAnswers)&&a.analysisAnswers.length===questions.length&&a.analysisAnswers.every((v,i)=>Number.isInteger(v)&&v>=0&&v<questions[i].options.length)&&a.analysisTotal===questions.length&&a.analysisCorrect===a.analysisAnswers.filter((v,i)=>v===questions[i].correct).length&&Number.isFinite(a.createdAt.getTime())).sort((a,b)=>b.createdAt.getTime()-a.createdAt.getTime()||a.id.localeCompare(b.id)).filter(a=>{if(seen.has(a.id))return false;seen.add(a.id);return true});
  const latest=valid[0];
  const evidence:Evidence[]=latest?questions.map((q,i)=>({questionId:q.id,focus:q.focus,correct:(latest.analysisAnswers as number[])[i]===q.correct,unitId:u.id})):[];
  return {unitId:u.id,title:u.title,zh:u.zh,episode:u.series?.episode??0,attempts:valid.length,latest:latest?{correct:latest.analysisCorrect!,total:questions.length,createdAt:latest.createdAt.toISOString()}:null,evidence,focuses:[...new Set(questions.map(q=>q.focus))],missed:evidence.filter(e=>!e.correct).map(e=>({id:e.questionId,focus:e.focus}))};
 });
 const all=stages.flatMap(s=>s.evidence);
 const skills=focuses.map(focus=>{
  const total=units.reduce((n,u)=>n+u.argument!.questions.filter(q=>q.focus===focus).length,0);
  const rows=all.filter(e=>e.focus===focus);
  return {focus,total,assessed:rows.length,correct:rows.filter(e=>e.correct).length,missed:rows.filter(e=>!e.correct).length};
 }).filter(s=>s.total>0);
 const ranked=stages.map(s=>{
  const sharedWeak=[...new Set(all.filter(e=>!e.correct&&e.unitId!==s.unitId&&s.focuses.includes(e.focus)).map(e=>e.focus))];
  const ownWeak=[...new Set(s.missed.map(e=>e.focus))];
  const reason=!s.latest&&sharedWeak.length?'transfer':s.missed.length?'retry':!s.latest?'new':'review';
  const priority=reason==='transfer'?3:reason==='retry'?2:reason==='new'?1:0;
  return {unitId:s.unitId,title:s.title,zh:s.zh,episode:s.episode,attempts:s.attempts,latest:s.latest,missed:s.missed,reason,priority,focuses:reason==='transfer'?sharedWeak:reason==='retry'?ownWeak:s.focuses};
 }).sort((a,b)=>b.priority-a.priority||b.missed.length-a.missed.length||b.focuses.length*(b.reason==='transfer'?1:0)-a.focuses.length*(a.reason==='transfer'?1:0)||a.attempts-b.attempts||(a.latest?.createdAt??'').localeCompare(b.latest?.createdAt??'')||a.episode-b.episode||a.unitId.localeCompare(b.unitId));
 return {level,skills,assessedUnits:stages.filter(s=>s.latest).length,totalUnits:units.length,recommended:ranked[0],alternatives:ranked.slice(1),notice:'仅统计每篇最近一次有效阅读理解作答；未提交阅读理解的历史练习保留为未评估。同等级新语境优先复现薄弱技能，再安排原文回练。题目类型按等级设置，结果属于阅读练习证据。'};
}
