import type { PrismaClient } from '@prisma/client';

export type SenseSignal={senseId:string;chapterId:string;revisionId:string;lookedUp:boolean;understood:boolean;recall:string|null};
export type SenseProgress={status:'unassessed'|'looked-up'|'understood'|'recalled'|'needs-review'|'mixed';contexts:number;lookups:number;understood:number;known:number;missed:number};
export function summarizeSense(signals:SenseSignal[]):SenseProgress{
 // Distinct revision-target feedback is already deduplicated. Multiple revisions of the
 // same chapter remain evidence, but never inflate the count of distinct chapter contexts.
 const contexts=new Set(signals.map(s=>s.chapterId)).size;
 const lookups=signals.filter(s=>s.lookedUp).length,understood=signals.filter(s=>s.understood).length;
 const known=signals.filter(s=>s.recall==='known').length,missed=signals.filter(s=>s.recall==='missed').length;
 const status=missed?(known?'mixed':'needs-review'):known?'recalled':understood?'understood':lookups?'looked-up':'unassessed';
 return {status,contexts,lookups,understood,known,missed};
}
export const sensePriority=(p:SenseProgress)=>p.status==='needs-review'?15:p.status==='mixed'?12:p.status==='looked-up'?5:p.status==='understood'?2:p.status==='recalled'?-4:0;
export async function readSenseProgress(db:PrismaClient,senseIds:string[],scope?:{level:string;beforeIndex?:number}){
 const ids=[...new Set(senseIds)];
 if(!ids.length)return new Map<string,SenseProgress>();
 const signals=new Map<string,SenseSignal[]>();
 // The authoritative identity is the immutable revision target's senseId. Never join by spelling alone.
 for(let i=0;i<ids.length;i+=500){
  const rows=await db.storyRevisionTarget.findMany({where:{senseId:{in:ids.slice(i,i+500)},revision:{publishedAt:{not:null},feedback:{some:{}},...(scope?{chapter:{level:scope.level,...(scope.beforeIndex===undefined?{}:{chapterIndex:{lt:scope.beforeIndex}})}}:{})}},select:{senseId:true,surface:true,revision:{select:{id:true,chapterId:true,feedback:{select:{target:true,lookedUp:true,understood:true,recall:true}}}}}});
  for(const row of rows){
   const f=row.revision.feedback.find(f=>f.target===row.surface);
   if(!f)continue;
   const list=signals.get(row.senseId)||[];
   list.push({senseId:row.senseId,chapterId:row.revision.chapterId,revisionId:row.revision.id,lookedUp:f.lookedUp,understood:f.understood,recall:f.recall});
   signals.set(row.senseId,list);
  }
 }
 return new Map(ids.map(id=>[id,summarizeSense(signals.get(id)||[])]));
}
export async function senseReviewQueue(db:PrismaClient,level:string){
 const rows=await db.storyRevisionTarget.findMany({where:{revision:{publishedAt:{not:null},chapter:{level},feedback:{some:{recall:'missed'}}}},select:{senseId:true,surface:true,sense:{select:{meaning:true,cefr:true}},revision:{select:{feedback:{select:{target:true,recall:true}}}}}});
 const candidates=new Map<string,{senseId:string;text:string;meaning:string;cefr:string|null}>();
 for(const row of rows)if(row.revision.feedback.some(f=>f.target===row.surface&&f.recall==='missed'))candidates.set(row.senseId,{senseId:row.senseId,text:row.surface,meaning:row.sense.meaning,cefr:row.sense.cefr});
 const progress=await readSenseProgress(db,[...candidates.keys()],{level});
 const items=[...candidates.values()].map(c=>({...c,progress:progress.get(c.senseId)!})).sort((a,b)=>sensePriority(b.progress)-sensePriority(a.progress)||b.progress.missed-a.progress.missed||a.text.localeCompare(b.text));
 return {total:items.length,items:items.slice(0,30),notice:'仅包含该等级有真实遗漏记录的具体义项。不同语境的成功与遗漏同时保留；重复练习同一版本会更新该版本的最新自评。'};
}
