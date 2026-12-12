import {BadRequestException,NotFoundException} from '@nestjs/common';
import {Prisma,type PrismaClient} from '@prisma/client';

export const interactiveAssetTypes=['role-scenario','world-character','world-event','life-place','life-activity','listening-lesson'] as const;
export type InteractiveAssetType=typeof interactiveAssetTypes[number];
const labels:Record<InteractiveAssetType,string>={
 'role-scenario':'角色对话情景','world-character':'世界角色','world-event':'世界事件',
 'life-place':'生活地点','life-activity':'生活活动','listening-lesson':'故事听力'
};
const levels=['A1','A2','B1','B2','C1','C2'] as const;
type Filters={type?:unknown;level?:unknown;chapterId?:unknown;q?:unknown;page?:unknown;pageSize?:unknown};
function text(value:unknown,max:number,label:string){if(value===undefined)return '';if(typeof value!=='string'||value.length>max)throw new BadRequestException(label+'无效');return value.trim()}
function positive(value:unknown,fallback:number,max:number,label:string){const raw=value===undefined?'':String(value);if(!raw)return fallback;if(!/^\d+$/.test(raw))throw new BadRequestException(label+'无效');const n=Number(raw);if(!Number.isSafeInteger(n)||n<1||n>max)throw new BadRequestException(label+'超出范围');return n}
export function parseInteractiveAssetFilters(input:Filters){
 const type=text(input.type,32,'内容类型');
 if(type&&!interactiveAssetTypes.includes(type as InteractiveAssetType))throw new BadRequestException('内容类型无效');
 const level=text(input.level,8,'等级');
 if(level&&!(levels as readonly string[]).includes(level))throw new BadRequestException('等级无效');
 return {type:type as InteractiveAssetType|'',level,chapterId:text(input.chapterId,160,'章节 ID'),q:text(input.q,200,'搜索词'),page:positive(input.page,1,1000000,'页码'),pageSize:positive(input.pageSize,25,100,'每页数量')};
}
type AssetRow={id:string;type:InteractiveAssetType;typeLabel:string;title:string;level:string|null;chapterId:string|null;chapterIndex:number|null;parentId:string|null;parentLabel:string|null;content:unknown;relationCount:number;historyCount:number;historyExtraCount:number;relationHealthy:boolean};
const assets=Prisma.sql`
 WITH assets AS (
  SELECT s.id,'role-scenario'::text AS type,s.content->>'title' AS title,c.level,s."chapterId" AS "chapterId",c."chapterIndex" AS "chapterIndex",c.id AS "parentId",('章节 '||c."chapterIndex") AS "parentLabel",s.content,
   1::int AS "relationCount",(SELECT count(*)::int FROM "StoryRoleSession" h WHERE h."scenarioId"=s.id) AS "historyCount",0::int AS "historyExtraCount",(c.id IS NOT NULL) AS "relationHealthy"
  FROM "StoryRoleScenario" s LEFT JOIN "StoryChapter" c ON c.id=s."chapterId"
  UNION ALL
  SELECT p.id,'world-character',p.name,p.level,NULL::text,NULL::int,NULL::text,NULL::text,p.profile,
   (SELECT count(*)::int FROM "StoryWorldEvent" e WHERE e."characterId"=p.id),
   (SELECT count(*)::int FROM "StoryWorldDecision" d JOIN "StoryWorldEvent" e ON e.id=d."eventId" WHERE e."characterId"=p.id),0::int,true
  FROM "StoryWorldCharacter" p
  UNION ALL
  SELECT e.id,'world-event',e.content->>'title',c.level,e."chapterId",c."chapterIndex",p.id,p.name,e.content,
   2::int,(SELECT count(*)::int FROM "StoryWorldDecision" h WHERE h."eventId"=e.id),0::int,(c.id IS NOT NULL AND p.id IS NOT NULL)
  FROM "StoryWorldEvent" e LEFT JOIN "StoryChapter" c ON c.id=e."chapterId" LEFT JOIN "StoryWorldCharacter" p ON p.id=e."characterId"
  UNION ALL
  SELECT p.id,'life-place',p.content->>'title',p.level,NULL::text,NULL::int,NULL::text,NULL::text,p.content,
   (SELECT count(*)::int FROM "StoryLifeActivity" a WHERE a."placeId"=p.id),
   (SELECT count(*)::int FROM "StoryLifeAction" h JOIN "StoryLifeActivity" a ON a.id=h."activityId" WHERE a."placeId"=p.id),0::int,true
  FROM "StoryLifePlace" p
  UNION ALL
  SELECT a.id,'life-activity',a.content->>'title',p.level,NULL::text,NULL::int,p.id,p.content->>'title',a.content,
   1::int,(SELECT count(*)::int FROM "StoryLifeAction" h WHERE h."activityId"=a.id),0::int,(p.id IS NOT NULL)
  FROM "StoryLifeActivity" a LEFT JOIN "StoryLifePlace" p ON p.id=a."placeId"
  UNION ALL
  SELECT l.id,'listening-lesson',l.content->>'title',c.level,r."chapterId",c."chapterIndex",r.id,r.title,l.content,
   1::int,(SELECT count(*)::int FROM "StoryListeningAttempt" h WHERE h."lessonId"=l.id),
   (SELECT count(*)::int FROM "IntensiveDictationAttempt" d WHERE d."lessonId"=l.id),(r.id IS NOT NULL AND c.id IS NOT NULL)
  FROM "StoryListeningLesson" l LEFT JOIN "StoryRevision" r ON r.id=l."revisionId" LEFT JOIN "StoryChapter" c ON c.id=r."chapterId"
 )
`;
function whereFor(f:ReturnType<typeof parseInteractiveAssetFilters>,id?:string){
 const parts:Prisma.Sql[]=[];
 if(f.type)parts.push(Prisma.sql`a.type=${f.type}`);
 if(f.level)parts.push(Prisma.sql`a.level=${f.level}`);
 if(f.chapterId)parts.push(Prisma.sql`a."chapterId"=${f.chapterId}`);
 if(f.q)parts.push(Prisma.sql`position(lower(${f.q}) in lower(concat_ws(' ',a.id,a.title,a."parentLabel",a."parentId",a.content::text)))>0`);
 if(id)parts.push(Prisma.sql`a.id=${id}`);
 return parts.length?Prisma.sql`WHERE ${Prisma.join(parts,' AND ')}`:Prisma.empty;
}
const select=Prisma.sql`SELECT a.id,a.type,a.title,a.level,a."chapterId",a."chapterIndex",a."parentId",a."parentLabel",a.content,a."relationCount",a."historyCount",a."historyExtraCount",a."relationHealthy" FROM assets a`;
function mapRow(row:AssetRow){return {...row,typeLabel:labels[row.type],title:row.title?.trim()||row.id,content:row.content??{},lifecycle:'legacy-live' as const,updatedAt:null}}
export async function interactiveAssetPage(db:PrismaClient,input:Filters){
 const f=parseInteractiveAssetFilters(input),where=whereFor(f);
 return db.$transaction(async tx=>{
  const [{total}]=await tx.$queryRaw<{total:bigint}[]>(Prisma.sql` ${assets} SELECT count(*) AS total FROM assets a ${where}`);
  const count=Number(total),pages=Math.max(1,Math.ceil(count/f.pageSize)),page=Math.min(f.page,pages);
  const rows=await tx.$queryRaw<AssetRow[]>(Prisma.sql` ${assets} ${select} ${where} ORDER BY a.type,a.level NULLS LAST,a.title,a.id LIMIT ${f.pageSize} OFFSET ${(page-1)*f.pageSize}`);
  const grouped=await tx.$queryRaw<{type:InteractiveAssetType;total:bigint}[]>(Prisma.sql` ${assets} SELECT a.type,count(*) AS total FROM assets a GROUP BY a.type ORDER BY a.type`);
  return {items:rows.map(mapRow),total:count,page,pages,pageSize:f.pageSize,summary:interactiveAssetTypes.map(type=>({type,label:labels[type],total:Number(grouped.find(r=>r.type===type)?.total??0)})),readOnly:true,notice:'当前六类内容仍由既有学习端直接读取，目录仅提供只读盘点；编辑、审核、发布及版本迁移将在后续阶段实施。学习记录与内容数据分离。'};
 },{isolationLevel:Prisma.TransactionIsolationLevel.RepeatableRead});
}
export async function interactiveAssetDetail(db:PrismaClient,typeRaw:unknown,idRaw:unknown){
 const type=text(typeRaw,32,'内容类型'),id=text(idRaw,160,'资产 ID');
 if(!interactiveAssetTypes.includes(type as InteractiveAssetType)||!id)throw new BadRequestException('内容资产定位参数无效');
 const f=parseInteractiveAssetFilters({type,page:1,pageSize:1}),where=whereFor(f,id);
 return db.$transaction(async tx=>{
  const rows=await tx.$queryRaw<AssetRow[]>(Prisma.sql` ${assets} ${select} ${where} LIMIT 1`);
  const row=rows[0];if(!row)throw new NotFoundException('内容资产不存在');
  let related:{id:string;label:string}[]=[];
  if(type==='role-scenario'&&row.chapterId)related=await tx.$queryRaw<{id:string;label:string}[]>(Prisma.sql`SELECT id,('章节 '||"chapterIndex"||' · '||level) AS label FROM "StoryChapter" WHERE id=${row.chapterId}`);
  else if(type==='world-event'&&row.parentId)related=await tx.$queryRaw<{id:string;label:string}[]>(Prisma.sql`SELECT id,name AS label FROM "StoryWorldCharacter" WHERE id=${row.parentId}`);
  else if(type==='life-activity'&&row.parentId)related=await tx.$queryRaw<{id:string;label:string}[]>(Prisma.sql`SELECT id,coalesce(content->>'title',id) AS label FROM "StoryLifePlace" WHERE id=${row.parentId}`);
  else if(type==='listening-lesson'&&row.parentId)related=await tx.$queryRaw<{id:string;label:string}[]>(Prisma.sql`SELECT id,(title||' · V'||version) AS label FROM "StoryRevision" WHERE id=${row.parentId}`);
  else if(type==='world-character')related=await tx.$queryRaw<{id:string;label:string}[]>(Prisma.sql`SELECT id,coalesce(content->>'title',id) AS label FROM "StoryWorldEvent" WHERE "characterId"=${id} ORDER BY id LIMIT 100`);
  else if(type==='life-place')related=await tx.$queryRaw<{id:string;label:string}[]>(Prisma.sql`SELECT id,coalesce(content->>'title',id) AS label FROM "StoryLifeActivity" WHERE "placeId"=${id} ORDER BY id LIMIT 100`);
  const [health]=await tx.$queryRaw<{relatedHistory:number;secondaryHistory:number;relationHealthy:boolean}[]>(Prisma.sql`
   SELECT ${row.historyCount}::int AS "relatedHistory",${row.historyExtraCount}::int AS "secondaryHistory",${row.relationHealthy}::boolean AS "relationHealthy"
  `);
  return {...mapRow(row),related,relationshipAudit:{healthy:health.relationHealthy,relatedRecords:related.length,learningHistoryRecords:health.relatedHistory+health.secondaryHistory,learningHistoryBreakdown:{sessionsOrDecisionsOrActionsOrAttempts:health.relatedHistory,intensiveDictations:health.secondaryHistory},policy:'只读显示。角色会话、世界决策、生活行动、听力答题和听写记录均属于学习历史，后续内容版本迁移须保留其原始关联及快照。'}};
 },{isolationLevel:Prisma.TransactionIsolationLevel.RepeatableRead});
}
