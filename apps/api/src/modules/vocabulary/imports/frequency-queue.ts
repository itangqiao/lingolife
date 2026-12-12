import { BadRequestException, NotFoundException } from '@nestjs/common';
import { Prisma, PrismaClient } from '@prisma/client';
import { duePriority } from '../../breadth/breadth-learning';

function boundedInt(raw:unknown,fallback:number,max:number){
 if(raw===undefined)return fallback;
 if(typeof raw!=='string'||!/^\d+$/.test(raw))throw new BadRequestException('无效频率梯度或页码');
 const n=Number(raw);if(!Number.isSafeInteger(n)||n<1||n>max)throw new BadRequestException('频率梯度或页码超出范围');
 return n;
}
export function parseFrequencyQuery(raw:{snapshotId?:unknown;band?:unknown;page?:unknown;mode?:unknown}){
 if(typeof raw.snapshotId!=='string'||!(/^[a-z0-9-]{1,128}$/.test(raw.snapshotId)))throw new BadRequestException('请选择词频快照');
 const mode=raw.mode??'ready';
 if(mode!=='all'&&mode!=='new'&&mode!=='ready')throw new BadRequestException('无效筛选方式');
 return {snapshotId:raw.snapshotId,band:boundedInt(raw.band,1,10),page:boundedInt(raw.page,1,10),mode};
}
export function listFrequencySnapshots(db:PrismaClient){
 return db.vocabularyFrequencySnapshot.findMany({orderBy:[{importedAt:'desc'},{id:'asc'}],include:{_count:{select:{entries:true}}}});
}
export async function readFrequencyQueue(db:PrismaClient,raw:Parameters<typeof parseFrequencyQuery>[0]){
 const q=parseFrequencyQuery(raw),pageSize=100,now=new Date();
 return db.$transaction(async tx=>{
  const snapshot=await tx.vocabularyFrequencySnapshot.findUnique({where:{id:q.snapshotId}});
  if(!snapshot)throw new NotFoundException('词频快照不存在');
  const entries=await tx.lexemeFrequency.findMany({where:{snapshotId:q.snapshotId,rank:{gte:(q.band-1)*1000+1,lte:q.band*1000}},orderBy:{rank:'asc'}});
  const words=await tx.word.findMany({where:{normalized:{in:entries.map(x=>x.lexemeKey)}},select:{id:true,text:true,normalized:true,meaning:true,part:true,phonetic:true,example:true,mastery:true,breadthState:{select:{dueAt:true}}}});
  const index=new Map(words.map(w=>[w.normalized,w]));
  const rows=entries.map(entry=>{
   const word=index.get(entry.lexemeKey)??null;
   const pending=!word||word.mastery==='NEW';
   const hasMeaning=!!word&&pending&&!!word.meaning.trim();
   const priority=duePriority(word?.breadthState?.dueAt,now);
   const cooling=hasMeaning&&priority===2;
   const ready=hasMeaning&&!cooling;
   return {...entry,word,pending,ready,cooling,priority,hasMeaning};
  });
  const filtered=rows.filter(r=>q.mode==='all'||(q.mode==='new'?r.pending:r.ready));
  if(q.mode==='ready')filtered.sort((a,b)=>a.priority-b.priority||a.rank-b.rank);
  return {snapshot,...q,pageSize,total:filtered.length,bandTotal:rows.length,pending:rows.filter(r=>r.pending).length,ready:rows.filter(r=>r.ready).length,cooling:rows.filter(r=>r.cooling).length,missingMeaning:rows.filter(r=>r.pending&&!r.hasMeaning).length,due:rows.filter(r=>r.ready&&r.priority===0).length,rows:filtered.slice((q.page-1)*pageSize,q.page*pageSize)};
 },{isolationLevel:Prisma.TransactionIsolationLevel.RepeatableRead});
}
