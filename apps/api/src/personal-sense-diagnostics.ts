import { NotFoundException } from '@nestjs/common';
import { Prisma, type PrismaClient } from '@prisma/client';

const kinds=['meaning','blank'] as const;
type Kind=typeof kinds[number];
type Sense={id:string;wordId:string;part:string;meaning:string;example:string;mastery:string;reviewDueAt:Date|null;word:{text:string};reviewLogs:{rating:number;reviewedAt:Date}[]};
type Answer={senseId:string;kind:string;correct:boolean|null;answeredAt:Date|null};
type Count={kind:string;correct:boolean|null;_count:{_all:number}};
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
  return {words,wordsWithoutSenses,senses:senses.length,mastery,skills,review:{due,fresh,upcoming,missingExample,reviewed,forgotten,events:reviewCount},priorityCount:priorities.length,priorities:priorities.slice(0,20).map(({rank,...s})=>s),recentLimit:500};
}
export async function personalSenseDiagnostics(db:PrismaClient,bankId?:string,now=new Date()){
  return db.$transaction(async tx=>{
    if(bankId&&!await tx.bank.findUnique({where:{id:bankId},select:{id:true}}))throw new NotFoundException('词库不存在');
    const wordScope:Prisma.WordWhereInput=bankId?{banks:{some:{bankId}}}:{};
    const scope:Prisma.WordSenseWhereInput={archivedAt:null,word:wordScope};
    const [senses,recent,counts,reviewCount,words,wordsWithoutSenses]=await Promise.all([
      tx.wordSense.findMany({where:scope,select:{id:true,wordId:true,part:true,meaning:true,example:true,mastery:true,reviewDueAt:true,word:{select:{text:true}},reviewLogs:{orderBy:[{reviewedAt:'desc'},{id:'desc'}],take:1,select:{rating:true,reviewedAt:true}}}}),
      tx.wordSenseQuiz.findMany({where:{sense:scope,answeredAt:{not:null}},orderBy:[{answeredAt:'desc'},{id:'desc'}],take:500,select:{senseId:true,kind:true,correct:true,answeredAt:true}}),
      tx.wordSenseQuiz.groupBy({by:['kind','correct'],where:{sense:scope,answeredAt:{not:null}},_count:{_all:true}}),
      tx.wordSenseReview.count({where:{sense:scope}}),
      tx.word.count({where:wordScope}),
      tx.word.count({where:{...wordScope,personalSenses:{none:{archivedAt:null}}}})
    ]);
    return summarizePersonalDiagnostics(senses,recent,counts,reviewCount,words,wordsWithoutSenses,now);
  },{isolationLevel:Prisma.TransactionIsolationLevel.RepeatableRead,timeout:30000});
}
