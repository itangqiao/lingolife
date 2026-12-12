import type {PrismaClient} from '@prisma/client';
import {topicUnits,type TopicLevel} from '../immersion/topic-vocabulary-content';
import {spiralGrammar} from '../practice/spiral-grammar';
import {grammarEvidence} from '../practice/spiral-grammar-evidence';
import {buildArgumentRoute,type ArgumentAttempt} from '../reading/argument-reading-route';
type TopicAttempt=ArgumentAttempt&{answers:unknown;correct:number;total:number};
type GrammarAttempt=Parameters<typeof grammarEvidence>[1][number];
type Task={type:'vocabulary'|'grammar'|'reading';unitId:string;title:string;reason:string;kind:'retry'|'transfer'|'new';count:number;focuses?:string[]};
const focusLabels:Record<string,string>={detail:'细节定位',sequence:'事件顺序',purpose:'目的理解','main-idea':'主旨理解',cause:'原因理解',thesis:'核心主张',evidence:'证据辨析',concession:'让步与限定',counterargument:'反方论证',inference:'隐含推论',implication:'结论与影响'};
export function buildLearningDiagnostics(level:TopicLevel,topicAttempts:TopicAttempt[],grammarAttempts:GrammarAttempt[]){
 const units=topicUnits.filter(u=>u.level===level);
 const attempts=topicAttempts.filter(a=>a.level===level&&Number.isFinite(a.createdAt.getTime())).sort((a,b)=>b.createdAt.getTime()-a.createdAt.getTime()||a.id.localeCompare(b.id));
 const vocabulary=units.map(u=>{
  const valid=attempts.filter(a=>a.unitId===u.id&&Array.isArray(a.answers)&&a.answers.length===u.items.length&&a.answers.every((v,i)=>Number.isInteger(v)&&v>=0&&v<u.items[i].options.length)&&a.total===u.items.length&&a.correct===a.answers.filter((v,i)=>v===u.items[i].correct).length);
  const rows=[...new Map(valid.map(a=>[a.id,a])).values()];
  const a=rows[0],answers=a?.answers as number[]|undefined;
  return {unitId:u.id,title:u.title,attempts:rows.length,total:u.items.length,latest:a?{correct:a.correct,total:a.total,createdAt:a.createdAt.toISOString()}:null,missed:answers?u.items.filter((item,i)=>answers[i]!==item.correct).map(i=>i.id):[]};
 });
 const route=buildArgumentRoute(level,units,attempts);
 const readingSkills=(route?.skills??[]).map(s=>({...s,label:focusLabels[s.focus]}));
 const grammar=spiralGrammar.filter(g=>g.level===level).map(g=>{const e=grammarEvidence(g,grammarAttempts);return {unitId:g.unitId,title:g.title,...e.summary}});
 const recommendations:Task[]=[];
 const v=vocabulary.filter(x=>x.missed.length).sort((a,b)=>b.missed.length-a.missed.length||a.unitId.localeCompare(b.unitId))[0]??vocabulary.find(x=>!x.latest);
 if(v)recommendations.push({type:'vocabulary',unitId:v.unitId,title:v.title,reason:v.missed.length?'回练最近答错的搭配':'首次检验该课程搭配',kind:v.missed.length?'retry':'new',count:v.missed.length||v.total});
 const g=grammar.filter(x=>x.missed).sort((a,b)=>b.missed-a.missed||a.unitId.localeCompare(b.unitId))[0]??grammar.find(x=>x.assessed<x.total);
 if(g)recommendations.push({type:'grammar',unitId:g.unitId,title:g.title,reason:g.missed?'回练最近答错的语法题':'检验尚未作答的语法题',kind:g.missed?'retry':'new',count:g.missed||g.total-g.assessed});
 const s=route?.recommended;
 if(s&&(s.reason==='new'||s.reason==='retry'||s.reason==='transfer'))recommendations.push({type:'reading',unitId:s.unitId,title:s.title,reason:s.reason==='transfer'?'在新文章中复现薄弱阅读技能':s.reason==='retry'?'回练最近答错的阅读题':'首次阅读理解检验',kind:s.reason,count:s.reason==='transfer'?readingSkills.filter(x=>s.focuses.includes(x.focus)).reduce((n,x)=>n+x.missed,0):s.reason==='retry'?s.missed.length:units.find(u=>u.id===s.unitId)!.argument!.questions.length,focuses:s.focuses.map(x=>focusLabels[x])});
 recommendations.sort((a,b)=>Number(a.kind==='new')-Number(b.kind==='new')||b.count-a.count);
 const assessedVocabulary=vocabulary.filter(x=>x.latest);
 return {level,evidence:{vocabulary:{assessed:assessedVocabulary.length,total:vocabulary.length,attempts:vocabulary.reduce((n,x)=>n+x.attempts,0),correct:assessedVocabulary.reduce((n,x)=>n+(x.latest?.correct??0),0),questions:assessedVocabulary.reduce((n,x)=>n+(x.latest?.total??0),0),available:vocabulary.reduce((n,x)=>n+x.total,0)},reading:{assessed:readingSkills.reduce((n,x)=>n+x.assessed,0),correct:readingSkills.reduce((n,x)=>n+x.correct,0),missed:readingSkills.reduce((n,x)=>n+x.missed,0),total:readingSkills.reduce((n,x)=>n+x.total,0)},grammar:{assessed:grammar.reduce((n,x)=>n+x.assessed,0),correct:grammar.reduce((n,x)=>n+x.correct,0),missed:grammar.reduce((n,x)=>n+x.missed,0),total:grammar.reduce((n,x)=>n+x.total,0),lessons:grammar.length}},readingSkills,grammar,vocabulary,recommendations,notice:'各模块按当前等级最近有效作答独立统计。未作答保留为待检验；提示使用和写作自评未纳入客观分数。每类最多推荐一项，属于即时学习建议，不合成为 CEFR 或 IELTS 分数。'};
}
export async function learningDiagnostics(db:PrismaClient,level:TopicLevel){
 const [topicAttempts,grammarAttempts]=await Promise.all([
  db.topicVocabularyAttempt.findMany({where:{level}}),
  db.spiralGrammarAttempt.findMany({where:{level}})
 ]);
 return buildLearningDiagnostics(level,topicAttempts,grammarAttempts);
}
