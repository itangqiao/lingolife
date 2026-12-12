import { NotFoundException } from '@nestjs/common';
import { Prisma, type PrismaClient } from '@prisma/client';
import { senseMemorySnapshot } from './sense-srs';
import { readPersonalSenseRecurrence } from './personal-sense-recurrence';
import {readingRecognitionEligible,readingRecognitionLimit,summarizeReadingSenseRecognition} from '../../reading/assessment/reading-sense-report';

const kinds=['meaning','blank'] as const;
type Kind=typeof kinds[number];
type Sense={id:string;wordId:string;part:string;meaning:string;example:string;mastery:string;reviewDueAt:Date|null;reviewCard?:Prisma.JsonValue|null;word:{text:string;normalized:string;lexemeKey:string|null};reviewLogs:{rating:number;reviewedAt:Date}[]};
type Answer={senseId:string;kind:string;correct:boolean|null;answeredAt:Date|null};
type Count={kind:string;correct:boolean|null;_count:{_all:number}};
export type MemoryEvidence={id:string;text:string;part:string;meaning:string;stability:number;difficulty:number;retrievability:number;elapsedDays:number;scheduledDays:number;reps:number;lapses:number;lastReviewedAt:Date;dueAt:Date};
export function summarizeMemoryEvidence(rows:MemoryEvidence[],senseCount:number,now:Date){
 const values=(key:'retrievability'|'stability'|'difficulty')=>rows.map(r=>r[key]).filter(Number.isFinite).sort((a,b)=>a-b);
 const median=(items:number[])=>items.length?(items.length%2?items[(items.length-1)/2]:(items[items.length/2-1]+items[items.length/2])/2):null;
 const average=(items:number[])=>items.length?items.reduce((sum,n)=>sum+n,0)/items.length:null;
 const riskItems=rows.map(row=>{
  const risk=row.retrievability<0.7?'critical':row.retrievability<0.9?'below-target':'at-target';
  const overdueDays=Math.max(0,(now.getTime()-row.dueAt.getTime())/86400000);
  const rank=(1-row.retrievability)*100+Math.min(overdueDays,30)*0.25+Math.min(row.lapses,5)*0.5;
  return {...row,risk,overdueDays,rank};
 }).sort((a,b)=>b.rank-a.rank||a.retrievability-b.retrievability||a.id.localeCompare(b.id));
 return {reviewed:rows.length,new:senseCount-rows.length,targetRetention:0.9,belowTarget:rows.filter(r=>r.retrievability<0.9).length,critical:rows.filter(r=>r.retrievability<0.7).length,atTarget:rows.filter(r=>r.retrievability>=0.9).length,meanRetrievability:average(values('retrievability')),medianStabilityDays:median(values('stability')),meanDifficulty:average(values('difficulty')),totalLapses:rows.reduce((sum,r)=>sum+r.lapses,0),overdue:rows.filter(r=>r.dueAt<=now).length,riskItems:riskItems.slice(0,15).map(({rank,...item})=>item)};
}
export function summarizePersonalDiagnostics(senses:Sense[],recent:Answer[],counts:Count[],reviewCount:number,words:number,wordsWithoutSenses:number,now:Date){
  const mastery={NEW:0,PASSIVE:0,LEARNING:0,ACTIVE:0};
  const evidence=new Map<string,Map<Kind,boolean>>();
  const active=new Set(senses.map(s=>s.id));
  for(const row of recent){
    if(!active.has(row.senseId)||row.correct===null||!row.answeredAt||!kinds.includes(row.kind as Kind))continue;
    const byKind=evidence.get(row.senseId)??new Map<Kind,boolean>();
    const kind=row.kind as Kind;
    if(!byKind.has(kind))byKind.set(kind,row.correct);
    evidence.set(row.senseId,byKind);
  }
  const skills=kinds.map(kind=>{
    const rows=counts.filter(c=>c.kind===kind&&c.correct!==null);
    const attempts=rows.reduce((n,r)=>n+r._count._all,0);
    const correct=rows.filter(r=>r.correct===true).reduce((n,r)=>n+r._count._all,0);
    const assessed=senses.filter(s=>evidence.get(s.id)?.has(kind)).length;
    const wrong=senses.filter(s=>evidence.get(s.id)?.get(kind)===false).length;
    return {kind,attempts,correct,accuracy:attempts?correct/attempts:null,recentAssessed:assessed,recentWrong:wrong};
  });
  let due=0,fresh=0,upcoming=0,missingExample=0,forgotten=0,reviewed=0;
  const memoryRows=senses.flatMap(s=>{const snapshot=senseMemorySnapshot(s.reviewCard??null,now);return snapshot?[{id:s.id,text:s.word.text,part:s.part,meaning:s.meaning,...snapshot,dueAt:s.reviewDueAt??snapshot.dueAt}]:[]});
  const memory=summarizeMemoryEvidence(memoryRows,senses.length,now);
  const priorities=senses.flatMap(s=>{
    if(Object.hasOwn(mastery,s.mastery))mastery[s.mastery as keyof typeof mastery]++;
    const reasons:string[]=[];
    const latest=s.reviewLogs[0];
    if(latest){reviewed++;if(latest.rating===1)forgotten++}
    if(!s.example.trim()){missingExample++;reasons.push('missing-example')}
    else if(!s.reviewDueAt)fresh++;
    else if(s.reviewDueAt<=now){due++;reasons.push('due')}
    else upcoming++;
    const byKind=evidence.get(s.id);
    if(byKind?.get('meaning')===false)reasons.push('meaning-wrong');
    if(byKind?.get('blank')===false)reasons.push('blank-wrong');
    if(latest?.rating===1)reasons.push('forgotten');
    if(!reasons.length)return [];
    return [{id:s.id,wordId:s.wordId,text:s.word.text,part:s.part,meaning:s.meaning,reasons,lastRating:latest?.rating??null,reviewDueAt:s.reviewDueAt,rank:reasons.reduce((n,r)=>n+({'due':8,'meaning-wrong':5,'blank-wrong':5,'forgotten':4,'missing-example':2}[r]??0),0)}];
  }).sort((a,b)=>b.rank-a.rank||(a.reviewDueAt?.getTime()??Infinity)-(b.reviewDueAt?.getTime()??Infinity)||a.id.localeCompare(b.id));
  return {words,wordsWithoutSenses,senses:senses.length,mastery,skills,memory,review:{due,fresh,upcoming,missingExample,reviewed,forgotten,events:reviewCount},priorityCount:priorities.length,priorities:priorities.slice(0,20).map(({rank,...s})=>s),recentLimit:500};
}
export async function personalSenseDiagnostics(db:PrismaClient,bankId?:string,now=new Date()){
  return db.$transaction(async tx=>{
    if(bankId&&!await tx.bank.findUnique({where:{id:bankId},select:{id:true}}))throw new NotFoundException('词库不存在');
    const wordScope:Prisma.WordWhereInput=bankId?{banks:{some:{bankId}}}:{};
    const scope:Prisma.WordSenseWhereInput={archivedAt:null,word:wordScope};
    const [senses,recent,counts,reviewCount,words,wordsWithoutSenses]=await Promise.all([
      tx.wordSense.findMany({where:scope,select:{id:true,wordId:true,part:true,meaning:true,fingerprint:true,example:true,mastery:true,reviewDueAt:true,reviewCard:true,word:{select:{text:true,normalized:true,lexemeKey:true}},reviewLogs:{orderBy:[{reviewedAt:'desc'},{id:'desc'}],take:1,select:{rating:true,reviewedAt:true}}}}),
      tx.wordSenseQuiz.findMany({where:{sense:scope,answeredAt:{not:null}},orderBy:[{answeredAt:'desc'},{id:'desc'}],take:500,select:{senseId:true,kind:true,correct:true,answeredAt:true}}),
      tx.wordSenseQuiz.groupBy({by:['kind','correct'],where:{sense:scope,answeredAt:{not:null}},_count:{_all:true}}),
      tx.wordSenseReview.count({where:{sense:scope}}),
      tx.word.count({where:wordScope}),
      tx.word.count({where:{...wordScope,personalSenses:{none:{archivedAt:null}}}})
    ]);
    const report=summarizePersonalDiagnostics(senses,recent,counts,reviewCount,words,wordsWithoutSenses,now);
    const recurrence=await readPersonalSenseRecurrence(tx,senses.map(s=>({id:s.id,wordId:s.wordId,part:s.part,meaning:s.meaning,word:s.word})));
    const eligibleIds=senses.filter(readingRecognitionEligible).map(s=>s.id);
    const recognitionRows=eligibleIds.length?await tx.readingSenseRecognition.findMany({where:{senseId:{in:eligibleIds},createdAt:{lte:now}},orderBy:[{createdAt:'desc'},{id:'desc'}],take:readingRecognitionLimit+1,select:{id:true,senseId:true,senseFingerprint:true,term:true,part:true,meaning:true,bodyHash:true,passageId:true,paragraph:true,context:true,result:true,createdAt:true}}):[];
    const readingRecognition=summarizeReadingSenseRecognition(senses,recognitionRows);
    return {...report,recurrence,readingRecognition};
  },{isolationLevel:Prisma.TransactionIsolationLevel.RepeatableRead,timeout:30000});
}
