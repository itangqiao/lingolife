import {Prisma,type PrismaClient} from '@prisma/client';
import {trainingRows} from './studio-training';
import {topicUnits} from '../immersion/topic-vocabulary-content';
import {readingPassages} from '../reading/materials/reading-lab-content';
export const cefrLevels=['A1','A2','B1','B2','C1','C2'] as const;
export type CefrLevel=typeof cefrLevels[number];
export const coverageColumns=[...cefrLevels,'unknown'] as const;
export type CoverageColumn=typeof coverageColumns[number];
export type Counts=Record<CoverageColumn,number>;
type CountRow={level:string|null;total:number};
export type MatrixRow={id:string;label:string;unit:string;source:string;evidence:string;status:'ok'|'unavailable';counts:Counts|null};
export const emptyCounts=():Counts=>({A1:0,A2:0,B1:0,B2:0,C1:0,C2:0,unknown:0});
export function coverageColumn(level:unknown):CoverageColumn{return typeof level==='string'&&cefrLevels.includes(level.trim().toUpperCase() as CefrLevel)?level.trim().toUpperCase() as CefrLevel:'unknown'}
export function countLevels(rows:readonly CountRow[]):Counts{
 const result=emptyCounts();for(const row of rows)result[coverageColumn(row.level)]+=row.total;return result;
}
export function uniqueLevelCounts(rows:readonly {id:string;level:string|null}[]):Counts{
 const map=new Map<string,CoverageColumn>();
 for(const r of rows){const c=coverageColumn(r.level),previous=map.get(r.id);map.set(r.id,previous!==undefined&&previous!==c?'unknown':c)}
 return countLevels([...map.values()].map(level=>({level,total:1})));
}
type Spec={id:string;label:string;unit:string;source:string;evidence:string;load:()=>Promise<Counts>};
const counts=(rows:readonly {level:string|null}[])=>countLevels(rows.map(r=>({level:r.level,total:1})));
const latest=Prisma.sql`SELECT DISTINCT ON (r."chapterId") r."id",r."chapterId",c."level",r."payload" FROM "StoryRevision" r JOIN "StoryChapter" c ON c."id"=r."chapterId" WHERE r."publishedAt" IS NOT NULL ORDER BY r."chapterId",r."version" DESC`;
export async function studioCoverage(db:PrismaClient){
 const specs:Spec[]=[
  {id:'profile',label:'词表等级词头',unit:'词头',source:'LexemeProfile',evidence:'每等级按共享词头去重；同一词头可在多个等级出现，词表记录不等同于义项认证。',load:async()=>countLevels(await db.$queryRaw<CountRow[]>`SELECT "cefr" AS "level",COUNT(DISTINCT "lexemeKey")::int AS "total" FROM "LexemeProfile" GROUP BY "cefr"`)},
  {id:'reviewed-senses',label:'已审核共享义项',unit:'义项',source:'LexemeSense',evidence:'含人工审核时间、非空等级依据和来源的义项；等级依据仍需阅读原始证据。',load:async()=>countLevels(await db.$queryRaw<CountRow[]>`SELECT "cefr" AS "level",COUNT(*)::int AS "total" FROM "LexemeSense" WHERE "reviewedAt" IS NOT NULL AND "evidence" ~ '[^[:space:]]' AND "source" ~ '[^[:space:]]' GROUP BY "cefr"`)},
  {id:'other-senses',label:'待核对共享义项',unit:'义项',source:'LexemeSense',evidence:'缺人工审核或完整来源的义项，按现有等级标签统计；未知包含空值及非标准标签。',load:async()=>countLevels(await db.$queryRaw<CountRow[]>`SELECT "cefr" AS "level",COUNT(*)::int AS "total" FROM "LexemeSense" WHERE "reviewedAt" IS NULL OR COALESCE("evidence",'') !~ '[^[:space:]]' OR COALESCE("source",'') !~ '[^[:space:]]' GROUP BY "cefr"`)},
  {id:'personal-senses',label:'个人义项',unit:'义项',source:'WordSense',evidence:'活跃个人义项没有独立 CEFR 字段；全部列为未标级。',load:async()=>countLevels([{level:null,total:await db.wordSense.count({where:{archivedAt:null}})}])},
  {id:'examples',label:'辅助例句来源',unit:'例句',source:'WordSenseExample',evidence:'仅未归档、与当前义项指纹一致的例句；来源等级不代表例句自身难度。',load:async()=>countLevels(await db.$queryRaw<CountRow[]>`SELECT e."sourceLevel" AS "level",COUNT(*)::int AS "total" FROM "WordSenseExample" e JOIN "WordSense" s ON s."id"=e."senseId" WHERE e."archivedAt" IS NULL AND s."archivedAt" IS NULL AND e."senseFingerprint"=s."fingerprint" GROUP BY e."sourceLevel"`)},
  {id:'collocations',label:'搭配来源例句',unit:'搭配',source:'WordSenseCollocation',evidence:'当前义项搭配；仅有效来源例句提供来源等级，未关联、旧指纹、归档来源列为未知。',load:async()=>countLevels(await db.$queryRaw<CountRow[]>`SELECT e."sourceLevel" AS "level",COUNT(*)::int AS "total" FROM "WordSenseCollocation" c JOIN "WordSense" s ON s."id"=c."senseId" LEFT JOIN "WordSenseExample" e ON e."id"=c."sourceExampleId" AND e."senseId"=s."id" AND e."archivedAt" IS NULL AND e."senseFingerprint"=s."fingerprint" WHERE c."archivedAt" IS NULL AND s."archivedAt" IS NULL AND c."senseFingerprint"=s."fingerprint" GROUP BY e."sourceLevel"`)},
  {id:'topic-items',label:'主题词汇与搭配训练',unit:'训练项',source:'topicUnits',evidence:'编辑课程目标等级；同一词汇在多个语境的训练项分别计数。',load:async()=>uniqueLevelCounts(topicUnits.flatMap(u=>u.items.map(i=>({id:JSON.stringify([u.id,i.id]),level:u.level}))))},
  {id:'reading-passages',label:'分级阅读材料',unit:'篇',source:'readingPassages',evidence:'按固定阅读目录的稳定篇章 ID 去重；编辑目标等级。',load:async()=>uniqueLevelCounts(readingPassages.map(p=>({id:p.id,level:p.level})))},
  {id:'reading-questions',label:'阅读理解题',unit:'题',source:'readingPassages',evidence:'实际阅读目录中的题目，以篇章及题目 ID 去重；含固定长篇和主题文章。',load:async()=>uniqueLevelCounts(readingPassages.flatMap(p=>p.questions.map(q=>({id:JSON.stringify([p.id,q.id]),level:p.level}))))},
  {id:'reading-documents',label:'个人阅读文档',unit:'篇',source:'ReadingDocument',evidence:'当前数据库文档缺独立等级字段；不从标题或长度推断。',load:async()=>countLevels([{level:null,total:await db.readingDocument.count()}])},
  {id:'stories',label:'已发布故事',unit:'章',source:'StoryRevision / StoryChapter',evidence:'每章仅取最新已发布版本，排除纯草稿及历史重复版本。',load:async()=>countLevels(await db.$queryRaw<CountRow[]>(Prisma.sql`WITH current AS (${latest}) SELECT "level",COUNT(*)::int AS "total" FROM current GROUP BY "level"`))},
  {id:'listening',label:'故事听力',unit:'课',source:'StoryListeningLesson',evidence:'当前已发布故事版本的关联听力课；继承章节目标等级，结构质量另行审核。',load:async()=>countLevels(await db.$queryRaw<CountRow[]>(Prisma.sql`WITH current AS (${latest}) SELECT c."level",COUNT(l."id")::int AS "total" FROM current c JOIN "StoryListeningLesson" l ON l."revisionId"=c."id" GROUP BY c."level"`))},
  {id:'roles',label:'口语角色任务',unit:'场景',source:'StoryRoleScenario',evidence:'已有当前发布版本的章节角色任务；继承章节等级，语义匹配另行审核。',load:async()=>countLevels(await db.$queryRaw<CountRow[]>(Prisma.sql`WITH current AS (${latest}) SELECT c."level",COUNT(s."id")::int AS "total" FROM current c JOIN "StoryRoleScenario" s ON s."chapterId"=c."chapterId" GROUP BY c."level"`))},
  {id:'expression',label:'故事表达任务',unit:'项',source:'StoryRevision.payload.prompt',evidence:'当前发布故事含非空表达提示；可用于口头或书面表达，暂未区分写作专属题。',load:async()=>countLevels(await db.$queryRaw<CountRow[]>(Prisma.sql`WITH current AS (${latest}) SELECT "level",COUNT(*)::int AS "total" FROM current WHERE "payload"->>'prompt' ~ '[^[:space:]]' GROUP BY "level"`))},
  {id:'topic-expression',label:'主题表达任务',unit:'项',source:'topicUnits.prompt',evidence:'带非空表达提示的固定主题单元；口头和书面表达共用，非独立写作题库。',load:async()=>uniqueLevelCounts(topicUnits.filter(u=>u.prompt.trim()).map(u=>({id:u.id,level:u.level})))},
  ...([{id:'phonetics',label:'语音基础',unit:'题'},{id:'flow',label:'自然语流',unit:'题'},{id:'shadowing',label:'跟读训练',unit:'课'},{id:'grammar',label:'语法训练',unit:'题'}] as const).map(m=>({id:m.id,label:m.label,unit:m.unit,source:'trainingRows / '+m.id,evidence:'固定训练目录的实际标注等级；按模块内 ID 去重，语音基础无独立等级。',load:async()=>uniqueLevelCounts(trainingRows().filter(r=>r.module===m.id).map(r=>({id:r.id,level:r.level})))}))
 ];
 const results=await Promise.allSettled(specs.map(s=>s.load()));
 const rows:MatrixRow[]=specs.map((s,i)=>{const result=results[i];return {id:s.id,label:s.label,unit:s.unit,source:s.source,evidence:s.evidence,status:result.status==='fulfilled'?'ok':'unavailable',counts:result.status==='fulfilled'?result.value:null}});
 return {generatedAt:new Date().toISOString(),levels:cefrLevels,rows,notice:'统计内容供给数量与现有等级标注；无统一目标配额，不计算虚构的 CEFR 达标率。不同资源单位不可相加；未知等级不等于缺少内容。动态 AI 发布及其他分支新增资源待整合。'};
}
export const planRows=['topic-items','reading-passages','reading-questions','topic-expression','flow','shadowing','grammar'] as const;
export function matrixGaps(rows:readonly MatrixRow[]){
 return rows.flatMap(row=>row.status==='ok'&&row.counts&&planRows.includes(row.id as typeof planRows[number])?cefrLevels.filter(level=>row.counts![level]===0&&cefrLevels.some(l=>row.counts![l]>0)).map(level=>({rowId:row.id,label:row.label,level,unit:row.unit,unknown:row.counts!.unknown})):[]);
}
