import {BadRequestException} from '@nestjs/common';
import {Prisma,type PrismaClient} from '@prisma/client';
export type HealthCategory='reference'|'coverage'|'duplicate'|'history'|'usage';
export type HealthPriority='P1'|'P2'|'P3';
export type HealthTarget={type:'word'|'dictionary'|'bank'|'story'|'reading'|'assets';id:string;extra?:string};
type RawRow={id:string;title:string;detail:string;targetType:HealthTarget['type'];targetId:string;extra:string|null};
type Rule={id:string;label:string;category:HealthCategory;priority:HealthPriority;scope:string;action:string;query:Prisma.Sql};
const sceneRows=Prisma.sql`SELECT r."id" AS "revisionId",r."chapterId",r."title",r."version",s.value AS scene,s.ordinality AS position
 FROM "StoryRevision" r CROSS JOIN LATERAL jsonb_array_elements(CASE WHEN jsonb_typeof(r."payload"->'scenes')='array' THEN r."payload"->'scenes' ELSE '[]'::jsonb END) WITH ORDINALITY s(value,ordinality)`;
const currentExamples=Prisma.sql`SELECT e."id",e."senseId",e."text",w."id" AS "wordId",w."text" AS "word",lower(regexp_replace(btrim(e."text"),'[[:space:]]+',' ','g')) AS normalized
 FROM "WordSenseExample" e JOIN "WordSense" s ON s."id"=e."senseId" JOIN "Word" w ON w."id"=s."wordId"
 WHERE e."archivedAt" IS NULL AND s."archivedAt" IS NULL AND e."senseFingerprint"=s."fingerprint" AND e."text" ~ '[^[:space:]]'`;
export function healthRules(now=new Date()):Rule[]{
 const since=new Date(now.getTime()-90*86400000);
 return [
 {id:'empty-bank',label:'空词库',category:'coverage',priority:'P3',scope:'所有词库；精确检查成员关系。',action:'核对导入计划、用途和阅读雷达关联，再决定维护。',query:Prisma.sql`
  SELECT b."id",b."name" AS title,'没有词库成员' || CASE WHEN EXISTS(SELECT 1 FROM "ReadingRadarPlan" p WHERE p."bankId"=b."id") THEN '；存在阅读雷达历史' ELSE '' END AS detail,'bank' AS "targetType",b."id" AS "targetId",NULL::text AS extra
  FROM "Bank" b WHERE NOT EXISTS(SELECT 1 FROM "BankWord" bw WHERE bw."bankId"=b."id")`},
 {id:'unassigned-word',label:'未归入词库的个人词条',category:'coverage',priority:'P3',scope:'全部个人词条；未加入任何 BankWord 关系。个人词汇本身仍可正常学习。',action:'检查用途，按需补充词库归属；保留所有学习历史。',query:Prisma.sql`
  SELECT w."id",w."text" AS title,'暂无词库归属 · '||w."mastery"::text||CASE WHEN EXISTS(SELECT 1 FROM "PracticeAttempt" a WHERE a."wordId"=w."id") OR EXISTS(SELECT 1 FROM "WordSense" s WHERE s."wordId"=w."id") OR EXISTS(SELECT 1 FROM "CoreReadingCapture" c WHERE c."wordId"=w."id") OR EXISTS(SELECT 1 FROM "KnownVocabularyImportEntry" k WHERE k."wordId"=w."id") THEN ' · 有学习或义项关联' ELSE '' END AS detail,'word' AS "targetType",w."id" AS "targetId",w."text" AS extra
  FROM "Word" w WHERE NOT EXISTS(SELECT 1 FROM "BankWord" b WHERE b."wordId"=w."id")`},
 {id:'unlinked-word',label:'未关联共享词条',category:'coverage',priority:'P3',scope:'全部个人词条；存在完全相同规范词头的共享词条，但尚未建立 lexemeKey 外键。',action:'核对词头和独立义项，人工建立正确关联；避免按拼写自动合并。',query:Prisma.sql`
  SELECT w."id",w."text" AS title,'同名共享词头：'||l."normalized" AS detail,'word' AS "targetType",w."id" AS "targetId",w."text" AS extra FROM "Word" w JOIN "Lexeme" l ON l."normalized"=w."normalized" WHERE w."lexemeKey" IS NULL`},
 {id:'unreferenced-lexeme',label:'共享词条缺少已知关联',category:'coverage',priority:'P3',scope:'全部共享词条；检查个人词、共享义项、分级词表、发音、词频及语料搭配外键。',action:'核对导入来源和计划用途；零已知外键仅为治理线索。',query:Prisma.sql`
  SELECT l."normalized" AS id,l."text" AS title,'六类已知关系均为空' AS detail,'dictionary' AS "targetType",l."normalized" AS "targetId",NULL::text AS extra FROM "Lexeme" l
  WHERE NOT EXISTS(SELECT 1 FROM "Word" w WHERE w."lexemeKey"=l."normalized") AND NOT EXISTS(SELECT 1 FROM "LexemeSense" s WHERE s."lexemeKey"=l."normalized") AND NOT EXISTS(SELECT 1 FROM "LexemeProfile" p WHERE p."lexemeKey"=l."normalized") AND NOT EXISTS(SELECT 1 FROM "LexemePronunciation" p WHERE p."lexemeKey"=l."normalized") AND NOT EXISTS(SELECT 1 FROM "LexemeFrequency" f WHERE f."lexemeKey"=l."normalized") AND NOT EXISTS(SELECT 1 FROM "LexemeCorpusCollocation" c WHERE c."lexemeKey"=l."normalized")`},
 {id:'missing-example-source',label:'例句出处失联',category:'reference',priority:'P2',scope:'全部活跃当前指纹例句；已知 story 来源 ID 指向 StoryRevision，reading 指向 CoreReadingCapture。其他来源不作推断。',action:'核对原出处或补充有效来源；保留历史文本快照。',query:Prisma.sql`
  SELECT e."id",left(e."text",200) AS title,e."sourceKind"||' · '||COALESCE(e."sourceId",'缺少来源 ID') AS detail,'word' AS "targetType",w."id" AS "targetId",w."text" AS extra
  FROM "WordSenseExample" e JOIN "WordSense" s ON s."id"=e."senseId" JOIN "Word" w ON w."id"=s."wordId"
  WHERE e."archivedAt" IS NULL AND s."archivedAt" IS NULL AND e."senseFingerprint"=s."fingerprint"
  AND ((e."sourceKind"='story' AND NOT EXISTS(SELECT 1 FROM "StoryRevision" r WHERE r."id"=e."sourceId")) OR (e."sourceKind"='reading' AND NOT EXISTS(SELECT 1 FROM "CoreReadingCapture" c WHERE c."id"=e."sourceId")))`},
 {id:'collocation-source-mismatch',label:'搭配来源语境待核对',category:'reference',priority:'P2',scope:'全部活跃当前指纹搭配；有来源例句但义项不一致、来源指纹过期或来源已归档。',action:'核对当前搭配的来源句，按需修订或归档；保持引用历史。',query:Prisma.sql`
  SELECT c."id",c."phrase" AS title,concat_ws(' · ',CASE WHEN e."senseId"<>c."senseId" THEN '来源例句属于其他义项' END,CASE WHEN e."senseFingerprint"<>s."fingerprint" THEN '来源指纹不同' END,CASE WHEN e."archivedAt" IS NOT NULL THEN '来源已归档' END,'来源 ID '||e."id") AS detail,'word' AS "targetType",w."id" AS "targetId",w."text" AS extra
  FROM "WordSenseCollocation" c JOIN "WordSense" s ON s."id"=c."senseId" JOIN "Word" w ON w."id"=s."wordId" JOIN "WordSenseExample" e ON e."id"=c."sourceExampleId"
  WHERE c."archivedAt" IS NULL AND s."archivedAt" IS NULL AND c."senseFingerprint"=s."fingerprint" AND (e."senseId"<>c."senseId" OR e."senseFingerprint"<>s."fingerprint" OR e."archivedAt" IS NOT NULL)`},
 {id:'missing-scene-art',label:'故事插画注册缺口',category:'reference',priority:'P1',scope:'全部故事版本及场景（包括历史、草稿），检查 art 注册键；不检测文件系统或外部 URL。',action:'在具体故事版本核对素材注册与引用；发布历史保持原样。',query:Prisma.sql`
  WITH scenes AS (${sceneRows}) SELECT s."revisionId"||':'||s.position::text AS id,s."title" AS title,'V'||s."version"||' · 第 '||s.position||' 幕 · '||COALESCE(s.scene->>'art','缺少 art') AS detail,'story' AS "targetType",s."chapterId" AS "targetId",s."revisionId" AS extra
  FROM scenes s WHERE NOT EXISTS(SELECT 1 FROM "StoryAsset" a WHERE a."key"=s.scene->>'art')`},
 {id:'unreferenced-asset',label:'素材缺少已知故事引用',category:'coverage',priority:'P3',scope:'全部 StoryAsset；检查所有季封面以及所有故事版本的 art、media.src、media.poster（键或 locator）。其他模块及文件系统不在当前检查范围。',action:'人工检查其他使用入口、预留用途及历史资源；暂不自动删除。',query:Prisma.sql`
  WITH scenes AS (${sceneRows}), refs AS (SELECT scene->>'art' AS locator FROM scenes UNION SELECT scene->'media'->>'src' FROM scenes UNION SELECT scene->'media'->>'poster' FROM scenes)
  SELECT a."key" AS id,a."key" AS title,a."kind"||' · '||a."locator" AS detail,'assets' AS "targetType",a."key" AS "targetId",NULL::text AS extra FROM "StoryAsset" a WHERE NOT EXISTS(SELECT 1 FROM "StorySeason" s WHERE s."coverAssetKey"=a."key") AND NOT EXISTS(SELECT 1 FROM refs r WHERE r.locator=a."key" OR r.locator=a."locator")`},
 {id:'duplicate-example',label:'跨义项相同例句',category:'duplicate',priority:'P3',scope:'全部活跃、当前指纹例句；忽略大小写及连续空白，按完整规范文本精确分组，要求至少两个不同义项。按受影响例句计数。',action:'核对同一句是否合理覆盖多个义项，保留真实语境及来源。',query:Prisma.sql`
  WITH examples AS (${currentExamples}), duplicates AS (SELECT normalized,COUNT(DISTINCT "senseId")::int AS senses FROM examples GROUP BY normalized HAVING COUNT(DISTINCT "senseId")>1)
  SELECT e."id",left(e."text",200) AS title,e."word"||' · 同文本涉及 '||d.senses||' 个义项' AS detail,'word' AS "targetType",e."wordId" AS "targetId",e."word" AS extra FROM examples e JOIN duplicates d USING(normalized)`},
 {id:'duplicate-reading',label:'阅读正文完全相同',category:'duplicate',priority:'P3',scope:'全部非空阅读文档；完整正文精确相同才标记，按受影响文档计数。保留标题差异与阅读雷达关联。',action:'进入阅读目录核对两个文档的用途，避免按标题或相似度自动合并。',query:Prisma.sql`
  WITH duplicates AS (SELECT "text",COUNT(*)::int AS copies FROM "ReadingDocument" WHERE "text" ~ '[^[:space:]]' GROUP BY "text" HAVING COUNT(*)>1)
  SELECT r."id",r."name" AS title,'相同正文 '||d.copies||' 份 · '||char_length(r."text")||' 字符' AS detail,'reading' AS "targetType",r."id" AS "targetId",NULL::text AS extra FROM "ReadingDocument" r JOIN duplicates d ON d."text"=r."text"`},
 {id:'old-context-example',label:'旧义项例句语境',category:'history',priority:'P3',scope:'全部未归档辅助例句；所属义项已归档或例句指纹与现义项不同。',action:'保留历史语境；需要新义项例句时另行创建或人工审核。',query:Prisma.sql`
  SELECT e."id",left(e."text",200) AS title,CASE WHEN s."archivedAt" IS NOT NULL THEN '所属义项已归档' ELSE '指纹对应旧义项' END||CASE WHEN EXISTS(SELECT 1 FROM "WordSenseQuiz" q WHERE q."exampleId"=e."id") OR EXISTS(SELECT 1 FROM "WordSenseCollocation" c WHERE c."sourceExampleId"=e."id") THEN ' · 存在历史训练或搭配引用' ELSE '' END AS detail,'word' AS "targetType",w."id" AS "targetId",w."text" AS extra FROM "WordSenseExample" e JOIN "WordSense" s ON s."id"=e."senseId" JOIN "Word" w ON w."id"=s."wordId" WHERE e."archivedAt" IS NULL AND (s."archivedAt" IS NOT NULL OR e."senseFingerprint"<>s."fingerprint")`},
 {id:'old-context-collocation',label:'旧义项搭配语境',category:'history',priority:'P3',scope:'全部未归档搭配；所属义项已归档或义项指纹已变化。',action:'保留旧搭配和历史判分，核对是否需要当前义项的新语境。',query:Prisma.sql`
  SELECT c."id",c."phrase" AS title,CASE WHEN s."archivedAt" IS NOT NULL THEN '所属义项已归档' ELSE '指纹对应旧义项' END||CASE WHEN EXISTS(SELECT 1 FROM "WordSenseCollocationQuiz" q WHERE q."collocationId"=c."id") OR EXISTS(SELECT 1 FROM "WordSenseCollocationReview" r WHERE r."collocationId"=c."id") THEN ' · 存在学习历史' ELSE '' END AS detail,'word' AS "targetType",w."id" AS "targetId",w."text" AS extra FROM "WordSenseCollocation" c JOIN "WordSense" s ON s."id"=c."senseId" JOIN "Word" w ON w."id"=s."wordId" WHERE c."archivedAt" IS NULL AND (s."archivedAt" IS NOT NULL OR c."senseFingerprint"<>s."fingerprint")`},
 {id:'old-unpublished',label:'已被新版本替代的草稿',category:'history',priority:'P3',scope:'全部从未发布且存在更高版本、尚未归档的故事草稿。',action:'查看确切版本与版本比较，保留历史和任务产出关联。',query:Prisma.sql`
  SELECT r."id",r."title" AS title,'V'||r."version"||' · 历史未发布版本'||CASE WHEN EXISTS(SELECT 1 FROM "StudioProductionStoryOutput" o WHERE o."revisionId"=r."id") THEN ' · 已关联生产任务' ELSE '' END AS detail,'story' AS "targetType",r."chapterId" AS "targetId",r."id" AS extra FROM "StoryRevision" r WHERE r."publishedAt" IS NULL AND EXISTS(SELECT 1 FROM "StoryRevision" newer WHERE newer."chapterId"=r."chapterId" AND newer."version">r."version") AND NOT EXISTS(SELECT 1 FROM "StudioStoryReview" f WHERE f."revisionId"=r."id" AND f."state"='archived')`},
 {id:'archived-history',label:'已归档历史草稿',category:'history',priority:'P3',scope:'全部从未发布、存在更新版本且管理状态为已归档的草稿；归档保留内容及学习历史。',action:'按需恢复为历史草稿，保留所有先前审核事件。',query:Prisma.sql`
  SELECT r."id",r."title" AS title,'V'||r."version"||' · '||f."note" AS detail,'story' AS "targetType",r."chapterId" AS "targetId",r."id" AS extra FROM "StoryRevision" r JOIN "StudioStoryReview" f ON f."revisionId"=r."id" WHERE r."publishedAt" IS NULL AND f."state"='archived' AND EXISTS(SELECT 1 FROM "StoryRevision" newer WHERE newer."chapterId"=r."chapterId" AND newer."version">r."version")`},
 {id:'quiet-word',label:'近 90 天未观察到词条活动',category:'usage',priority:'P3',scope:'创建满90天的个人词条；检查近90天词条练习、接触记录、阅读/字幕采集、义项复习/答题及搭配复习/答题。未记录的阅读等行为无法判断。',action:'核对学习目标、词库归属和复现机会；低使用信号不作为删除或降级依据。',query:Prisma.sql`
  SELECT w."id",w."text" AS title,'创建超过90天 · '||w."mastery"::text||' · 已检查活动表无近期记录' AS detail,'word' AS "targetType",w."id" AS "targetId",w."text" AS extra FROM "Word" w
  WHERE w."createdAt"<=${since}
  AND NOT EXISTS(SELECT 1 FROM "PracticeAttempt" a WHERE a."wordId"=w."id" AND a."createdAt">=${since})
  AND NOT EXISTS(SELECT 1 FROM "VocabularyEncounter" a WHERE a."wordId"=w."id" AND a."createdAt">=${since})
  AND NOT EXISTS(SELECT 1 FROM "CoreReadingCapture" a WHERE a."wordId"=w."id" AND a."createdAt">=${since})
  AND NOT EXISTS(SELECT 1 FROM "MediaVocabularyCapture" a WHERE a."wordId"=w."id" AND a."createdAt">=${since})
  AND NOT EXISTS(SELECT 1 FROM "WordSense" s JOIN "WordSenseReview" a ON a."senseId"=s."id" WHERE s."wordId"=w."id" AND a."reviewedAt">=${since})
  AND NOT EXISTS(SELECT 1 FROM "WordSense" s JOIN "WordSenseQuiz" a ON a."senseId"=s."id" WHERE s."wordId"=w."id" AND a."answeredAt">=${since})
  AND NOT EXISTS(SELECT 1 FROM "WordSense" s JOIN "WordSenseCollocation" c ON c."senseId"=s."id" JOIN "WordSenseCollocationReview" a ON a."collocationId"=c."id" WHERE s."wordId"=w."id" AND a."reviewedAt">=${since})
  AND NOT EXISTS(SELECT 1 FROM "WordSense" s JOIN "WordSenseCollocation" c ON c."senseId"=s."id" JOIN "WordSenseCollocationQuiz" a ON a."collocationId"=c."id" WHERE s."wordId"=w."id" AND a."answeredAt">=${since})`}
 ];
}
function metadata(r:Rule){return {id:r.id,label:r.label,category:r.category,priority:r.priority,scope:r.scope,action:r.action}}
export function parseHealthPage(raw:unknown){
 if(raw===undefined)return 1;
 if(typeof raw!=='string'||!/^\d+$/.test(raw)||!Number.isSafeInteger(Number(raw))||Number(raw)<1||Number(raw)>100000)throw new BadRequestException('页码无效');
 return Number(raw);
}
export function selectHealthRule(id:unknown,rules=healthRules()){
 const rule=rules.find(r=>r.id===id);if(!rule)throw new BadRequestException('未知健康检查规则');return rule;
}
export async function studioHealth(db:PrismaClient){
 const rules=healthRules(),jobs=await Promise.allSettled(rules.map(r=>db.$queryRaw<{total:number}[]>(Prisma.sql`SELECT COUNT(*)::int AS total FROM (${r.query}) findings`)));
 return {generatedAt:new Date().toISOString(),rules:rules.map((r,i)=>{const result=jobs[i];return {...metadata(r),status:result.status==='fulfilled'?'ok':'unavailable',total:result.status==='fulfilled'?result.value[0]?.total??0:null}}),notice:'每条规则查询全部适用的数据库记录，按规则计数，资源可能重叠。详情按页返回，不进行全量明细下载。查询失败的数量未知；零计数仅代表该规则未命中。所有检查为只读线索，不自动合并、删除、归档或修改学习状态。'};
}
export async function healthDetail(db:PrismaClient,id:unknown,pageRaw:unknown){
 const rule=selectHealthRule(id),page=parseHealthPage(pageRaw),size=50;
 return db.$transaction(async tx=>{
  const count=await tx.$queryRaw<{total:number}[]>(Prisma.sql`SELECT COUNT(*)::int AS total FROM (${rule.query}) findings`);
  const rows=await tx.$queryRaw<RawRow[]>(Prisma.sql`SELECT * FROM (${rule.query}) findings ORDER BY id OFFSET ${(page-1)*size} LIMIT ${size}`);
  return {rule:metadata(rule),total:count[0]?.total??0,page,size,rows:rows.map(r=>({id:r.id,title:r.title,detail:r.detail,target:{type:r.targetType,id:r.targetId,...(r.extra?{extra:r.extra}:{})}}))};
 },{isolationLevel:Prisma.TransactionIsolationLevel.RepeatableRead,timeout:30000});
}
