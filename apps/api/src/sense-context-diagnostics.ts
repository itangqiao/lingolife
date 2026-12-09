import { NotFoundException } from '@nestjs/common';
import { Prisma, type PrismaClient } from '@prisma/client';

const key=(text:string)=>text.trim().replace(/\s+/gu,' ').toLocaleLowerCase('en-US');
type AttemptGroup={example:string;kind:string;correct:boolean|null;_count:{_all:number};_max:{answeredAt:Date|null}};
type Score={attempts:number;correct:number};
export type ContextScore={attempts:number;correct:number;accuracy:number|null;lastAnsweredAt:string|null;meaning:Score;blank:Score};
const empty=():ContextScore=>({attempts:0,correct:0,accuracy:null,lastAnsweredAt:null,meaning:{attempts:0,correct:0},blank:{attempts:0,correct:0}});
type LibraryRow={text:string;archivedAt:Date|null};
export function summarizeContextScores<T extends LibraryRow>(primary:string,rows:readonly T[],groups:readonly AttemptGroup[]){
  const stats=new Map<string,ContextScore>(),labels=new Map<string,string>();
  for(const group of groups){
    if(group.correct===null||!group._max.answeredAt||!['meaning','blank'].includes(group.kind)||!key(group.example))continue;
    const k=key(group.example),score=stats.get(k)??empty();
    const n=group._count._all,correct=group.correct?n:0,kind=group.kind as 'meaning'|'blank';
    score.attempts+=n;score.correct+=correct;score[kind].attempts+=n;score[kind].correct+=correct;
    score.accuracy=score.attempts?score.correct/score.attempts:null;
    const date=group._max.answeredAt.toISOString();
    if(!score.lastAnsweredAt||date>score.lastAnsweredAt){score.lastAnsweredAt=date;labels.set(k,group.example)}
    stats.set(k,score);
  }
  const scoreFor=(text:string)=>stats.get(key(text))??empty();
  const currentKeys=new Set([primary,...rows.filter(r=>!r.archivedAt).map(r=>r.text)].map(key).filter(Boolean));
  const libraryKeys=new Set([primary,...rows.map(r=>r.text)].map(key).filter(Boolean));
  const current=[...currentKeys].map(k=>stats.get(k)??empty());
  const attempts=current.reduce((n,s)=>n+s.attempts,0),correct=current.reduce((n,s)=>n+s.correct,0);
  const covered=current.filter(s=>s.attempts>0).length;
  const correctContexts=current.filter(s=>s.correct>0).length;
  return {primaryScore:scoreFor(primary),rows:rows.map(row=>({...row,score:scoreFor(row.text)})),
    summary:{contexts:current.length,covered,unpracticed:current.length-covered,correctContexts,attempts,correct,accuracy:attempts?correct/attempts:null},
    historical:[...stats.entries()].filter(([k])=>!libraryKeys.has(k)).map(([k,score])=>({text:labels.get(k)??k,score})).sort((a,b)=>(b.score.lastAnsweredAt||'').localeCompare(a.score.lastAnsweredAt||''))
  };
}
export async function readContextReport(db:PrismaClient,wordId:string,senseId:string){
  return db.$transaction(async tx=>{
    const sense=await tx.wordSense.findFirst({where:{id:senseId,wordId},select:{fingerprint:true,part:true,meaning:true,example:true,archivedAt:true,word:{select:{text:true}}}});
    if(!sense)throw new NotFoundException('义项不存在');
    const [rows,groups]=await Promise.all([
      tx.wordSenseExample.findMany({where:{senseId,senseFingerprint:sense.fingerprint},orderBy:[{createdAt:'asc'},{id:'asc'}]}),
      tx.wordSenseQuiz.groupBy({by:['example','kind','correct'],where:{senseId,wordText:sense.word.text,part:sense.part,meaning:sense.meaning,answeredAt:{not:null},correct:{not:null}},_count:{_all:true},_max:{answeredAt:true}})
    ]);
    return {...summarizeContextScores(sense.example,rows,groups),primary:sense.example,senseArchived:!!sense.archivedAt};
  },{isolationLevel:Prisma.TransactionIsolationLevel.RepeatableRead});
}
