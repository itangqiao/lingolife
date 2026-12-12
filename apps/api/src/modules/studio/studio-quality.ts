import {Prisma,type PrismaClient} from '@prisma/client';
import {readCurriculumAudit} from '../story/story-quality';
import {reviewQueue} from '../story/story-sense-audit';
import {trainingCatalog} from './studio-training';
import {validateQueueExample} from '../vocabulary/senses/personal-sense-examples';
import {isValidStorySceneMedia} from '../story/story-content';

export const domains=['words','senses','examples','collocations','cefr','stories','reading','training','media'] as const;
export type Domain=typeof domains[number];
export type Priority='P1'|'P2'|'P3';
type Target={type:'word'|'dictionary'|'story'|'training'|'reading'|'assets';id:string;extra?:string};
export type Issue={code:string;detail:string;priority:Priority};
export type AuditRow={id:string;title:string;level:string|null;issues:Issue[];target:Target};
type Scan={checked:number;limited:boolean;rows:AuditRow[];scope:string};
export type AuditGroup=Scan&{domain:Domain;status:'ok'|'unavailable';flagged:number;returned:number};
const limit=1000,outputLimit=300;
const priorityOrder:Record<Priority,number>={P1:1,P2:2,P3:3};
const blank=(s:string|null|undefined)=>!s?.trim();
const issue=(code:string,detail:string,priority:Priority):Issue=>({code,detail,priority});
export function rowPriority(row:AuditRow){return row.issues.reduce<Priority>((p,i)=>priorityOrder[i.priority]<priorityOrder[p]?i.priority:p,'P3')}
export function summarizeAudit(domain:Domain,scan:Scan):AuditGroup{
 const flagged=scan.rows.filter(r=>r.issues.length).sort((a,b)=>priorityOrder[rowPriority(a)]-priorityOrder[rowPriority(b)]||a.title.localeCompare(b.title)||a.id.localeCompare(b.id));
 return {...scan,domain,status:'ok',flagged:flagged.length,returned:Math.min(outputLimit,flagged.length),rows:flagged.slice(0,outputLimit)};
}
const wordTarget=(word:{id:string;text:string}):Target=>({type:'word',id:word.id,extra:word.text});
const checked=(count:number)=>Math.min(count,limit);
const fieldNames={part:'词性',meaning:'释义',phonetic:'音标',example:'例句'} as const;
export function wordIssues(word:Record<keyof typeof fieldNames,string>){
 return (Object.keys(fieldNames) as (keyof typeof fieldNames)[]).filter(k=>blank(word[k])).map(k=>issue('missing-'+k,'缺少'+fieldNames[k],k==='meaning'||k==='part'?'P2':'P3'));
}

const normalizedQualityField=(s:string)=>s.normalize('NFKC').trim().replace(/\s+/gu,' ').toLowerCase();
export function duplicateQualityIds<T extends {id:string}>(rows:readonly T[],fields:(row:T)=>readonly string[]){
 const groups=new Map<string,string[]>();
 for(const row of rows){const parts=fields(row).map(normalizedQualityField);if(parts.some(p=>!p))continue;const key=JSON.stringify(parts);const ids=groups.get(key)??[];ids.push(row.id);groups.set(key,ids)}
 return new Set([...groups.values()].filter(ids=>ids.length>1).flat());
}
export function senseIssues(sense:{part:string;meaning:string;example:string;word:{text:string}}){
 const out:Issue[]=[];
 if(blank(sense.part)||blank(sense.meaning))out.push(issue('sense-fields','缺少词性或释义','P2'));
 if(sense.meaning.split(/[;；\n]+/u).filter(s=>s.trim()).length>=3)out.push(issue('gloss-group','释义包含多组分隔内容，核对是否需要拆分','P2'));
 if(blank(sense.example))out.push(issue('missing-primary','缺少主例句','P3'));
 else {try{validateQueueExample(sense.example,sense.word.text)}catch{out.push(issue('cloze-eligibility','主例句暂不符合原形填空生成条件，核对语境','P2'))}}
 return out;
}
export function chapterIssue(code:string,detail:string):Issue{
 const priority:Priority=['target-absent','sequence','recall-reference','listening-structure'].includes(code)?'P1':['missing-listening','missing-role'].includes(code)?'P3':'P2';
 return issue(code,detail,priority);
}
const record=(v:unknown):v is Record<string,unknown>=>!!v&&typeof v==='object'&&!Array.isArray(v);
export function mediaIssues(payload:unknown,assetKeys:ReadonlySet<string>){
 const out:Issue[]=[];
 if(!record(payload)||!Array.isArray(payload.scenes))return [issue('scene-structure','场景数据不可读取','P1')];
 payload.scenes.forEach((scene,i)=>{
  const prefix='第 '+(i+1)+' 幕：';
  if(!record(scene)){out.push(issue('scene-structure',prefix+'场景结构无效','P1'));return}
  if(typeof scene.art!=='string'||!assetKeys.has(scene.art))out.push(issue('asset-reference',prefix+'内置插画未注册','P1'));
  if(scene.media!==undefined&&scene.media!==null&&!isValidStorySceneMedia(scene.media))out.push(issue('media-structure',prefix+'媒体路径、类型、封面或替代文本需修正','P1'));
 });
 return out;
}
export async function studioQuality(db:PrismaClient){
 const jobs:Record<Domain,()=>Promise<Scan>>={
  words:async()=>{
   const list=await db.word.findMany({orderBy:{id:'asc'},take:limit+1,select:{id:true,text:true,part:true,meaning:true,phonetic:true,example:true}});
   return {checked:checked(list.length),limited:list.length>limit,scope:'个人词条字段完整性；同一词条只计一次。按 ID 有界扫描。',rows:list.slice(0,limit).map(w=>({id:w.id,title:w.text,level:null,issues:wordIssues(w),target:wordTarget(w)}))};
  },
  senses:async()=>{
   const list=await db.wordSense.findMany({where:{archivedAt:null},orderBy:{id:'asc'},take:limit+1,select:{id:true,part:true,meaning:true,example:true,word:{select:{id:true,text:true}}}});
   const sampled=list.slice(0,limit),duplicates=duplicateQualityIds(sampled,s=>[s.word.id,s.part,s.meaning]);
   return {checked:checked(list.length),limited:list.length>limit,scope:'未归档个人义项；字段、释义拆分、主例句条件及扫描范围内同词同词性同释义重复线索。',rows:sampled.map(s=>({id:s.id,title:s.word.text+' · '+s.meaning.slice(0,120),level:null,issues:[...senseIssues(s),...(duplicates.has(s.id)?[issue('duplicate-sense','同一词条存在规范化后相同的词性和释义，人工核对学习记录','P2')]:[])],target:wordTarget(s.word)}))};
  },
  examples:async()=>{
   const list=await db.wordSenseExample.findMany({where:{archivedAt:null,sense:{archivedAt:null}},orderBy:{id:'asc'},take:limit+1,select:{id:true,text:true,senseFingerprint:true,sourceKind:true,sense:{select:{fingerprint:true,word:{select:{id:true,text:true}}}}}});
   return {checked:checked(list.length),limited:list.length>limit,scope:'未归档辅助例句；空内容、语境指纹及出处类型。旧指纹保留历史语境。',rows:list.slice(0,limit).map(e=>({id:e.id,title:e.sense.word.text+' · '+e.text.slice(0,120),level:null,issues:[...(blank(e.text)?[issue('empty-example','例句内容为空','P1')]:[]),...(e.senseFingerprint!==e.sense.fingerprint?[issue('historical-context','旧义项语境，核对是否需要新例句','P2')]:[]),...(blank(e.sourceKind)?[issue('source-kind','出处类型缺失','P2')]:[])],target:wordTarget(e.sense.word)}))};
  },
  collocations:async()=>{
   const list=await db.wordSenseCollocation.findMany({where:{archivedAt:null,sense:{archivedAt:null}},orderBy:{id:'asc'},take:limit+1,select:{id:true,phrase:true,meaning:true,senseFingerprint:true,sourceExample:{select:{archivedAt:true}},sense:{select:{id:true,fingerprint:true,word:{select:{id:true,text:true}}}}}});
   const sampled=list.slice(0,limit),duplicates=duplicateQualityIds(sampled,c=>[c.sense.id,c.senseFingerprint,c.phrase,c.meaning]);
   return {checked:checked(list.length),limited:list.length>limit,scope:'未归档搭配；字段、语境指纹、来源例句状态及扫描范围内同义项同语境重复线索。',rows:sampled.map(c=>({id:c.id,title:c.phrase,level:null,issues:[...(duplicates.has(c.id)?[issue('duplicate-collocation','同义项同语境存在相同搭配与释义，人工核对来源','P2')]:[]),...(blank(c.phrase)||blank(c.meaning)?[issue('collocation-fields','搭配或释义为空','P2')]:[]),...(c.senseFingerprint!==c.sense.fingerprint?[issue('historical-context','旧义项搭配，核对当前语境','P2')]:[]),...(c.sourceExample?.archivedAt?[issue('archived-source','来源例句已归档，保留历史并人工核对','P2')]:[])],target:wordTarget(c.sense.word)}))};
  },
  cefr:async()=>{
   const report=await db.$transaction(tx=>reviewQueue(tx),{isolationLevel:Prisma.TransactionIsolationLevel.RepeatableRead,timeout:20000});
   return {checked:report.total,limited:false,scope:'当前已发布故事的待审核义项队列（仅待核对义项，非全词典）。词头词表仅提供分级线索。',rows:report.items.map(s=>({id:s.senseId,title:s.text+' · '+s.meaning.slice(0,120),level:s.cefr,issues:[issue(s.status,s.status==='ungraded'?'缺少完整等级及来源依据':'已有来源，等待人工确认','P2')],target:{type:'dictionary',id:s.lexemeKey}}))};
  },
  stories:async()=>{
   const report=await readCurriculumAudit(db);
   return {checked:report.chapters.length,limited:false,scope:'每章最新已发布版本；复用课程审查中的结构、复现、篇幅与听力依据。',rows:report.chapters.map(c=>({id:c.revisionId,title:c.title,level:c.level,issues:c.issues.map(i=>chapterIssue(i.kind,i.detail)),target:{type:'story',id:c.id,extra:c.revisionId}}))};
  },
  reading:async()=>{
   const list=await db.$queryRaw<{id:string;name:string;hasText:boolean;length:number}[]>`SELECT "id","name",("text" ~ '[^[:space:]]') AS "hasText",char_length("text") AS "length" FROM "ReadingDocument" ORDER BY "id" LIMIT ${limit+1}`;
   return {checked:checked(list.length),limited:list.length>limit,scope:'数据库阅读文档标题及正文存在性；不自动判定 CEFR 或文章语义。',rows:list.slice(0,limit).map(r=>({id:r.id,title:r.name||r.id,level:null,issues:[...(blank(r.name)?[issue('reading-title','阅读标题为空','P2')]:[]),...(!r.hasText?[issue('reading-empty','阅读正文为空','P1')]:[])],target:{type:'reading',id:r.id}}))};
  },
  training:async()=>{
   const report=trainingCatalog();
   return {checked:report.items.length,limited:false,scope:'固定语音、语流、跟读、语法、分级阅读题库；复用题库结构检查。',rows:report.items.map((r,i)=>({id:r.module+':'+r.id+':'+i,title:r.title,level:r.level,issues:r.issues.map(d=>issue('training-structure',d,/答案索引|ID|题干|选项/.test(d)?'P1':'P2')),target:{type:'training',id:r.id,extra:r.module}}))};
  },
  media:async()=>{
   const [assets,list]=await db.$transaction([db.storyAsset.findMany({select:{key:true}}),db.storyRevision.findMany({orderBy:{id:'asc'},take:limit+1,select:{id:true,chapterId:true,title:true,payload:true,chapter:{select:{level:true}}}})]);
   const keys=new Set(assets.map(a=>a.key));
   return {checked:checked(list.length),limited:list.length>limit,scope:'已保存故事版本（含草稿及历史）的场景引用与媒体结构；文件存在性由素材目录检查。',rows:list.slice(0,limit).map(r=>({id:r.id,title:r.title,level:r.chapter.level,issues:mediaIssues(r.payload,keys),target:{type:'story',id:r.chapterId,extra:r.id}}))};
  }
 };
 const results=await Promise.allSettled(domains.map(d=>jobs[d]()));
 const groups:AuditGroup[]=results.map((result,i)=>result.status==='fulfilled'?summarizeAudit(domains[i],result.value):{domain:domains[i],status:'unavailable',checked:0,limited:true,scope:'此模块扫描失败，请刷新；结果未知。',flagged:0,returned:0,rows:[]});
 return {scannedAt:new Date().toISOString(),groups,notice:'优先级为管理建议；P1 结构异常、P2 人工核对、P3 资料缺口。按资源计数，各模块可能重叠。每个有界数据源最多检查 1000 条，问题列表最多显示 300 条。结构通过不代表语义、来源和难度已经验证。'};
}
