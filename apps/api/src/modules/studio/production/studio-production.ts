import {BadRequestException,ConflictException,NotFoundException} from '@nestjs/common';
import {Prisma,type PrismaClient} from '@prisma/client';
import {createHash} from 'node:crypto';
import {studioQuality,rowPriority,type Priority} from '../studio-quality';
import {lifecycleCatalog} from '../studio-lifecycle';
import {studioCoverage,matrixGaps} from '../studio-coverage';
import {studioUsage,usageCandidates} from '../studio-usage';
export const planKinds=['bank','quality','review','coverage','recurrence','feedback'] as const;
export type PlanKind=typeof planKinds[number];
export type TaskTarget={type:'bank'|'quality'|'lifecycle'|'edit'|'relations'|'coverage'|'usage';id:string;extra?:string};
export type Suggestion={id:string;kind:PlanKind;priority:Priority;title:string;detail:string;level:string|null;target:TaskTarget};
export const taskStates=['planned','in-progress','done','deferred'] as const;
export type TaskState=typeof taskStates[number];
const transitions:Record<TaskState,readonly TaskState[]>={planned:['in-progress','deferred','done'],'in-progress':['planned','done','deferred'],done:['planned'],deferred:['planned','in-progress']};
export const canMoveTask=(from:TaskState,to:TaskState)=>transitions[from]?.includes(to)??false;
const digest=(v:unknown)=>createHash('sha256').update(JSON.stringify(v)).digest('hex');
export function suggestion(kind:PlanKind,key:string,priority:Priority,title:string,detail:string,level:string|null,target:TaskTarget):Suggestion{
 return {id:digest([kind,key]),kind,priority,title,detail,level,target};
}
const rank:Record<Priority,number>={P1:1,P2:2,P3:3};
export function sortSuggestions(rows:Suggestion[]){
 return [...new Map(rows.map(r=>[r.id,r])).values()].sort((a,b)=>rank[a.priority]-rank[b.priority]||a.kind.localeCompare(b.kind)||a.title.localeCompare(b.title)||a.id.localeCompare(b.id));
}
type BankGap={id:string;name:string;total:number;missingPart:number;missingMeaning:number;missingPhonetic:number;missingExample:number;unbuilt:number};
type CaptureGap={id:string;text:string;units:number};
type Coverage={level:string;total:number;published:number};
const levels=['A2','B1','B2'] as const;
export function coverageSuggestions(rows:Coverage[]){
 if(!rows.length)return [];
 const max=Math.max(...rows.map(r=>r.published));
 return rows.filter(r=>r.published<max||r.published===0).map(r=>suggestion('coverage',r.level,'P3',r.level+' 内容分布核对','已发布 '+r.published+' / '+r.total+' 章；当前最高等级分布 '+max+' 章。结合教学目标决定是否增补，章节数量仅作分布参考。',r.level,{type:'edit',id:r.level}));
}
async function generateSuggestions(db:PrismaClient){
 const [bankResult,qualityResult,lifecycleResult,coverageResult,captureResult,matrixResult,usageResult]=await Promise.allSettled([
  db.$queryRaw<BankGap[]>`WITH selected AS (SELECT "id","name" FROM "Bank" ORDER BY "id" LIMIT 101)
    SELECT b."id",b."name",COUNT(w."id")::int AS "total",
    COUNT(w."id") FILTER (WHERE w."part" !~ '[^[:space:]]')::int AS "missingPart",
    COUNT(w."id") FILTER (WHERE w."meaning" !~ '[^[:space:]]')::int AS "missingMeaning",
    COUNT(w."id") FILTER (WHERE w."phonetic" !~ '[^[:space:]]')::int AS "missingPhonetic",
    COUNT(w."id") FILTER (WHERE w."example" !~ '[^[:space:]]')::int AS "missingExample",
    COUNT(w."id") FILTER (WHERE NOT EXISTS (SELECT 1 FROM "WordSense" s WHERE s."wordId"=w."id" AND s."archivedAt" IS NULL))::int AS "unbuilt"
    FROM selected b LEFT JOIN "BankWord" bw ON bw."bankId"=b."id" LEFT JOIN "Word" w ON w."id"=bw."wordId"
    GROUP BY b."id",b."name" ORDER BY b."id"`,
  studioQuality(db),lifecycleCatalog(db),
  db.$queryRaw<Coverage[]>`SELECT c."level",COUNT(*)::int AS "total",COUNT(*) FILTER (WHERE EXISTS (SELECT 1 FROM "StoryRevision" r WHERE r."chapterId"=c."id" AND r."publishedAt" IS NOT NULL))::int AS "published" FROM "StoryChapter" c GROUP BY c."level"`,
  db.$queryRaw<CaptureGap[]>`SELECT w."id",w."text",COUNT(DISTINCT c."unitId")::int AS "units"
    FROM "CoreReadingCapture" c JOIN "Word" w ON w."id"=c."wordId"
    WHERE w."lexemeKey" IS NOT NULL AND NOT EXISTS (
      SELECT 1 FROM "LexemeSense" s JOIN "StoryRevisionTarget" t ON t."senseId"=s."id" JOIN "StoryRevision" r ON r."id"=t."revisionId" WHERE s."lexemeKey"=w."lexemeKey" AND r."publishedAt" IS NOT NULL)
    GROUP BY w."id",w."text" HAVING COUNT(DISTINCT c."unitId")>=2 ORDER BY "units" DESC,w."id" LIMIT 31`,
  studioCoverage(db),studioUsage(db,'30')
 ]);
 const rows:Suggestion[]=[],coverage:{source:string;limited:boolean;detail:string}[]=[];
 if(bankResult.status==='fulfilled'){
  const banks=bankResult.value;
  for(const b of banks.slice(0,100))if(b.unbuilt||b.missingPart||b.missingMeaning||b.missingPhonetic||b.missingExample)rows.push(suggestion('bank',b.id,b.unbuilt||b.missingMeaning||b.missingPart?'P2':'P3',b.name+' · 资料补全','共 '+b.total+' 词条；未建义项 '+b.unbuilt+'，缺词性 '+b.missingPart+'，缺释义 '+b.missingMeaning+'，缺音标 '+b.missingPhonetic+'，缺例句 '+b.missingExample+'。字段可重叠。',null,{type:'bank',id:b.id}));
  coverage.push({source:'词库缺口',limited:banks.length>100,detail:'最多 100 个词库；对每个纳入词库统计全部成员'});
 }else coverage.push({source:'词库缺口',limited:true,detail:'扫描失败，未知'});
 if(qualityResult.status==='fulfilled'){
  for(const g of qualityResult.value.groups){
   if(g.status==='ok'&&g.flagged){
    const r=g.rows[0];
    if(r)rows.push(suggestion('quality',g.domain,rowPriority(r),'质量审核 · '+g.domain,g.flagged+' 个待处理资源；优先核对：'+r.title+'。'+g.scope,null,{type:'quality',id:g.domain}));
   }
   coverage.push({source:'质检 '+g.domain,limited:g.limited||g.returned<g.flagged||g.status!=='ok',detail:g.status==='ok'?g.scope:'扫描失败，未知'});
  }
 }else coverage.push({source:'质量审核',limited:true,detail:'扫描失败，未知'});
 if(lifecycleResult.status==='fulfilled'){
  for(const c of lifecycleResult.value.items){
   const r=c.latest;if(r.status==='published'||r.status==='archived')continue;
   const label=r.status==='approved'?'审核通过 · 待手动发布':r.status==='revision-requested'?'退修':'草稿审核';
   rows.push(suggestion('review',r.id,r.status==='revision-requested'||r.status==='approved'?'P2':'P3',r.title+' · '+label,c.level+' · V'+r.version+'；'+(r.reviewWorkflow?.note||'检查正文、目标义项和配套训练后决定下一步。'),c.level,{type:'lifecycle',id:c.id,extra:r.id}));
  }
  coverage.push({source:'审核流程',limited:lifecycleResult.value.limited,detail:'最多 500 个章节的最新未归档草稿'});
 }else coverage.push({source:'审核流程',limited:true,detail:'扫描失败，未知'});
 if(coverageResult.status==='fulfilled'){
  const values=levels.map(level=>coverageResult.value.find(r=>r.level===level)??{level,total:0,published:0});
  rows.push(...coverageSuggestions(values));coverage.push({source:'CEFR 章节分布',limited:false,detail:'A2/B1/B2 实际已发布章节数；仅分布线索'});
 }else coverage.push({source:'CEFR 章节分布',limited:true,detail:'扫描失败，未知'});
 if(captureResult.status==='fulfilled'){
  const values=captureResult.value;
  for(const r of values.slice(0,30))rows.push(suggestion('recurrence',r.id,'P3',r.text+' · 复现候选','已在 '+r.units+' 个不同分级阅读单元采集，关联共享词条尚无任何已发布故事目标；核对具体义项及适用等级。',null,{type:'relations',id:r.id,extra:r.text}));
  coverage.push({source:'阅读复现线索',limited:values.length>30,detail:'最多 30 个按不同采集单元数排序的候选；不等同于语料词频或复现证明'});
 }else coverage.push({source:'阅读复现线索',limited:true,detail:'扫描失败，未知'});
 if(matrixResult.status==='fulfilled'){
  for(const g of matrixGaps(matrixResult.value.rows))rows.push(suggestion('coverage','matrix:'+g.rowId+':'+g.level,'P3',g.level+' · '+g.label+'供给核对','该等级当前标注数量为 0 '+g.unit+'；另有 '+g.unknown+' 个未知等级资源。结合实际学习需求核对后决定是否增补。',g.level,{type:'coverage',id:g.rowId,extra:g.level}));
  coverage.push({source:'CEFR 内容矩阵',limited:matrixResult.value.rows.some(r=>r.status!=='ok'),detail:'仅固定主题、分级阅读、表达、语流、跟读和语法中有其他等级供给的零标注格提出建议；未标级单列。'});
 }else coverage.push({source:'CEFR 内容矩阵',limited:true,detail:'扫描失败，未知'});
 if(usageResult.status==='fulfilled'){
  for(const r of usageCandidates(usageResult.value.groups))rows.push(suggestion('feedback',r.domain+':'+r.id,'P2',r.title+' · 学习反馈复核','近 30 天 '+r.graded+' 次客观判分、'+r.wrong+' 次错误。'+r.identity+'；请检查题意、义项、难度与语境后决定修订。',r.level,{type:'usage',id:r.id,extra:r.domain}));
  coverage.push({source:'学习反馈',limited:usageResult.value.groups.some(g=>g.limited||g.status!=='ok'),detail:'最近 30 天、最多 20 个达到客观错误门槛的复核候选；不直接评价学习收益。'});
 }else coverage.push({source:'学习反馈',limited:true,detail:'扫描失败，未知'});
 return {generatedAt:new Date().toISOString(),suggestions:sortSuggestions(rows),coverage};
}
export function parseAdopt(raw:unknown){
 const x=raw as {ids?:unknown;confirmed?:unknown}|null;
 if(!x||x.confirmed!==true||!Array.isArray(x.ids)||x.ids.length<1||x.ids.length>20||x.ids.some(id=>typeof id!=='string'||!/^[a-f0-9]{64}$/.test(id))||new Set(x.ids).size!==x.ids.length)throw new BadRequestException('请确认 1–20 个不同的生产建议');
 return x.ids as string[];
}
export async function productionSuggestions(db:PrismaClient){
 const result=await generateSuggestions(db);
 const tracked=await db.studioProductionTask.findMany({where:{id:{in:result.suggestions.map(s=>s.id)}},select:{id:true,state:true}});
 const statesById=new Map(tracked.map(t=>[t.id,t.state]));
 return {...result,suggestions:result.suggestions.map(s=>({...s,trackedState:statesById.get(s.id)??null}))};
}
export async function adoptProductionTasks(db:PrismaClient,raw:unknown){
 const ids=parseAdopt(raw);
 const existing=await db.studioProductionTask.findMany({where:{id:{in:ids}},select:{id:true}});
 const already=new Set(existing.map(t=>t.id)),needed=ids.filter(id=>!already.has(id));
 if(!needed.length)return {created:0,existing:ids.length};
 const source=await generateSuggestions(db),byId=new Map(source.suggestions.map(s=>[s.id,s]));
 if(needed.some(id=>!byId.has(id)))throw new ConflictException('建议已变化或来源暂不可用，请刷新生产计划');
 const rows=needed.map(id=>({id,snapshot:JSON.parse(JSON.stringify(byId.get(id)!)) as Prisma.InputJsonValue,state:'planned',version:1,note:''}));
 return db.$transaction(async tx=>{
  const created=await tx.studioProductionTask.createManyAndReturn({data:rows,skipDuplicates:true,select:{id:true,createdAt:true}});
  if(created.length)await tx.studioProductionTaskEvent.createMany({data:created.map(row=>({taskId:row.id,version:1,fromState:null,toState:'planned',note:'认领生产建议',createdAt:row.createdAt}))});
  return {created:created.length,existing:ids.length-created.length};
 });
}
export async function listProductionTasks(db:PrismaClient,state:unknown,page:unknown){
 if(state!==undefined&&state!==''&&!taskStates.includes(state as TaskState))throw new BadRequestException('任务状态无效');
 const n=typeof page==='string'&&/^\d+$/.test(page)?Number(page):1,current=Number.isSafeInteger(n)?Math.max(1,Math.min(10000,n)):1;
 const where:Prisma.StudioProductionTaskWhereInput=typeof state==='string'&&state?{state}:{};
 return db.$transaction(async tx=>{
  const [total,items]=await Promise.all([tx.studioProductionTask.count({where}),tx.studioProductionTask.findMany({where,orderBy:[{updatedAt:'desc'},{id:'asc'}],skip:(current-1)*30,take:30,include:{storyOutputs:{orderBy:[{createdAt:'desc'},{revisionId:'asc'}],select:{revisionId:true,createdAt:true,note:true,revision:{select:{chapterId:true,title:true,version:true,publishedAt:true,reviewWorkflow:{select:{state:true}}}}}}}})]);
  const counts=await Promise.all(taskStates.map(async state=>({state,total:await tx.studioProductionTask.count({where:{state}})})));
  return {total,page:current,items,counts};
 },{isolationLevel:Prisma.TransactionIsolationLevel.RepeatableRead});
}
export function parseTaskChange(raw:unknown){
 const x=raw as Record<string,unknown>|null;
 if(!x||x.confirmed!==true||!taskStates.includes(x.state as TaskState)||!Number.isSafeInteger(x.expectedVersion)||Number(x.expectedVersion)<1||typeof x.note!=='string'||x.note.length>2000)throw new BadRequestException('需要任务版本、状态及人工确认');
 const state=x.state as TaskState,note=x.note.trim();
 if((state==='done'||state==='deferred')&&!note)throw new BadRequestException('完成或暂缓需要处理备注');
 return {state,note,expectedVersion:Number(x.expectedVersion)};
}
export async function changeProductionTask(db:PrismaClient,id:string,raw:unknown){
 const input=parseTaskChange(raw);
 if(!/^[a-f0-9]{64}$/.test(id))throw new BadRequestException('任务 ID 无效');
 return db.$transaction(async tx=>{
  const row=await tx.studioProductionTask.findUnique({where:{id}});
  if(!row)throw new NotFoundException('任务不存在');
  if(row.version!==input.expectedVersion)throw new ConflictException('任务已更新，请刷新');
  if(!canMoveTask(row.state as TaskState,input.state))throw new BadRequestException('当前任务不支持该状态转换');
  const updated=await tx.studioProductionTask.updateMany({where:{id,version:row.version,state:row.state},data:{state:input.state,note:input.note,version:{increment:1}}});
  if(updated.count!==1)throw new ConflictException('任务已更新，请刷新');
  await tx.studioProductionTaskEvent.create({data:{taskId:id,version:row.version+1,fromState:row.state,toState:input.state,note:input.note}});
  return {id,state:input.state,version:row.version+1};
 });
}
