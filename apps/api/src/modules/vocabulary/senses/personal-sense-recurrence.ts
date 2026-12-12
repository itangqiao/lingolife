import { Prisma, type PrismaClient } from '@prisma/client';
import { matchVocabulary } from '../../../shared/recurrence';
import { normalizeStoryTerm } from '../../story/story-forms';

type Db=PrismaClient|Prisma.TransactionClient;
export type PersonalSenseForRecurrence={id:string;wordId:string;part:string;meaning:string;word:{text:string;normalized:string;lexemeKey:string|null}};
type StoryTargetEvidence={senseId:string;surface:string;sense:{id:string;lexemeKey:string;meaning:string};revision:{id:string;title:string;chapterId:string;version:number;chapter:{level:string;chapterIndex:number};feedback:{target:string;lookedUp:boolean;understood:boolean;recall:string|null;updatedAt:Date}[]}};
type UsageEvidence={senseId:string;kind:string;correct:boolean|null;selfAssessment:string|null;createdAt:Date;sense:{lexemeKey:string;meaning:string};revision:{title:string;chapterId:string;chapter:{level:string;chapterIndex:number}}};
type RoleEvidence={id:string;level:string;snapshot:Prisma.JsonValue;turns:Prisma.JsonValue;updatedAt:Date};
type ReadingEvidence={id:string;wordId:string;unitId:string;level:string;paragraph:number;surface:string;meaning:string;context:string;createdAt:Date};
type QuizEvidence={senseId:string;kind:string;correct:boolean|null;_count:{_all:number}};
export type RecurrenceContext={source:'story'|'reading'|'dialogue'|'practice';label:string;detail:string;surface:string;date:string|null;chapterId?:string;level?:string;status:'recorded'|'available';evidence:string|null};
type Aggregate={sense:PersonalSenseForRecurrence;storyOpportunities:Map<string,RecurrenceContext>;storyTouched:Map<string,RecurrenceContext>;storyLookups:number;storyUnderstood:number;storyRecallKnown:number;storyRecallMissed:number;storyUsageAttempts:number;storyChoiceCorrect:number;storyExpressions:number;independentExpressions:number;readingCaptures:number;dialogueSessions:Set<string>;dialogueTurns:number;quizAttempts:number;quizCorrect:number;contexts:RecurrenceContext[];lastAt:Date|null};
const meaningKey=(value:string)=>value.normalize('NFKC').trim().replace(/\s+/gu,' ').toLocaleLowerCase('en-US');
const wordKey=(sense:PersonalSenseForRecurrence)=>sense.word.lexemeKey||normalizeStoryTerm(sense.word.text);
const key=(lexemeKey:string,meaning:string)=>lexemeKey+'\u0000'+meaningKey(meaning);
function empty(sense:PersonalSenseForRecurrence):Aggregate{return {sense,storyOpportunities:new Map(),storyTouched:new Map(),storyLookups:0,storyUnderstood:0,storyRecallKnown:0,storyRecallMissed:0,storyUsageAttempts:0,storyChoiceCorrect:0,storyExpressions:0,independentExpressions:0,readingCaptures:0,dialogueSessions:new Set(),dialogueTurns:0,quizAttempts:0,quizCorrect:0,contexts:[],lastAt:null}}
function add(a:Aggregate,context:RecurrenceContext,date:Date|null){a.contexts.push(context);if(date&&(!a.lastAt||date>a.lastAt))a.lastAt=date}
function iso(date:Date|null|undefined){return date?date.toISOString():null}

export function summarizePersonalSenseRecurrence(input:{senses:PersonalSenseForRecurrence[];targets:StoryTargetEvidence[];usage:UsageEvidence[];sessions:RoleEvidence[];captures:ReadingEvidence[];quizzes:QuizEvidence[];now?:Date}){
 const now=input.now??new Date(),aggregates=new Map(input.senses.map(s=>[s.id,empty(s)]));
 const byLexemeMeaning=new Map<string,PersonalSenseForRecurrence[]>();
 const byWordMeaning=new Map<string,PersonalSenseForRecurrence[]>();
 for(const sense of input.senses){
  const lexeme=wordKey(sense),group=byLexemeMeaning.get(key(lexeme,sense.meaning))??[];group.push(sense);byLexemeMeaning.set(key(lexeme,sense.meaning),group);
  const wordGroup=byWordMeaning.get(sense.wordId+'\u0000'+meaningKey(sense.meaning))??[];wordGroup.push(sense);byWordMeaning.set(sense.wordId+'\u0000'+meaningKey(sense.meaning),wordGroup);
 }
 const personalForLexeme=(lexeme:string,meaning:string)=>{const found=byLexemeMeaning.get(key(lexeme,meaning))??[];return found.length===1?found[0]:null};
 const lexemeSenseToPersonal=new Map<string,PersonalSenseForRecurrence>();
 const ambiguous=new Set<string>(),mapped=new Set<string>();
 for(const row of input.targets){const candidates=byLexemeMeaning.get(key(row.sense.lexemeKey,row.sense.meaning))??[];if(candidates.length===1){lexemeSenseToPersonal.set(row.senseId,candidates[0]);mapped.add(candidates[0].id)}else if(candidates.length>1)candidates.forEach(s=>ambiguous.add(s.id))}
 const targetRows=[...input.targets].sort((a,b)=>a.revision.chapter.level.localeCompare(b.revision.chapter.level)||a.revision.chapter.chapterIndex-b.revision.chapter.chapterIndex||b.revision.version-a.revision.version||a.revision.id.localeCompare(b.revision.id));
 const opportunitySeen=new Set<string>(),feedbackByContext=new Map<string,{row:StoryTargetEvidence;feedback:StoryTargetEvidence['revision']['feedback'][number]}>();
 for(const row of targetRows){
  const personal=personalForLexeme(row.sense.lexemeKey,row.sense.meaning);if(!personal)continue;
  const contextKey=row.revision.chapterId+'\u0000'+personal.id;
  if(!opportunitySeen.has(contextKey)){
   opportunitySeen.add(contextKey);
   const a=aggregates.get(personal.id)!;
   a.storyOpportunities.set(contextKey,{source:'story',label:row.revision.title,detail:row.revision.chapter.level+' · 第 '+row.revision.chapter.chapterIndex+' 章',surface:row.surface,date:null,chapterId:row.revision.chapterId,level:row.revision.chapter.level,status:'available',evidence:'已发布正文包含此词义'});
  }
  const feedback=row.revision.feedback.find(f=>f.target===row.surface&&(f.lookedUp||f.understood||f.recall!==null));
  if(feedback){const prior=feedbackByContext.get(contextKey);if(!prior||feedback.updatedAt>prior.feedback.updatedAt)feedbackByContext.set(contextKey,{row,feedback})}
 }
 for(const [contextKey,{row,feedback}] of feedbackByContext){
  const personal=personalForLexeme(row.sense.lexemeKey,row.sense.meaning);if(!personal)continue;
  const a=aggregates.get(personal.id)!;
  if(feedback.lookedUp)a.storyLookups++;
  if(feedback.understood)a.storyUnderstood++;
  if(feedback.recall==='known')a.storyRecallKnown++;
  if(feedback.recall==='missed')a.storyRecallMissed++;
  const evidence=[feedback.lookedUp?'查词':null,feedback.understood?'确认理解':null,feedback.recall==='known'?'回忆记得':feedback.recall==='missed'?'回忆遗漏':null].filter(Boolean).join(' · ');
  const context={source:'story' as const,label:row.revision.title,detail:row.revision.chapter.level+' · 第 '+row.revision.chapter.chapterIndex+' 章',surface:row.surface,date:iso(feedback.updatedAt),chapterId:row.revision.chapterId,level:row.revision.chapter.level,status:'recorded' as const,evidence};
  a.storyTouched.set(contextKey,context);add(a,context,feedback.updatedAt);
 }
 for(const attempt of input.usage){
  const personal=personalForLexeme(attempt.sense.lexemeKey,attempt.sense.meaning);if(!personal)continue;
  const a=aggregates.get(personal.id)!;a.storyUsageAttempts++;
  if(attempt.kind==='choice'&&attempt.correct===true)a.storyChoiceCorrect++;
  if(attempt.kind==='expression'){a.storyExpressions++;if(attempt.selfAssessment==='independent')a.independentExpressions++}
  add(a,{source:'story',label:attempt.revision.title,detail:attempt.revision.chapter.level+' · '+(attempt.kind==='choice'?'原句选词':'主动表达'),surface:personal.word.text,date:iso(attempt.createdAt),chapterId:attempt.revision.chapterId,level:attempt.revision.chapter.level,status:'recorded',evidence:attempt.kind==='choice'?(attempt.correct?'原句选择正确':'原句选择错误'):'本人表达 · '+(attempt.selfAssessment||'未自评')},attempt.createdAt);
 }
 for(const session of input.sessions){
  const snapshot=session.snapshot as unknown as {title?:string;targets?:{senseId:string;text:string;meaning:string}[]};
  const turns=session.turns as unknown as {role:string;content:string}[];
  if(!Array.isArray(snapshot?.targets)||!Array.isArray(turns))continue;
  const users=turns.filter(t=>t?.role==='user'&&typeof t.content==='string');
  const seen=new Set<string>();
  for(const target of snapshot.targets){
   if(!target||typeof target.senseId!=='string'||typeof target.text!=='string'||seen.has(target.senseId))continue;
   seen.add(target.senseId);
   const personal=lexemeSenseToPersonal.get(target.senseId);if(!personal)continue;
   const matched=users.filter(t=>matchVocabulary(t.content,target.text));if(!matched.length)continue;
   const a=aggregates.get(personal.id)!;a.dialogueSessions.add(session.id);a.dialogueTurns+=matched.length;
   const latest=matched[matched.length-1].content;
   add(a,{source:'dialogue',label:snapshot.title||'角色对话',detail:session.level+' · '+matched.length+' 次学习者表达',surface:target.text,date:iso(session.updatedAt),status:'recorded',evidence:'学习者消息命中目标词形：'+latest.slice(0,180)},session.updatedAt);
  }
 }
 for(const capture of input.captures){
  const candidates=byWordMeaning.get(capture.wordId+'\u0000'+meaningKey(capture.meaning))??[];
  if(candidates.length!==1)continue;
  const a=aggregates.get(candidates[0].id)!;a.readingCaptures++;
  add(a,{source:'reading',label:'阅读语境收藏',detail:capture.level+' · '+capture.unitId+' · 第 '+capture.paragraph+' 段',surface:capture.surface,date:iso(capture.createdAt),status:'recorded',evidence:capture.context.slice(0,220)},capture.createdAt);
 }
 for(const quiz of input.quizzes){const a=aggregates.get(quiz.senseId);if(!a)continue;a.quizAttempts+=quiz._count._all;if(quiz.correct===true)a.quizCorrect+=quiz._count._all}
 const items=[...aggregates.values()].map(a=>{
  const channels:string[]=[];
  if(a.storyLookups+a.storyUnderstood+a.storyRecallKnown+a.storyRecallMissed+a.storyUsageAttempts>0)channels.push('故事');
  if(a.readingCaptures>0)channels.push('阅读');
  if(a.dialogueTurns>0)channels.push('对话');
  if(a.quizAttempts>0)channels.push('义项练习');
  const nextSuggested:string[]=[];
  if(a.storyOpportunities.size>a.storyTouched.size)nextSuggested.push('回到故事阅读');
  if(a.readingCaptures===0)nextSuggested.push('收藏一段阅读语境');
  if(a.dialogueTurns===0)nextSuggested.push('进入角色对话');
  if(a.quizAttempts===0)nextSuggested.push('完成义项辨析');
  const contexts=[...a.contexts,...[...a.storyOpportunities].filter(([id])=>!a.storyTouched.has(id)).map(([,c])=>c)]
   .sort((x,y)=>Number(y.status==='recorded')-Number(x.status==='recorded')||(y.date||'').localeCompare(x.date||'')||x.label.localeCompare(y.label)).slice(0,5);
  return {senseId:a.sense.id,wordId:a.sense.wordId,text:a.sense.word.text,part:a.sense.part,meaning:a.sense.meaning,channels,channelCount:channels.length,storyOpportunities:a.storyOpportunities.size,storyTouched:a.storyTouched.size,storyLookups:a.storyLookups,storyUnderstood:a.storyUnderstood,storyRecallKnown:a.storyRecallKnown,storyRecallMissed:a.storyRecallMissed,storyUsageAttempts:a.storyUsageAttempts,storyChoiceCorrect:a.storyChoiceCorrect,storyExpressions:a.storyExpressions,independentExpressions:a.independentExpressions,readingCaptures:a.readingCaptures,dialogueSessions:a.dialogueSessions.size,dialogueTurns:a.dialogueTurns,quizAttempts:a.quizAttempts,quizCorrect:a.quizCorrect,lastEncounterAt:iso(a.lastAt),nextSuggested,contexts,ambiguous:ambiguous.has(a.sense.id),mappedToStory:mapped.has(a.sense.id)};
 }).sort((a,b)=>a.channelCount-b.channelCount||b.storyOpportunities-b.storyOpportunities||(a.lastEncounterAt||'').localeCompare(b.lastEncounterAt||'')||a.text.localeCompare(b.text)||a.senseId.localeCompare(b.senseId));
 return {summary:{senses:input.senses.length,mappedToStory:mapped.size,unmapped:input.senses.length-mapped.size,ambiguous:ambiguous.size,multiChannel:items.filter(i=>i.channelCount>=2).length,singleChannel:items.filter(i=>i.channelCount===1).length,noEvidence:items.filter(i=>i.channelCount===0).length,storyOpportunities:items.reduce((n,i)=>n+i.storyOpportunities,0),storyTouched:items.reduce((n,i)=>n+i.storyTouched,0),readingCaptures:items.reduce((n,i)=>n+i.readingCaptures,0),dialogueTurns:items.reduce((n,i)=>n+i.dialogueTurns,0),quizAttempts:items.reduce((n,i)=>n+i.quizAttempts,0),roleSessionsScanned:input.sessions.length,roleHistoryLimited:input.sessions.length>=500},items:items.slice(0,15),notice:'跨场景关联采用同一词头及完全一致的具体释义；同义释义对应多个词性时标记歧义并跳过。故事机会来自已发布章节，实际触达来自查词、理解、回忆、故事练习；阅读来自主动收藏的原文；对话只统计学习者消息中的精确词形命中。词形命中不证明语义正确。角色对话仅扫描最近500个会话。'};
}

export async function readPersonalSenseRecurrence(db:Db,senses:PersonalSenseForRecurrence[]){
 if(!senses.length)return summarizePersonalSenseRecurrence({senses,targets:[],usage:[],sessions:[],captures:[],quizzes:[]});
 const wordIds=[...new Set(senses.map(s=>s.wordId))],lexemeKeys=[...new Set(senses.map(wordKey).filter(Boolean))];
 const [targets,usage,sessions,captures,quizzes]=await Promise.all([
  lexemeKeys.length?db.storyRevisionTarget.findMany({where:{revision:{publishedAt:{not:null}},sense:{lexemeKey:{in:lexemeKeys}}},select:{senseId:true,surface:true,sense:{select:{id:true,lexemeKey:true,meaning:true}},revision:{select:{id:true,title:true,chapterId:true,version:true,chapter:{select:{level:true,chapterIndex:true}},feedback:{select:{target:true,lookedUp:true,understood:true,recall:true,updatedAt:true}}}}}}):Promise.resolve([]),
  lexemeKeys.length?db.senseUsageAttempt.findMany({where:{sense:{lexemeKey:{in:lexemeKeys}}},orderBy:[{createdAt:'desc'},{id:'desc'}],take:500,select:{senseId:true,kind:true,correct:true,selfAssessment:true,createdAt:true,sense:{select:{lexemeKey:true,meaning:true}},revision:{select:{title:true,chapterId:true,chapter:{select:{level:true,chapterIndex:true}}}}}}):Promise.resolve([]),
  lexemeKeys.length?db.storyRoleSession.findMany({where:{status:{in:['active','completed']}},orderBy:[{updatedAt:'desc'},{id:'desc'}],take:500,select:{id:true,level:true,snapshot:true,turns:true,updatedAt:true}}):Promise.resolve([]),
  db.coreReadingCapture.findMany({where:{wordId:{in:wordIds}},orderBy:[{createdAt:'desc'},{id:'desc'}],take:500,select:{id:true,wordId:true,unitId:true,level:true,paragraph:true,surface:true,meaning:true,context:true,createdAt:true}}),
  db.wordSenseQuiz.groupBy({by:['senseId','kind','correct'],where:{senseId:{in:senses.map(s=>s.id)},answeredAt:{not:null}},_count:{_all:true}})
 ]);
 return summarizePersonalSenseRecurrence({senses,targets,usage,sessions,captures,quizzes});
}
