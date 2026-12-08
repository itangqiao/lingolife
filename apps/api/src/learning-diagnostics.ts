import type {PrismaClient} from '@prisma/client';
import {topicUnits,type TopicLevel} from './topic-vocabulary-content';
import {grammarFor,spiralGrammar} from './spiral-grammar';
const focusLabels:Record<string,string>={detail:'细节定位',sequence:'事件顺序',purpose:'目的理解','main-idea':'主旨理解',cause:'原因理解',thesis:'核心主张',evidence:'证据辨析',concession:'让步与限定',counterargument:'反方论证',inference:'隐含推论',implication:'结论与影响'};
export async function learningDiagnostics(db:PrismaClient,level:TopicLevel){
 const [topicAttempts,grammarAttempts]=await Promise.all([
  db.topicVocabularyAttempt.findMany({where:{level},orderBy:{createdAt:'desc'}}),
  db.spiralGrammarAttempt.findMany({where:{level},orderBy:{createdAt:'desc'}})
 ]);
 const vocabulary=topicUnits.filter(u=>u.level===level).map(u=>{
  const rows=topicAttempts.filter(a=>a.unitId===u.id&&Array.isArray(a.answers)&&(a.answers as number[]).length===u.items.length&&(a.answers as number[]).every((v,i)=>Number.isInteger(v)&&v>=0&&v<u.items[i].options.length)&&a.total===u.items.length&&a.correct===(a.answers as number[]).filter((v,i)=>v===u.items[i].correct).length),a=rows[0];
  const answers=Array.isArray(a?.answers)?a.answers as number[]:[];
  const valid=!!a;
  return {unitId:u.id,title:u.title,attempts:rows.length,latest:valid?{correct:a.correct,total:a.total,createdAt:a.createdAt.toISOString()}:null,missed:valid?u.items.filter((item,i)=>answers[i]!==item.correct).map(i=>i.id):[]};
 });
 const readingUnits=topicUnits.filter(u=>u.level===level&&u.argument?.questions.length);
 const reading=readingUnits.flatMap(u=>{const rows=topicAttempts.filter(a=>a.unitId===u.id&&Array.isArray(a.analysisAnswers)&&a.analysisAnswers.length===u.argument!.questions.length&&(a.analysisAnswers as number[]).every((v,i)=>Number.isInteger(v)&&v>=0&&v<u.argument!.questions[i].options.length)&&a.analysisTotal===u.argument!.questions.length&&a.analysisCorrect===(a.analysisAnswers as number[]).filter((v,i)=>v===u.argument!.questions[i].correct).length);const a=rows[0];return a?u.argument!.questions.map((q,i)=>({focus:q.focus,correct:(a.analysisAnswers as number[])[i]===q.correct})):[]});
 const readingSkills=Object.entries(focusLabels).map(([focus,label])=>{const rows=reading.filter(x=>x.focus===focus);return {focus,label,assessed:rows.length,correct:rows.filter(x=>x.correct).length,missed:rows.filter(x=>!x.correct).length}}).filter(x=>x.assessed);
 const grammar=spiralGrammar.filter(g=>g.level===level).map(g=>{const rows=grammarAttempts.filter(a=>a.unitId===g.unitId&&g.questions[a.question]&&a.selected>=0&&a.selected<g.questions[a.question].options.length&&a.correct===(a.selected===g.questions[a.question].correct));const latestByQuestion=new Map<number,typeof rows[number]>();for(const a of rows){if(!latestByQuestion.has(a.question))latestByQuestion.set(a.question,a)}return {unitId:g.unitId,title:g.title,assessed:latestByQuestion.size,total:g.questions.length,missed:[...latestByQuestion.values()].filter(a=>!a.correct).length,correct:[...latestByQuestion.values()].filter(a=>a.correct).length}});
 const weakReading=readingSkills.filter(x=>x.missed>0).sort((a,b)=>b.missed-a.missed);
 const weakGrammar=grammar.filter(x=>x.missed>0).sort((a,b)=>b.missed-a.missed);
 const weakVocab=vocabulary.filter(x=>x.missed.length).sort((a,b)=>b.missed.length-a.missed);
 const recommendations=[
  ...weakVocab.map(x=>({type:'vocabulary',unitId:x.unitId,title:x.title,reason:'复习最近一次作答中的错词',count:x.missed.length})),
  ...weakGrammar.map(x=>({type:'grammar',unitId:x.unitId,title:x.title,reason:'优先回练最近答错的语法题',count:x.missed})),
  ...weakReading.map(x=>({type:'reading',title:x.label,reason:'在新语境中复现薄弱阅读技能',count:x.missed,focus:x.focus}))
 ];
 const assessedVocabulary=vocabulary.filter(x=>x.latest);
 return {level,generatedAt:new Date().toISOString(),evidence:{vocabulary:{assessed:assessedVocabulary.length,total:vocabulary.length,attempts:topicAttempts.length,correct:assessedVocabulary.reduce((n,x)=>n+(x.latest?.correct??0),0),questions:assessedVocabulary.reduce((n,x)=>n+(x.latest?.total??0),0)},reading:{assessed:reading.length,correct:reading.filter(x=>x.correct).length,missed:reading.filter(x=>!x.correct).length},grammar:{assessed:grammar.reduce((n,x)=>n+x.assessed,0),correct:grammar.reduce((n,x)=>n+x.correct,0),missed:grammar.reduce((n,x)=>n+x.missed,0),lessons:grammar.length}},readingSkills,grammar,vocabulary,recommendations:recommendations.slice(0,8),notice:'仅汇总当前等级最近有效作答。未作答不计为错误；自评表达、浏览提示和未保存练习不计入能力证据。各模块分数独立，不合成为 CEFR 或 IELTS 分数。'};
}
