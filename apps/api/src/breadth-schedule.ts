import {PrismaClient} from '@prisma/client';
import {dayWindow} from './breadth-learning';
import {readBreadthPool} from './breadth-pool';
import {expansionQueue} from './breadth-expansion';
import {specialtyProgress,specialtyTarget,type SpecialtyKind} from './breadth-schedule-rules';
export async function readDailyBreadthSchedule(db:PrismaClient,now=new Date()){
 const {date,start}=dayWindow(now);
 const [pool,senses,collocations,events]=await Promise.all([
  readBreadthPool(db,{},now),
  expansionQueue(db,{kind:'sense',multiOnly:'false',scheduled:'true'},now),
  expansionQueue(db,{kind:'collocation',scheduled:'true'},now),
  db.expansionBreadthDecision.findMany({where:{createdAt:{gte:start,lte:now}},select:{kind:true,entityId:true,action:true}})
 ]);
 function specialty(kind:SpecialtyKind,queue:typeof senses){
  const progress=specialtyProgress(kind,events),target=specialtyTarget(progress.left,queue.total);
  return {kind,...progress,available:queue.total,due:queue.due,target,ids:queue.items.slice(0,target).map(i=>i.id)};
 }
 return {date,asOf:now,word:{goal:pool.budget,processed:pool.processed,left:pool.left,available:pool.summary.ready,due:pool.summary.due,target:pool.recommendedIds.length},specialties:[specialty('sense',senses),specialty('collocation',collocations)]};
}
