import type {PrismaClient} from '@prisma/client';
import {seriesReadingIndex} from './studio-series-rules';
export async function readStudioSeriesForDocument(db:PrismaClient,documentId:string){
 const publication=await db.studioReadingPublication.findUnique({where:{documentId},select:{assetId:true}});
 if(!publication?.assetId.startsWith('batch-asset:'))return null;
 const taskId=publication.assetId.slice('batch-asset:'.length);
 const task=await db.studioBatchTask.findUnique({where:{id:taskId},select:{plan:{select:{id:true,title:true,mode:true,seriesPremise:true,tasks:{orderBy:{ordinal:'asc'},select:{id:true,title:true,ordinal:true,level:true,status:true}}}}}});
 const plan=task?.plan;
 if(!plan?.seriesPremise||plan.mode!=='reading')return null;
 const versions=await db.studioReadingPublication.findMany({where:{assetId:{in:plan.tasks.map(t=>'batch-asset:'+t.id)}},select:{assetId:true,documentId:true,createdAt:true,document:{select:{name:true}},_count:{select:{attempts:true}}}});
 const index=seriesReadingIndex(plan.tasks,versions.map(v=>({assetId:v.assetId,documentId:v.documentId,title:v.document.name,createdAt:v.createdAt.toISOString(),attempts:v._count.attempts})),documentId);
 return {id:plan.id,title:plan.title,level:plan.tasks[0]?.level??null,...index};
}
