import type {TopicLevel,TopicUnit} from './topic-vocabulary-content';
import {buildArgumentRoute,type ArgumentAttempt} from './argument-reading-route';
import {grammarEvidence} from './spiral-grammar-evidence';
import type {GrammarLesson} from './spiral-grammar';
type TopicAttempt=ArgumentAttempt&{answers:unknown;correct:number;total:number};
type GrammarAttempt=Parameters<typeof grammarEvidence>[1][number];
type Skill='vocabulary'|'reading'|'grammar';
type Summary={skill:Skill;total:number;assessed:number;correct:number;missed:number};
type Task={skill:Skill;unitId:string;title:string;zh:string;reason:'retry'|'transfer'|'new';priority:number;detail:string};
export function buildTopicDiagnostic(level:TopicLevel,catalog:TopicUnit<TopicLevel>[],attempts:TopicAttempt[],grammar:GrammarLesson[],grammarAttempts:GrammarAttempt[]){
 const units=catalog.filter(u=>u.level===level);
 const tasks:Task[]=[];
 const vocab:Summary={skill:'vocabulary',total:0,assessed:0,correct:0,missed:0};
 const candidates:Task[]=[];
 for(const u of units){
  vocab.total+=u.items.length;
  const latest=attempts.filter(a=>a.level===level&&a.unitId===u.id&&Array.isArray(a.answers)&&a.answers.length===u.items.length&&a.answers.every((x,i)=>Number.isInteger(x)&&x>=0&&x<u.items[i].options.length)&&a.total===u.items.length&&a.correct===a.answers.filter((x,i)=>x===u.items[i].correct).length&&Number.isFinite(a.createdAt.getTime())).sort((a,b)=>b.createdAt.getTime()-a.createdAt.getTime()||a.id.localeCompare(b.id))[0];
  if(latest){vocab.assessed+=u.items.length;vocab.correct+=latest.correct;vocab.missed+=u.items.length-latest.correct}
  if(!latest||latest.correct<u.items.length){
   const missed=latest?u.items.filter((q,i)=>(latest.answers as number[])[i]!==q.correct).map(q=>q.phrase):[];
   candidates.push({skill:'vocabulary',unitId:u.id,title:u.title,zh:u.zh,reason:latest?'retry':'new',priority:latest?2:1,detail:latest?'待回练：'+missed.join('、'):'首次检验 '+u.items.length+' 项搭配'});
  }
 }
 const vocabTask=candidates.sort((a,b)=>b.priority-a.priority||a.unitId.localeCompare(b.unitId))[0];if(vocabTask)tasks.push(vocabTask);
 const route=buildArgumentRoute(level,units,attempts);
 const reading:Summary={skill:'reading',total:0,assessed:0,correct:0,missed:0};
 for(const s of route?.skills??[]){reading.total+=s.total;reading.assessed+=s.assessed;reading.correct+=s.correct;reading.missed+=s.missed}
 const next=route?.recommended;
 if(next&&next.reason!=='review')tasks.push({skill:'reading',unitId:next.unitId,title:next.title,zh:next.zh,reason:next.reason,priority:next.reason==='transfer'?3:next.reason==='retry'?2:1,detail:next.reason==='transfer'?'在新文章中复现薄弱阅读技能':next.reason==='retry'?'回练最近答错的理解题':'首次阅读理解检验'});
 const syntax:Summary={skill:'grammar',total:0,assessed:0,correct:0,missed:0};
 const grammarTasks:Task[]=[];
 for(const l of grammar.filter(l=>l.level===level)){
  const u=units.find(u=>u.id===l.unitId);if(!u)continue;
  const evidence=grammarEvidence(l,grammarAttempts),s=evidence.summary;
  syntax.total+=s.total;syntax.assessed+=s.assessed;syntax.correct+=s.correct;syntax.missed+=s.missed;
  if(s.missed||s.assessed<s.total)grammarTasks.push({skill:'grammar',unitId:u.id,title:u.title,zh:u.zh,reason:s.missed?'retry':'new',priority:s.missed?2:1,detail:l.title+' · '+(s.missed?s.missed+' 题待回练':(s.total-s.assessed)+' 题待首次检验')});
 }
 const grammarTask=grammarTasks.sort((a,b)=>b.priority-a.priority||a.unitId.localeCompare(b.unitId))[0];if(grammarTask)tasks.push(grammarTask);
 return {level,skills:[vocab,reading,syntax],tasks:tasks.sort((a,b)=>b.priority-a.priority||a.skill.localeCompare(b.skill)),notice:'仅统计当前等级主题课程的最近有效作答。各模块题量不同，覆盖率与最近正确率分别展示；不推断 CEFR 等级或词汇掌握度。任务入口打开完整课程。'};
}
