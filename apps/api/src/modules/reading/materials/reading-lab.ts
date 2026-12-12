import { createHash } from 'node:crypto';
import {readCurrentReadingLabPassages,readPublishedReadingLabVersions,resolveReadingLabPassage} from './reading-lab-publications';
import {isIndependentReadingLabId} from './reading-lab-publication-contract';
import { BadRequestException, ConflictException, NotFoundException } from '@nestjs/common';
import { Prisma, PrismaClient } from '@prisma/client';
import { readingPassages, type Passage } from './reading-lab-content';
import { analyzeCoverage, loadLexicalEvidence, tokenize, singleWord } from '../../vocabulary/words/vocabulary-milestones';
import { normalizeStoryTerm } from '../../story/story-forms';
import { registerLexemes } from '../../../shared/shared-lexicon';
import { dayWindow } from '../../breadth/breadth-learning';
import { coverageSeries } from '../../breadth/breadth-analytics';
import { readingDiagnostics,readingLookupExcerpt } from '../reading-diagnostics';
import { readingYield } from '../reading-yield';
import {readingWpm,wholeReadingSeconds} from '../assessment/reading-speed';
import { readingTransferReport } from '../reading-transfer';
import { assessmentAvailable, seenAssessmentBodies, assessmentSkillGroups } from '../assessment/reading-assessment';
import { assessmentGrowth, countKnownVocabulary, vocabularySnapshotMethod } from '../../progress/assessment-growth';
import {isLocationQuestion,validateScanMillis,scanResult} from '../assessment/reading-scan-timing';
import {assessmentGuidance,type Level,type AssessmentEvidence} from '../../progress/assessment-guidance';
import {parseReadingTargets,targetHits} from '../reading-targets';
import {readPersonalCorpus} from '../../corpus/personal-corpus';
import {corpusValue} from '../../collocations/corpus-value';
import {readingPortfolios,type PortfolioCandidate} from '../reading-portfolio';
import {readingPace,timedPortfolios,type PaceSample} from '../assessment/reading-time-budget';
export type ReadingStrategy='full'|'skim'|'scan';
const passageText=(p:Passage)=>p.paragraphs.join('\n\n');
export function passageDigest(p:Passage){return createHash('sha256').update(JSON.stringify(p)).digest('hex')}
function passageFromVersionMap(id:string,digest:string,versions:Map<string,Passage>){const published=versions.get(id+'\u0000'+digest);if(published)return published;const legacy=readingPassages.find(p=>p.id===id);return legacy&&passageDigest(legacy)===digest?legacy:null}
export function gradeReading(p:Passage,answers:number[]){
 if(!Array.isArray(answers)||answers.length!==p.questions.length||answers.some((a,i)=>!Number.isInteger(a)||a<0||a>=p.questions[i].options.length))throw new BadRequestException('请完成所有理解题');
 return {correct:p.questions.filter((q,i)=>q.correct===answers[i]).length,total:p.questions.length,items:p.questions.map((q,i)=>({id:q.id,focus:q.focus,correct:q.correct,selected:answers[i],ok:q.correct===answers[i],quote:q.quote,explanation:q.explanation}))};
}
const assessmentPassages=(passages:Passage[])=>passages.map(p=>({id:p.id,body:passageText(p)}));
export async function readReadingCatalog(db:PrismaClient,level:string,assessment=false,rawTargets?:unknown){
 if(!['A1','A2','B1','B2','C1','C2',...(assessment?[]:['all'])].includes(level))throw new BadRequestException('无效等级');
 const [passages,versions]=await Promise.all([readCurrentReadingLabPassages(db),readPublishedReadingLabVersions(db)]);
 if(assessment){
  const [starts,completed]=await Promise.all([db.readingLabSession.findMany({distinct:['passageId'],select:{passageId:true}}),db.readingLabSession.findMany({where:{assessment:true,finishedAt:{not:null},level},orderBy:[{finishedAt:'desc'},{id:'asc'}],take:200})]);
  const seen=seenAssessmentBodies(assessmentPassages([...readingPassages,...versions.values()]),starts.map(s=>s.passageId)),available=passages.filter(p=>!isIndependentReadingLabId(p.id)&&assessmentAvailable({id:p.id,body:passageText(p)},seen));
  const history:AssessmentEvidence[]=completed.flatMap(s=>{const p=passageFromVersionMap(s.passageId,s.passageDigest,versions);if(!p||p.level!==s.level||passageDigest(p)!==s.passageDigest||!s.finishedAt||s.finishedAt<s.startedAt||!s.readingSeconds||s.lookups.length||!Array.isArray(s.answers))return [];
   try{const g=gradeReading(p,s.answers as number[]);if(g.correct!==s.correct||g.total!==s.total)return [];const gist=assessmentSkillGroups(g.items).find(x=>x.key==='gist')!,scan=scanResult(g.items,s.scanMillis,s.readingSeconds,s.assessment,s.strategy);return [{id:s.id,body:passageText(p),level:s.level,strategy:s.strategy,finishedAt:s.finishedAt,correct:g.correct,total:g.total,gistCorrect:gist.correct,gistTotal:gist.total,scanCorrect:scan?.correct??null,scanTotal:scan?.total??null}]}catch{return []}});
  const inventory=available.map(p=>({level:p.level,body:passageText(p),locateQuestions:p.questions.filter(q=>isLocationQuestion(q.focus)).length}));
  const guidance=(['full','skim','scan'] as const).map(strategy=>assessmentGuidance(level as Level,strategy,history,inventory));
  const items=available.filter(p=>p.level===level).map(p=>({id:p.id,title:'未开启测评材料',zh:'',level:p.level,theme:'',source:p.source,coverage:{tokens:tokenize(passageText(p)).length},questions:p.questions.length,locateQuestions:p.questions.filter(q=>isLocationQuestion(q.focus)).length,previous:null})).sort((a,b)=>b.coverage.tokens-a.coverage.tokens||a.id.localeCompare(b.id));
  return {level,items,guidance,notice:'仅列出未有开始记录的材料，正文及生词提示在开始前保持隐藏。已开启即计入接触历史。'};
 }
 let targets:string[];try{targets=parseReadingTargets(rawTargets)}catch(e){throw new BadRequestException(e instanceof Error?e.message:'无效目标词')}
 const now=new Date(),from=new Date(now.getTime()-30*86400000);
 const [lex,attempts,timed]=await Promise.all([loadLexicalEvidence(db),db.readingLabSession.findMany({where:{...(level==='all'?{}:{level}),finishedAt:{not:null}},orderBy:{finishedAt:'desc'},select:{passageId:true,correct:true,total:true,passageDigest:true}}),db.readingLabSession.findMany({where:{strategy:'full',finishedAt:{gte:from,lte:now}},orderBy:[{finishedAt:'desc'},{id:'asc'}],take:60,select:{passageId:true,passageDigest:true,level:true,strategy:true,tokenCount:true,readingSeconds:true,correct:true,total:true,answers:true,startedAt:true,finishedAt:true,scanMillis:true}})]);
 const paceSamples:PaceSample[]=timed.flatMap(s=>{
  const p=passageFromVersionMap(s.passageId,s.passageDigest,versions);
  if(!p||s.level!==p.level||!s.finishedAt||s.finishedAt<s.startedAt||!Array.isArray(s.answers))return [];
  const body=passageText(p);if(tokenize(body).length!==s.tokenCount)return [];
  try{const grade=gradeReading(p,s.answers as number[]);if(grade.correct!==s.correct||grade.total!==s.total)return [];
   return [{bodyKey:createHash('sha256').update(body).digest('hex'),strategy:s.strategy,tokenCount:s.tokenCount,readingSeconds:s.readingSeconds,correct:grade.correct,total:grade.total,finishedAt:s.finishedAt,scanMillis:s.scanMillis}];
  }catch{return []}
 });
 const pace=readingPace(paceSamples,now);
 // For targeted practice, check all starts, including unfinished attempts and equivalent bodies.
 const started=targets.length?await db.readingLabSession.findMany({distinct:['passageId'],select:{passageId:true}}):[];
 const seen=targets.length?seenAssessmentBodies(assessmentPassages(passages),started.map(s=>s.passageId)):null;
 const candidates:PortfolioCandidate[]=[];
 // Portfolio scope is independent of the catalog level; collect every eligible passage.
 const rows=passages.map(p=>{
  const fullCoverage=analyzeCoverage(passageText(p),lex.evidence,lex.aliases,Number.MAX_SAFE_INTEGER),coverage={...fullCoverage,unknown:fullCoverage.unknown.slice(0,50)},previous=attempts.find(a=>a.passageId===p.id&&a.passageDigest===passageDigest(p));
  const distance=Math.abs(coverage.withFormsPercent-95);
  const score=(previous?previous.correct!==null&&previous.total&&previous.correct/previous.total<0.8?5:-15:15)-distance/3+Math.min(5,coverage.unknown.filter(t=>t.state==='new').length)+(p.id.includes(':long-')?4:0);
  const hits=targets.length?targetHits(p.paragraphs,targets):[];
  if((!targets.length||hits.length)&&fullCoverage.tokens<=4000&&fullCoverage.withFormsPercent>=90)candidates.push({id:p.id,title:p.title,level:p.level,kind:'lab',tokens:fullCoverage.tokens,coverage:fullCoverage.withFormsPercent,ready:fullCoverage.unknown.filter(w=>w.state==='new').map(w=>w.token),targets:hits.map(h=>h.term)});
  return {id:p.id,title:p.title,zh:p.zh,level:p.level,theme:p.theme,source:p.source,coverage,value:corpusValue(fullCoverage,hits),targetHits:hits,unopened:seen===null?null:assessmentAvailable({id:p.id,body:passageText(p)},seen),questions:p.questions.length,previous:previous?{correct:previous.correct,total:previous.total}:null,score};
 }).filter(p=>level==='all'||p.level===level).sort((a,b)=>b.score-a.score||b.coverage.tokens-a.coverage.tokens||a.id.localeCompare(b.id));
 const [diagnostics,corpus]=await Promise.all([level==='all'&&!targets.length?readCatalogDiagnostics(db,lex,passages):Promise.resolve(null),targets.length?readPersonalCorpus(db,targets,lex,c=>candidates.push(c)):Promise.resolve(null)]);
 return {level,items:rows,diagnostics,targets,corpus,portfolios:readingPortfolios(candidates),timePlanning:{pace,plans:timedPortfolios(candidates,pace)},notice:'推荐优先考虑个人词形覆盖约 95%、待学词复现与最近理解题证据。未登记词保留未知；95% 为本项目选材启发式，并非保证理解的阈值。'};
}
async function readCatalogDiagnostics(db:PrismaClient,lex:Awaited<ReturnType<typeof loadLexicalEvidence>>,passages:Passage[]){
  const versions=await readPublishedReadingLabVersions(db);
 const sessions=await db.readingLabSession.findMany({where:{finishedAt:{not:null}},orderBy:[{finishedAt:'desc'},{id:'asc'}],take:200,select:{id:true,passageId:true,passageDigest:true,finishedAt:true,answers:true,correct:true,total:true,lookups:true}});
 const valid=sessions.flatMap(s=>{
  const p=passageFromVersionMap(s.passageId,s.passageDigest,versions);
  if(!p||!s.finishedAt||!Array.isArray(s.answers))return [];
  try{
   const grade=gradeReading(p,s.answers as number[]);
   if(grade.correct!==s.correct||grade.total!==s.total)return [];
   const body=passageText(p),terms=new Set(tokenize(body)),lookups=s.lookups.filter(t=>terms.has(t));
   const contexts=new Map<string,{paragraph:number;text:string}>();
   for(const token of new Set(lookups)){
    const excerpt=readingLookupExcerpt(p.paragraphs,token,normalizeStoryTerm);
    if(excerpt)contexts.set(token,excerpt);
   }
   return [{id:s.id,passageId:p.id,title:p.title,level:p.level,finishedAt:s.finishedAt,lookups,questions:grade.items,bodyKey:createHash('sha256').update(body.trim()).digest('hex'),contexts}];
  }catch{return []}
 });
 return readingDiagnostics(valid,lex.words,lex.aliases);
}
function readingSessionView(session:{id:string;startedAt:Date;strategy:string;assessment:boolean;tokenCount:number;exactKnown:number;mappedKnown:number},p:Passage){
 return {id:session.id,startedAt:session.startedAt,strategy:session.strategy,assessment:session.assessment,tokenCount:session.tokenCount,exactKnown:session.exactKnown,mappedKnown:session.mappedKnown,passage:{id:p.id,title:p.title,zh:p.zh,level:p.level,theme:p.theme,source:p.source,paragraphs:p.paragraphs,questions:p.questions.map(({id,focus,prompt,options})=>({id,focus,prompt,options}))}};
}
export async function resumeReadingLab(db:PrismaClient,id:string){
 const s=await db.readingLabSession.findUnique({where:{id}});
 if(!s)throw new NotFoundException('训练不存在');
 if(s.assessment)throw new ConflictException('独立首次测评不支持草稿恢复');
 const p=await resolveReadingLabPassage(db,s.passageId,s.passageDigest);if(!p)throw new ConflictException('文章版本已归档或不存在，请联系内容管理员恢复历史版本');
 if(s.passageDigest!==passageDigest(p))throw new ConflictException('文章版本已变化，请开启新训练');
 const session=readingSessionView(s,p);
 if(!s.finishedAt)return {session,grade:null};
 if(!Array.isArray(s.answers)||!s.readingSeconds)throw new ConflictException('训练结果不完整');
 const result=gradeReading(p,s.answers as number[]);
 if(result.correct!==s.correct||result.total!==s.total)throw new ConflictException('训练结果校验失败');
 return {session,grade:{session:s,...result,scan:null}};
}
export async function startReadingLab(db:PrismaClient,id:string,passageId:string,strategy:ReadingStrategy,assessment=false){
 if(!['full','skim','scan'].includes(strategy))throw new BadRequestException('无效训练方式');
 const p=await resolveReadingLabPassage(db,passageId);if(!p)throw new NotFoundException('文章不存在');
 if(assessment&&isIndependentReadingLabId(p.id))throw new ConflictException('独立教材暂仅用于普通阅读训练');
 const digest=passageDigest(p);
 const session=await db.$transaction(async tx=>{
  // Both practice and assessment starts share a transaction lock for the same current body.
  const bodyHash=createHash('sha256').update(passageText(p).trim()).digest();
  await tx.$executeRaw`SELECT pg_advisory_xact_lock(491076::int, ${bodyHash.readInt32BE(0)}::int)`;
  const old=await tx.readingLabSession.findUnique({where:{id}});
  if(old){
   if(old.passageId!==p.id||old.passageDigest!==digest||old.strategy!==strategy||old.assessment!==assessment||old.finishedAt)throw new ConflictException('训练标识已使用');
   return old;
  }
  if(assessment){
   const versions=await readPublishedReadingLabVersions(tx);
   const equivalent=[...new Set(assessmentPassages([...readingPassages,...versions.values(),p]).filter(x=>x.body.trim()===passageText(p).trim()).map(x=>x.id))];
   if(await tx.readingLabSession.count({where:{passageId:{in:equivalent}}}))throw new ConflictException('材料已有开始记录，请选择其他测评材料');
  }
  const lex=await loadLexicalEvidence(tx),coverage=analyzeCoverage(passageText(p),lex.evidence,lex.aliases);
  const counts=assessment?countKnownVocabulary(lex.evidence,lex.aliases):null;
  return tx.readingLabSession.create({data:{id,passageId:p.id,level:p.level,strategy,assessment,passageDigest:digest,tokenCount:coverage.tokens,exactKnown:coverage.exactKnown,mappedKnown:coverage.mappedKnown,knownFormsAtStart:counts?.knownForms??null,headwordsAtStart:counts?.headwordEstimate??null,vocabularyMethod:counts?vocabularySnapshotMethod:null}});
 },{timeout:30000});
 return readingSessionView(session,p);
}
export async function lookupReadingLab(db:PrismaClient,id:string,rawToken:string,capture=false){
 const token=normalizeStoryTerm(rawToken);
 if(!singleWord(token)||token.length>200)throw new BadRequestException('无效词形');
 return db.$transaction(async tx=>{
  await tx.$queryRaw`SELECT id FROM "ReadingLabSession" WHERE id = ${id} FOR UPDATE`;
  const s=await tx.readingLabSession.findUnique({where:{id}});if(!s)throw new NotFoundException('训练不存在');
  if(s.finishedAt)throw new ConflictException('本次训练已结束');
  if(s.assessment)throw new ConflictException('独立测评期间关闭站内查词及收藏');
  const p=await resolveReadingLabPassage(db,s.passageId,s.passageDigest);if(!p)throw new ConflictException('文章版本已归档或不存在，请联系内容管理员恢复历史版本');
  if(s.passageDigest!==passageDigest(p)||!tokenize(passageText(p)).includes(token))throw new BadRequestException('词形不在当前文章中');
  let word=await tx.word.findUnique({where:{normalized:token},select:{id:true,text:true,meaning:true,part:true,phonetic:true,mastery:true}});
  const reference=await tx.dictionaryEntryReference.findFirst({where:{normalized:token},orderBy:{snapshot:{importedAt:'desc'}},select:{translation:true,part:true,phonetic:true}});
  if(capture&&!word){
   await registerLexemes(tx,[{text:token}]);
   word=await tx.word.upsert({where:{normalized:token},create:{normalized:token,text:token,lexemeKey:token},update:{},select:{id:true,text:true,meaning:true,part:true,phonetic:true,mastery:true}});
  }
  if(capture&&!s.captures.includes(token))await tx.readingLabSession.update({where:{id},data:{captures:{push:token}}});
  if(!s.lookups.includes(token))await tx.readingLabSession.update({where:{id},data:{lookups:{push:token}}});
  if(word){
   const encounter=createHash('sha256').update(JSON.stringify(['reading-lab',id,word.id])).digest('hex');
   await tx.vocabularyEncounter.createMany({data:[{id:encounter,wordId:word.id,kind:'reading_lookup'}],skipDuplicates:true});
  }
  return {token,word,reference,captured:capture||s.captures.includes(token)};
 });
}
export async function finishReadingLab(db:PrismaClient,id:string,input:{readingSeconds:number;answers:number[];scanMillis?:number[]},now=new Date()){
 return db.$transaction(async tx=>{
  await tx.$queryRaw`SELECT id FROM "ReadingLabSession" WHERE id = ${id} FOR UPDATE`;
  const s=await tx.readingLabSession.findUnique({where:{id}});if(!s)throw new NotFoundException('训练不存在');
  const p=await resolveReadingLabPassage(db,s.passageId,s.passageDigest);if(!p)throw new ConflictException('文章版本已归档或不存在，请联系内容管理员恢复历史版本');
  if(s.passageDigest!==passageDigest(p))throw new ConflictException('文章版本已变化，请开启新训练');
  const result=gradeReading(p,input.answers);
  let scanMillis:number[];try{scanMillis=validateScanMillis(input.scanMillis,p.questions,s.assessment,s.strategy,input.readingSeconds)}catch(e){throw new BadRequestException(e instanceof Error?e.message:'定位计时无效')}
  if(s.finishedAt){
   if(JSON.stringify(s.answers)!==JSON.stringify(input.answers)||s.readingSeconds!==input.readingSeconds||JSON.stringify(s.scanMillis)!==JSON.stringify(scanMillis))throw new ConflictException('训练已提交');
   return {session:s,...result,scan:scanResult(result.items,s.scanMillis,input.readingSeconds,s.assessment,s.strategy)};
  }
  if(!Number.isInteger(input.readingSeconds)||input.readingSeconds<1||input.readingSeconds>3600||input.readingSeconds>Math.ceil((now.getTime()-s.startedAt.getTime())/1000)+2)throw new BadRequestException('阅读计时超出有效范围，请重新开始');
  const session=await tx.readingLabSession.update({where:{id},data:{finishedAt:now,readingSeconds:input.readingSeconds,answers:input.answers,correct:result.correct,total:result.total,scanMillis}});
  return {session,...result,scan:scanResult(result.items,scanMillis,input.readingSeconds,s.assessment,s.strategy)};
 });
}
export async function readDocumentCoverage(db:PrismaClient,id:string){
 const doc=await db.readingDocument.findUnique({where:{id},select:{name:true,text:true}});
 if(!doc)throw new NotFoundException('阅读材料不存在');
 const lex=await loadLexicalEvidence(db);
 return {name:doc.name,...analyzeCoverage(doc.text,lex.evidence,lex.aliases)};
}
export async function readReadingGrowth(db:PrismaClient){
 const [sessions,versions,passages]=await Promise.all([db.readingLabSession.findMany({where:{finishedAt:{not:null}},orderBy:{finishedAt:'desc'},take:200}),readPublishedReadingLabVersions(db),readCurrentReadingLabPassages(db)]);
 const valid=sessions.flatMap(s=>{const p=passageFromVersionMap(s.passageId,s.passageDigest,versions);if(!p||passageDigest(p)!==s.passageDigest||!Array.isArray(s.answers)||!s.readingSeconds)return [];
  try{const grade=gradeReading(p,s.answers as number[]);if(s.correct!==grade.correct||s.total!==grade.total)return [];
   return [{...s,title:p.title,grade,wpm:readingWpm(s)}]}catch{return []}
 });
 const levels=['A1','A2','B1','B2','C1','C2'].map(level=>{
  const rows=valid.filter(s=>s.level===level),first=new Map<string,typeof rows[number]>();
  for(const row of [...rows].reverse())if(!first.has(row.passageId))first.set(row.passageId,row);
  const sampled=[...first.values()],speedSample=sampled.filter(r=>wholeReadingSeconds(r)!==null),minutes=speedSample.reduce((n,r)=>n+wholeReadingSeconds(r)!,0)/60,total=sampled.reduce((n,r)=>n+r.grade.total,0),correct=sampled.reduce((n,r)=>n+r.grade.correct,0);
  return {level,attempts:rows.length,passages:sampled.length,wpm:minutes?Math.round(speedSample.reduce((n,r)=>n+r.tokenCount,0)/minutes):null,accuracy:total?Math.round(correct/total*100):null,lookupPer100:sampled.length?Math.round(sampled.reduce((n,r)=>n+r.lookups.length,0)/sampled.reduce((n,r)=>n+r.tokenCount,0)*1000)/10:null};
 });
 const latest=new Map<string,typeof valid[number]>();for(const s of valid)if(!latest.has(s.passageId))latest.set(s.passageId,s);
 const skills=new Map<string,{focus:string;correct:number;total:number}>();
 for(const row of latest.values())for(const q of row.grade.items){const v=skills.get(q.focus)??{focus:q.focus,correct:0,total:0};v.total++;if(q.ok)v.correct++;skills.set(q.focus,v)}
 const strategies=['full','skim','scan'].map(strategy=>{const rows=valid.filter(s=>s.strategy===strategy);return {strategy,attempts:rows.length,accuracy:rows.length?Math.round(100*rows.reduce((n,r)=>n+r.grade.correct,0)/rows.reduce((n,r)=>n+r.grade.total,0)):null}});
 const trend=new Map<string,{date:string;level:string;attempts:number;tokens:number;speedTokens:number;seconds:number;correct:number;total:number;lookups:number}>();
 for(const s of valid){const date=dayWindow(s.finishedAt!).date,key=date+':'+s.level,g=trend.get(key)??{date,level:s.level,attempts:0,tokens:0,speedTokens:0,seconds:0,correct:0,total:0,lookups:0};g.attempts++;g.tokens+=s.tokenCount;const whole=wholeReadingSeconds(s);if(whole!==null){g.speedTokens+=s.tokenCount;g.seconds+=whole;}g.correct+=s.grade.correct;g.total+=s.grade.total;g.lookups+=s.lookups.length;trend.set(key,g)}
 // Match only actual successful word-level promotions strictly between comparable sessions.
 const earliest=valid.reduce<Date|null>((min,s)=>!min||s.startedAt<min?s.startedAt:min,null);
 const latestStart=valid.reduce<Date|null>((max,s)=>!max||s.startedAt>max?s.startedAt:max,null);
 const promotions=earliest&&latestStart&&earliest<latestStart?await db.wordBreadthDecision.findMany({where:{action:'known',before:'NEW',after:'PASSIVE',createdAt:{gt:earliest,lt:latestStart}},select:{wordId:true,action:true,before:true,after:true,createdAt:true,word:{select:{normalized:true,mastery:true}}}}):[];
 const tokensByPassage=new Map(passages.map(p=>[p.id,tokenize(passageText(p))]));
 const decisions=promotions.map(({word,...d})=>({...d,...word}));
 const yieldRows=readingYield(valid,decisions,tokensByPassage);
 // Earliest start includes unfinished and previous-version sessions, independent of the last 200 completions.
 const firstStarts=valid.length?await db.readingLabSession.findMany({where:{passageId:{in:passages.map(p=>p.id)}},orderBy:[{startedAt:'asc'},{id:'asc'}],distinct:['passageId'],select:{id:true,passageId:true,startedAt:true}}):[];
 const bodyKeys=new Map(passages.map(p=>[p.id,createHash('sha256').update(passageText(p).trim()).digest('hex')]));
 const {rows:transferRows,wordReport:transferWordReport}=readingTransferReport(valid,firstStarts,decisions,tokensByPassage,bodyKeys);
 const assessmentRows=valid.filter(s=>s.assessment&&s.lookups.length===0&&s.tokenCount>0).map(s=>({id:s.id,title:s.title,level:s.level,strategy:s.strategy,startedAt:s.startedAt,finishedAt:s.finishedAt,tokenCount:s.tokenCount,exactCoverage:Math.round(s.exactKnown/s.tokenCount*1000)/10,wpm:s.strategy==='scan'?null:s.wpm,correct:s.grade.correct,total:s.grade.total,knownFormsAtStart:s.knownFormsAtStart,headwordsAtStart:s.headwordsAtStart,vocabularyMethod:s.vocabularyMethod,skills:assessmentSkillGroups(s.grade.items)}));
 const scanRows=valid.flatMap(s=>{const scan=scanResult(s.grade.items,s.scanMillis,s.readingSeconds!,s.assessment,s.strategy);return scan&&s.lookups.length===0?[{id:s.id,title:s.title,level:s.level,finishedAt:s.finishedAt,tokenCount:s.tokenCount,...scan}]:[]});
 return {scanRows,assessmentGrowth:assessmentGrowth(assessmentRows),assessmentRows,transferRows,transferWordReport,yieldRows,completed:valid.length,coverageSeries:coverageSeries(valid),levels,strategies,trend:[...trend.values()].sort((a,b)=>a.date.localeCompare(b.date)||a.level.localeCompare(b.level)).map(g=>({date:g.date,level:g.level,attempts:g.attempts,wpm:g.seconds?Math.round(g.speedTokens*60/g.seconds):null,accuracy:Math.round(g.correct/g.total*100),lookupPer100:Math.round(g.lookups/g.tokens*1000)/10})),skills:[...skills.values()],recent:valid.slice(0,20).map(s=>({id:s.id,title:s.title,level:s.level,strategy:s.strategy,date:dayWindow(s.finishedAt!).date,wpm:s.wpm,seconds:wholeReadingSeconds(s),correct:s.correct,total:s.total,lookups:s.lookups.length,lookupPer100:Math.round(s.lookups.length/s.tokenCount*1000)/10,coverage:Math.round(s.exactKnown/s.tokenCount*1000)/10})),notice:'最近 200 条有效完成训练。全文速度使用阅读计时，逐题定位耗时不参与WPM，查词为每篇去重词形，客观题由服务端判分。按等级统计取样范围内每篇最早记录，技能统计每篇最新记录；不同难度不直接比较。'};
}
