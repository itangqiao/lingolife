import { formationLessons } from '../vocabulary/words/word-formation';
import { transferItems } from './formation-transfer';
export type AnalysisWord={id:string;text:string;normalized:string;part:string;meaning:string;mastery:string;example?:string};
type Rule=typeof formationLessons[number];
type Pair={base:string;derived:string;lessonId:string;source:'course'|'transfer'|'candidate'};
type Practice={questionId:string;correct:boolean};
type Transfer={lessonId:string;firstExposure:boolean;correct:boolean|null;expected:string};
const key=(s:string)=>s.trim().toLowerCase();
const spelling=/^[a-z]{3,100}$/;
// Reverse spelling candidates only. The existence of both words does not establish a derivational relationship.
export function candidateBases(derived:string,lessonId:string):string[]{
 const rule=formationLessons.find(x=>x.id===lessonId);
 if(!rule||!spelling.test(derived))return [];
 const affix=lessonId.slice('formation-v1-'.length),bases=new Set<string>();
 if(rule.kind==='prefix'){
  if(derived.startsWith(affix))bases.add(derived.slice(affix.length));
 }else{
  const suffixes=affix==='ion'?['ion','ation']:[affix];
  for(const suffix of suffixes){
   if(!derived.endsWith(suffix))continue;
   const stem=derived.slice(0,-suffix.length);
   bases.add(stem);
   if(['ion','ity','ive','able','er'].includes(affix))bases.add(stem+'e');
   if(['ness','ly'].includes(affix)&&stem.endsWith('i'))bases.add(stem.slice(0,-1)+'y');
  }
 }
 return [...bases].filter(b=>spelling.test(b)&&b!==derived);
}
export function analyzeFormation(words:readonly AnalysisWord[],scope:ReadonlySet<string>,practice:readonly Practice[],transfers:readonly Transfer[]){
 const index=new Map(words.map(w=>[w.normalized,w]));
 const answeredTransfer=new Set(transfers.filter(x=>x.firstExposure&&x.correct!==null).map(x=>x.expected));
 const hidden=new Set(transferItems.filter(x=>!answeredTransfer.has(x.expected)).map(x=>x.expected));
 const latest=new Map<string,boolean>();for(const attempt of practice)if(!latest.has(attempt.questionId))latest.set(attempt.questionId,attempt.correct);
 const passed=new Set(practice.filter(x=>x.correct).map(x=>x.questionId));
 const first=new Map(transfers.filter(x=>x.firstExposure&&x.correct!==null).map(x=>[x.lessonId,x.correct]));
 const pairs=new Map<string,Pair>();
 const add=(p:Pair)=>{
  const derived=index.get(p.derived);
  if(!derived||!scope.has(derived.id)||hidden.has(p.derived)||hidden.has(p.base))return;
  const id=JSON.stringify([p.lessonId,p.base,p.derived]);if(!pairs.has(id))pairs.set(id,p);
 };
 for(const lesson of formationLessons)add({lessonId:lesson.id,base:lesson.base,derived:lesson.derived,source:'course'});
 for(const t of transferItems)if(answeredTransfer.has(t.expected))add({lessonId:t.lessonId,base:t.base,derived:t.expected,source:'transfer'});
 for(const word of words){
  if(!scope.has(word.id)||!spelling.test(word.normalized)||hidden.has(word.normalized))continue;
  for(const lesson of formationLessons)for(const base of candidateBases(word.normalized,lesson.id)){
   if(index.has(base))add({lessonId:lesson.id,base,derived:word.normalized,source:'candidate'});
  }
 }
 const rows=[...pairs.values()].map(p=>({...p,word:index.get(p.derived)!,baseWord:index.get(p.base)||null}));
 const learningRank=(w:AnalysisWord)=>!w.meaning.trim()?0:w.mastery==='NEW'?1:w.mastery==='PASSIVE'?2:w.mastery==='LEARNING'?3:4;
 const priority={course:0,transfer:1,candidate:2};
 rows.sort((a,b)=>priority[a.source]-priority[b.source]||learningRank(a.word)-learningRank(b.word)||a.derived.localeCompare(b.derived)||a.base.localeCompare(b.base));
 const summaries=formationLessons.map(lesson=>{
  const group=rows.filter(x=>x.lessonId===lesson.id),unique=new Map(group.map(x=>[x.word.id,x.word]));
  const pending=[...unique.values()].filter(w=>w.mastery==='NEW'||!w.meaning.trim()).length;
  return {lessonId:lesson.id,affix:lesson.affix,kind:lesson.kind,from:lesson.from,to:lesson.to,rule:lesson.rule,words:unique.size,pairs:group.length,explicit:group.filter(x=>x.source!=='candidate').length,pending,latest:latest.get(lesson.id)??null,passed:passed.has(lesson.id),firstTransfer:first.get(lesson.id)??null};
 });
 const priorityRule=(r:typeof summaries[number])=>r.firstTransfer===false?0:r.latest===false?1:!r.passed?2:r.firstTransfer===null?3:4;
 summaries.sort((a,b)=>Number(b.words>0)-Number(a.words>0)||priorityRule(a)-priorityRule(b)||b.pending-a.pending||b.words-a.words||a.lessonId.localeCompare(b.lessonId));
 return {totalWords:scope.size,matchedWords:new Set(rows.map(r=>r.word.id)).size,matchedPairs:rows.length,summaries,rows};
}
