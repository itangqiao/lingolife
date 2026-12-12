import {BadRequestException} from '@nestjs/common';
import {Prisma,type PrismaClient} from '@prisma/client';
type Query={page?:unknown;q?:unknown;kind?:unknown;state?:unknown;level?:unknown;status?:unknown;priority?:unknown;tag?:unknown;queue?:unknown};
function text(raw:unknown,max:number){if(raw===undefined)return '';if(typeof raw!=='string'||raw.length>max)throw new BadRequestException('资产筛选参数无效');return raw.trim()}
function choice(raw:unknown,values:string[]){const value=text(raw,32);if(value&&!values.includes(value))throw new BadRequestException('资产筛选参数无效');return value}
const source=Prisma.sql`
 WITH story AS (
 SELECT r.*,row_number() OVER(PARTITION BY "chapterId" ORDER BY version DESC) AS rank FROM "StoryRevision" r
 ), exercise AS (
 SELECT r.*,row_number() OVER(PARTITION BY "assetId" ORDER BY version DESC) AS rank FROM "StudioExerciseRevision" r
 ), assets AS (
 SELECT 'chapter:'||r."chapterId"||':'||r.version AS key,'story'::text AS kind,
 CASE WHEN r."publishedAt" IS NOT NULL THEN 'published' WHEN rank=1 THEN 'draft' ELSE 'history' END AS state,
 r.title,c.level,coalesce(r."publishedAt",r."createdAt") AS "updatedAt",'database'::text AS source,'chapter'::text AS action,
 r."chapterId" AS id,r.version,'章节 '||r."chapterId"||' · V'||r.version AS detail,'story:'||r.id AS "reviewKey"
 FROM story r JOIN "StoryChapter" c ON c.id=r."chapterId"
 UNION ALL
 SELECT 'exercise:'||id,'exercise',CASE WHEN "publishedAt" IS NOT NULL THEN 'published' WHEN rank=1 THEN 'draft' ELSE 'history' END,
 title,level,coalesce("publishedAt","createdAt"),'database','exercise',id,version,'数据库版本 V'||version,'exercise:'||id FROM exercise
 UNION ALL
 SELECT 'reading:'||p."documentId",'reading','published',d.name,p.level,p."createdAt",'database','reading',p."documentId",NULL::int,'已发布阅读文档','reading:'||p."documentId"
 FROM "StudioReadingPublication" p JOIN "ReadingDocument" d ON d.id=p."documentId"
 UNION ALL
 SELECT 'batch:'||id,'cards',CASE WHEN "undoneAt" IS NULL THEN 'saved' ELSE 'undone' END,"bankName",NULL::text,
 coalesce("undoneAt","createdAt"),'database','bank',"bankId",NULL::int,'提交 '||submitted||' 条 · 新增 '||created||' 条','batch:'||id FROM "SenseCurationBatch"
 )
`;
export async function catalogPage(db:PrismaClient,input:Query){
 const q=text(input.q,200),tag=text(input.tag,24).normalize('NFKC'),kind=choice(input.kind,['all','cards','reading','exercise','story']),state=choice(input.state,['all','candidate','draft','published','saved','undone','history']),level=choice(input.level,['A1','A2','B1','B2','C1','C2']),status=choice(input.status,['all','pending','in_review','changes_requested','approved']),priority=choice(input.priority,['all','low','normal','high']),queue=choice(input.queue,['0','1']);
 const raw=text(input.page,12)||'1',page=Number(raw),size=25;
 if(!/^\d+$/.test(raw)||!Number.isSafeInteger(page)||page<1||page>1000000)throw new BadRequestException('页码无效');
 const filters:Prisma.Sql[]=[];
 if(q)filters.push(Prisma.sql`position(lower(${q}) in lower(concat_ws(' ',a.title,a.detail,a.id,a.key,a."reviewKey",a.level)))>0`);
 if(kind&&kind!=='all')filters.push(Prisma.sql`a.kind=${kind}`);
 if(state&&state!=='all')filters.push(Prisma.sql`a.state=${state}`);
 if(level)filters.push(Prisma.sql`a.level=${level}`);
 if(queue==='1')filters.push(Prisma.sql`a.state='draft'`);
 if(status&&status!=='all')filters.push(Prisma.sql`coalesce(r.status,'pending')=${status}`);
 if(priority&&priority!=='all')filters.push(Prisma.sql`coalesce(r.priority,'normal')=${priority}`);
 if(tag)filters.push(Prisma.sql`EXISTS(SELECT 1 FROM unnest(r.tags) t WHERE position(lower(${tag}) in lower(t))>0)`);
 const where=filters.length?Prisma.sql`WHERE ${Prisma.join(filters,' AND ')}`:Prisma.empty;
 const from=Prisma.sql`FROM assets a LEFT JOIN "StudioContentReview" r ON r."targetKey"=a."reviewKey" ${where}`;
 return db.$transaction(async tx=>{
  const [{total}]=await tx.$queryRaw<{total:bigint}[]>(Prisma.sql`${source} SELECT count(*) AS total ${from}`);
  const count=Number(total),pages=Math.max(1,Math.ceil(count/size)),current=Math.min(page,pages);
  const items=await tx.$queryRaw<Record<string,unknown>[]>(Prisma.sql`${source} SELECT a.* ${from}
   ORDER BY CASE coalesce(r.priority,'normal') WHEN 'high' THEN 0 WHEN 'low' THEN 2 ELSE 1 END,a."updatedAt" DESC,a.key ASC LIMIT ${size} OFFSET ${(current-1)*size}`);
  return {items,total:count,page:current,pages};
 },{isolationLevel:Prisma.TransactionIsolationLevel.RepeatableRead});
}
