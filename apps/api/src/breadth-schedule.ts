import {PrismaClient} from '@prisma/client';
import {dayWindow} from './breadth-learning';
import {readBreadthPool} from './breadth-pool';
import {expansionQueue} from './breadth-expansion';
import type {SpecialtyKind} from './breadth-schedule-rules';
export async function readDailyBreadthSchedule(db:PrismaClient,now=new Date()){
 const {date}=dayWindow(now);
 const [pool,senses,collocations]=await Promise.all([
  readBreadthPool(db,{},now),
  expansionQueue(db,{kind:'sense',multiOnly:'false',scheduled:'true'},now),
  expansionQueue(db,{kind:'collocation',scheduled:'true'},now)
 ]);
 function specialty(kind:SpecialtyKind,queue:typeof senses){
  if(!queue.progress)throw Error('专项计划缺少预算');
  const {handledIds,...progress}=queue.progress;
  return {kind,...progress,available:queue.total,due:queue.due,target:queue.items.length,ids:queue.items.map(i=>i.id),...(kind==='sense'?{familiarFresh:queue.items.filter(i=>!i.dueAt&&i.familiarRanked===true).length}:{})};
 }
 return {date,asOf:now,word:{goal:pool.budget,processed:pool.processed,left:pool.left,available:pool.summary.ready,due:pool.summary.due,target:pool.recommendedIds.length},specialties:[specialty('sense',senses),specialty('collocation',collocations)]};
}
