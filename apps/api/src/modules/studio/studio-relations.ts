import {BadRequestException} from '@nestjs/common';
import {Prisma,type PrismaClient} from '@prisma/client';
import {normalizeStoryTerm} from '../story/story-forms';
import {matchVocabulary} from '../../shared/recurrence';
import {trainingRows} from './studio-training';
import {isValidStorySceneMedia} from '../story/story-content';
export type RelationKind='banks'|'senses'|'examples'|'collocations'|'dictionary'|'stories'|'reading-captures'|'media-captures'|'media'|'training'|'reading'|'story-matches';
export type Evidence='reference'|'historical'|'surface';
export type RelationTarget={type:'word'|'dictionary'|'bank'|'story'|'training'|'reading'|'assets';id:string;extra?:string};
export type Relation={id:string;kind:RelationKind;title:string;detail:string;evidence:Evidence;target:RelationTarget|null};
export type Group={kind:RelationKind;items:Relation[];checked:number;limited:boolean;scope:string};
const limit=100;
export function parseRelationQuery(q:unknown){
 if(typeof q!=='string'||!q.trim()||q.length>200)throw new BadRequestException('请输入 1–200 字符的完整词头或短语');
 return normalizeStoryTerm(q);
}
export function matchingForm(text:string,forms:readonly string[]){
 return forms.find(form=>matchVocabulary(text,form))??null;
}
export function duplicateExampleGroups(rows:readonly {id:string;text:string;senseId:string;senseFingerprint:string;sense:{fingerprint:string}}[]){
 const groups=new Map<string,typeof rows[number][]>();
 for(const row of rows){
  if(row.senseFingerprint!==row.sense.fingerprint)continue;
  const key=normalizeStoryTerm(row.text);
  if(!key)continue;
  const values=groups.get(key)??[];values.push(row);groups.set(key,values);
 }
 return [...groups.values()].filter(g=>new Set(g.map(r=>r.senseId)).size>1).map(g=>({text:g[0].text,examples:g.map(r=>({id:r.id,senseId:r.senseId}))}));
}
const short=(s:string,n=360)=>s.length>n?s.slice(0,n)+'…':s;
const object=(x:unknown):x is Record<string,unknown>=>!!x&&typeof x==='object'&&!Array.isArray(x);
function paragraphs(payload:unknown):string[]{
 if(!object(payload)||!Array.isArray(payload.scenes))return [];
 return payload.scenes.flatMap(s=>object(s)&&Array.isArray(s.paragraphs)?s.paragraphs.filter((p):p is string=>typeof p==='string'):[]);
}
export async function studioRelations(db:PrismaClient,q:unknown){
 const normalized=parseRelationQuery(q);
 return db.$transaction(async tx=>{
  const word=await tx.word.findUnique({where:{normalized},select:{id:true,text:true,meaning:true,mastery:true,lexemeKey:true}});
  const lexeme=await tx.lexeme.findUnique({where:{normalized:word?.lexemeKey??normalized},select:{normalized:true,text:true,forms:true}});
  if(!word&&!lexeme)return {normalized,word:null,lexeme:null,groups:[],gaps:[],duplicates:[],forms:[],notice:'未找到完整词头；可先使用全局搜索查询词汇。'};
  const wordId=word?.id,lexemeKey=lexeme?.normalized;
  const linked=!!word&&!!lexeme&&word.lexemeKey===lexeme.normalized;
  const forms=[...new Set([word?.text??lexeme?.text??normalized,...(lexeme&&(!word||linked)?lexeme.forms:[])].map(normalizeStoryTerm).filter(f=>f&&f.length<=200))].slice(0,30);
  const wt:RelationTarget|null=word?{type:'word',id:word.id,extra:word.text}:null;
  const dt:RelationTarget|null=lexeme?{type:'dictionary',id:lexeme.normalized}:null;
  const [banks,senses,examples,collocations,shared,storyRefs,readingCaptures,mediaCaptures]=await Promise.all([
   wordId?tx.bankWord.findMany({where:{wordId},orderBy:{bankId:'asc'},take:limit+1,select:{bank:{select:{id:true,name:true}}}}):[],
   wordId?tx.wordSense.findMany({where:{wordId,archivedAt:null},orderBy:{id:'asc'},take:limit+1,select:{id:true,part:true,meaning:true,example:true,fingerprint:true}}):[],
   wordId?tx.wordSenseExample.findMany({where:{archivedAt:null,sense:{wordId,archivedAt:null}},orderBy:{id:'asc'},take:limit+1,select:{id:true,senseId:true,text:true,senseFingerprint:true,sourceKind:true,sourceId:true,sourceLocation:true,sourceLabel:true,sense:{select:{fingerprint:true,meaning:true}}}}):[],
   wordId?tx.wordSenseCollocation.findMany({where:{archivedAt:null,sense:{wordId,archivedAt:null}},orderBy:{id:'asc'},take:limit+1,select:{id:true,phrase:true,meaning:true,senseFingerprint:true,sourceExampleId:true,sense:{select:{fingerprint:true,meaning:true}}}}):[],
   lexemeKey?tx.lexemeSense.findMany({where:{lexemeKey},orderBy:{id:'asc'},take:limit+1,select:{id:true,meaning:true,cefr:true,reviewedAt:true,_count:{select:{targets:true}}}}):[],
   lexemeKey?tx.storyRevisionTarget.findMany({where:{sense:{lexemeKey}},orderBy:[{revisionId:'asc'},{position:'asc'}],take:limit+1,select:{position:true,surface:true,kind:true,senseId:true,sense:{select:{meaning:true}},revision:{select:{id:true,chapterId:true,title:true,version:true,publishedAt:true,payload:true,chapter:{select:{level:true}}}}}}):[],
   wordId?tx.coreReadingCapture.findMany({where:{wordId},orderBy:[{createdAt:'desc'},{id:'asc'}],take:limit+1,select:{id:true,unitId:true,level:true,paragraph:true,surface:true,context:true}}):[],
   wordId?tx.mediaVocabularyCapture.findMany({where:{wordId},orderBy:[{createdAt:'desc'},{id:'asc'}],take:limit+1,select:{id:true,title:true,subtitleName:true,surface:true,context:true,startMs:true,endMs:true}}):[]
  ]);
  const groups:Group[]=[];
  function add(kind:RelationKind,count:number,scope:string,items:Relation[],max=limit){groups.push({kind,checked:Math.min(count,max),limited:count>max,scope,items:items.slice(0,max)})}
  const rel=(id:string,kind:RelationKind,title:string,detail:string,evidence:Evidence,target:RelationTarget|null):Relation=>({id,kind,title,detail,evidence,target});
  add('banks',banks.length,'个人词条的直接词库成员关系',banks.map(b=>rel(b.bank.id,'banks',b.bank.name,'词库成员','reference',{type:'bank',id:b.bank.id})));
  add('senses',senses.length,'未归档个人义项',senses.map(s=>rel(s.id,'senses',s.part+' · '+s.meaning,short(s.example)||'缺少主例句','reference',wt)));
  add('examples',examples.length,'未归档辅助例句及保存的出处；旧义项指纹作为历史语境',examples.map(e=>rel(e.id,'examples',short(e.text),[e.sense.meaning,e.sourceKind,e.sourceLabel,e.sourceLocation,e.sourceId].filter(Boolean).join(' · '),e.senseFingerprint===e.sense.fingerprint?'reference':'historical',wt)));
  add('collocations',collocations.length,'未归档搭配、所属义项及来源例句 ID',collocations.map(c=>rel(c.id,'collocations',c.phrase,[c.meaning,c.sense.meaning,c.sourceExampleId?'例句 ID：'+c.sourceExampleId:''].filter(Boolean).join(' · '),c.senseFingerprint===c.sense.fingerprint?'reference':'historical',wt)));
  add('dictionary',shared.length,linked||!word?'共享词条的独立义项；故事目标数包含历史及草稿':'同名共享词条，个人词条尚无直接关联；分别展示',shared.map(s=>rel(s.id,'dictionary',s.meaning,[s.cefr||'待分级',s.reviewedAt?'已审核':'待核对',s._count.targets+' 个版本目标'].join(' · '),linked||!word?'reference':'surface',dt)));
  const revisions=new Map(storyRefs.slice(0,limit).map(t=>[t.revision.id,t.revision]));
  const publishedIds=await tx.storyChapter.findMany({where:{id:{in:[...new Set([...revisions.values()].map(r=>r.chapterId))]}},select:{id:true,revisions:{where:{publishedAt:{not:null}},orderBy:{version:'desc'},take:1,select:{id:true}}}});
  const active=new Set(publishedIds.flatMap(c=>c.revisions.map(r=>r.id)));
  add('stories',storyRefs.length,'共享义项的真实版本目标；当前发布、旧发布和草稿分开标记',storyRefs.map(t=>rel(t.revision.id+':'+t.position,'stories',t.revision.title,[t.revision.chapter.level,'V'+t.revision.version,t.revision.publishedAt?(active.has(t.revision.id)?'当前发布':'历史发布'):'草稿',t.kind==='review'?'复现目标':'新目标',t.surface,t.sense.meaning].join(' · '),!word||linked?(active.has(t.revision.id)?'reference':'historical'):'surface',{type:'story',id:t.revision.chapterId,extra:t.revision.id})));
  const media:Relation[]=[];
  for(const r of revisions.values()){
   if(!object(r.payload)||!Array.isArray(r.payload.scenes))continue;
   for(const [i,scene] of r.payload.scenes.entries()){
    if(!object(scene))continue;
    if(typeof scene.art==='string')media.push(rel(r.id+':'+i+':art','media',scene.art,r.title+' · V'+r.version+' · 第 '+(i+1)+' 幕 · 内置插画',word&&!linked?'surface':active.has(r.id)?'reference':'historical',{type:'story',id:r.chapterId,extra:r.id}));
    if(isValidStorySceneMedia(scene.media))media.push(rel(r.id+':'+i+':media','media',scene.media.src,r.title+' · V'+r.version+' · 第 '+(i+1)+' 幕 · '+scene.media.type,word&&!linked?'surface':active.has(r.id)?'reference':'historical',{type:'story',id:r.chapterId,extra:r.id}));
    if(isValidStorySceneMedia(scene.media)&&scene.media.poster)media.push(rel(r.id+':'+i+':poster','media',scene.media.poster,r.title+' · V'+r.version+' · 第 '+(i+1)+' 幕 · 封面',word&&!linked?'surface':active.has(r.id)?'reference':'historical',{type:'story',id:r.chapterId,extra:r.id}));
   }
  }
  add('media',media.length,'已列出故事版本所引用的场景素材；章节级间接关联，不代表素材中出现该词',media);
  if(storyRefs.length>limit)groups[groups.length-1].limited=true;
  add('reading-captures',readingCaptures.length,'分级阅读词汇采集快照；保留原始单元和段落',readingCaptures.map(r=>rel(r.id,'reading-captures',r.unitId+' · '+r.level,'第 '+r.paragraph+' 段 · '+r.surface+' · '+short(r.context),'historical',null)));
  add('media-captures',mediaCaptures.length,'本地音视频词汇采集快照；字幕来源与时间段',mediaCaptures.map(r=>rel(r.id,'media-captures',r.title,[r.subtitleName,r.startMs+'–'+r.endMs+' ms',r.surface,short(r.context)].join(' · '),'historical',null)));
  // Match a bounded corpus without altering CEFR, mastery or stored associations.
  const [latest,docs]=await Promise.all([
   tx.storyChapter.findMany({where:{revisions:{some:{publishedAt:{not:null}}}},orderBy:[{level:'asc'},{chapterIndex:'asc'}],take:61,select:{id:true,level:true,revisions:{where:{publishedAt:{not:null}},orderBy:{version:'desc'},take:1,select:{id:true,title:true,version:true,payload:true,targets:{where:lexemeKey?{sense:{lexemeKey}}:{senseId:'__no_lexeme__'},select:{senseId:true}}}}}}),
   tx.$queryRaw<{id:string;name:string;text:string;truncated:boolean}[]>`SELECT "id","name",left("text",20000) AS "text",char_length("text")>20000 AS "truncated" FROM "ReadingDocument" ORDER BY "updatedAt" DESC,"id" LIMIT 41`
  ]);
  const storyMatches=latest.slice(0,60).flatMap(c=>{const r=c.revisions[0];if(!r||r.targets.length)return [];const p=paragraphs(r.payload).find(p=>matchingForm(p,forms));return p?[rel(r.id,'story-matches',r.title,c.level+' · '+matchingForm(p,forms)+' · '+short(p),'surface',{type:'story',id:c.id,extra:r.id})]:[]});
  add('story-matches',latest.length,'最多 60 个最新发布章节，排除已有共享义项目标的章节；词形匹配需核对具体义项',storyMatches,60);
  const readingMatches=docs.slice(0,40).flatMap(d=>{const form=matchingForm(d.text,forms);if(!form)return [];return [rel(d.id,'reading',d.name,'匹配词形：'+form+' · 文档前 20,000 字符'+(d.truncated?'（截断）':''),'surface',{type:'reading',id:d.id})]});
  add('reading',docs.length,'最近 40 个阅读文档，每篇前 20,000 字符；仅表面词形匹配',readingMatches,40);
  if(docs.slice(0,40).some(d=>d.truncated))groups[groups.length-1].limited=true;
  const training=trainingRows(),trainingMatches=training.flatMap(r=>{const form=matchingForm([r.prompt,r.reference,...r.options].join(' '),forms);return form?[rel(r.module+':'+r.id,'training',r.title,[r.module,r.level||'未标注等级',form,short(r.prompt)].join(' · '),'surface',{type:'training',id:r.id,extra:r.module})]:[]});
  add('training',training.length,'固定训练题题干、参考和选项词形匹配；最多显示 100 条线索',trainingMatches,training.length||1);
  const trainingGroup=groups[groups.length-1];trainingGroup.items=trainingMatches.slice(0,limit);trainingGroup.limited=trainingMatches.length>limit;
  const gaps:{code:string;label:string}[]=[];
  if(word){
   if(!banks.length)gaps.push({code:'unassigned',label:'个人词条尚未加入任何词库'});
   if(!linked)gaps.push({code:'unlinked',label:'个人词条尚无有效共享词条关联'});
   if(!senses.length)gaps.push({code:'no-senses',label:'缺少未归档个人义项'});
   if(senses.length&&!senses.some(s=>s.example.trim()))gaps.push({code:'no-primary',label:'已扫描个人义项均缺少主例句'});
   if(!collocations.length)gaps.push({code:'no-collocations',label:'未发现未归档个人搭配'});
  }
  if(lexeme&&!storyRefs.length)gaps.push({code:'no-story-target',label:'共享词条暂无故事目标关联；可核对复现线索'});
  return {normalized,word,lexeme,linked,groups,gaps,duplicates:duplicateExampleGroups(examples.slice(0,limit)),forms,notice:'数据库引用、保存的历史快照和词形匹配分别呈现。表面匹配不证明同一义项；未发现关联仅限当前扫描范围，禁止据此自动删除资源。'};
 },{isolationLevel:Prisma.TransactionIsolationLevel.RepeatableRead,timeout:30000});
}
