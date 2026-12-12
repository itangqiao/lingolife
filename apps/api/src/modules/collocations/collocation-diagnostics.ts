import { senseMemorySnapshot } from '../vocabulary/senses/sense-srs';
import type { Prisma } from '@prisma/client';

type Group={collocationId:string;collocationVersion:number;collocationFingerprint:string;senseFingerprint:string;mode:string;correct:boolean|null;_count:{_all:number};_max:{answeredAt:Date|null}};
type Row={id:string;version:number;fingerprint:string;senseFingerprint:string;archivedAt:Date|null;reviewCard:Prisma.JsonValue|null;reviewDueAt:Date|null};
type Score={attempts:number;correct:number;accuracy:number|null;lastAnsweredAt:Date|null};
const empty=():Score=>({attempts:0,correct:0,accuracy:null,lastAnsweredAt:null});
export function summarizeCollocationDiagnostics<T extends Row>(rows:readonly T[],groups:readonly Group[],senseArchived:boolean,now:Date){
  const byId=new Map<string,Group[]>();
  for(const g of groups){const bucket=byId.get(g.collocationId)??[];bucket.push(g);byId.set(g.collocationId,bucket)}
  const items=rows.map(row=>{
    const scores={cloze:empty(),recall:empty(),contrast:empty(),production:empty()};let historicalAttempts=0;
    for(const g of byId.get(row.id)??[]){
      if(g.correct===null||!g._max.answeredAt||(g.mode!=='cloze'&&g.mode!=='recall'&&g.mode!=='contrast'&&g.mode!=='production'))continue;
      if(g.collocationVersion!==row.version||g.collocationFingerprint!==row.fingerprint||g.senseFingerprint!==row.senseFingerprint){historicalAttempts+=g._count._all;continue}
      const score=scores[g.mode];score.attempts+=g._count._all;score.correct+=g.correct?g._count._all:0;
      score.accuracy=score.attempts?score.correct/score.attempts:null;
      if(!score.lastAnsweredAt||g._max.answeredAt>score.lastAnsweredAt)score.lastAnsweredAt=g._max.answeredAt;
    }
    const status=senseArchived||row.archivedAt?'paused':!row.reviewDueAt?'new':row.reviewDueAt<=now?'due':'scheduled';
    const memory=senseMemorySnapshot(row.reviewCard,now);
    const {reviewCard,...publicRow}=row;
    return {...publicRow,diagnostic:{...scores,historicalAttempts,status,memory}};
  });
  const active=items.filter(r=>r.diagnostic.status!=='paused');
  const summary={active:active.length,due:active.filter(r=>r.diagnostic.status==='due').length,newCount:active.filter(r=>r.diagnostic.status==='new').length,scheduled:active.filter(r=>r.diagnostic.status==='scheduled').length,clozePracticed:active.filter(r=>r.diagnostic.cloze.attempts>0).length,recallPracticed:active.filter(r=>r.diagnostic.recall.attempts>0).length,contrastPracticed:active.filter(r=>r.diagnostic.contrast.attempts>0).length,productionPracticed:active.filter(r=>r.diagnostic.production.attempts>0).length};
  return {items,summary,asOf:now};
}
