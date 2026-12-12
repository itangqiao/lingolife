import { existsSync, readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { config } from 'dotenv';
import { Prisma, PrismaClient } from '@prisma/client';
import { storyText, wordCount, isValidStorySceneMedia, type ImportedChapter } from './story-content';
import { levelRules, isPublishedLevel } from './story-seasons';
import { normalizeStoryTerm } from './story-forms';
import { matchVocabulary } from '../../shared/recurrence';
import { revisionInclude, decodeRevision } from './story-store';

type SeasonInput={level:string;title:string;summary:string;art:string;volumes:{id:number;title:string}[]};
type AssetInput={key:string;kind:string;locator:string};
type Bundle={format:1;seasons:SeasonInput[];assets:AssetInput[];chapters:ImportedChapter[]};
const nonempty=(x:unknown):x is string=>typeof x==='string'&&x.trim().length>0;
const strings=(x:unknown,n?:number):x is string[]=>Array.isArray(x)&&(n===undefined||x.length===n)&&x.every(nonempty);
function requireValue(ok:unknown,message:string):asserts ok{if(!ok)throw Error(message)}
function stable(x:unknown):string{
 if(Array.isArray(x))return '['+x.map(stable).join(',')+']';
 if(x!==null&&typeof x==='object')return '{'+Object.entries(x).sort(([a],[b])=>a.localeCompare(b)).map(([k,v])=>JSON.stringify(k)+':'+stable(v)).join(',')+'}';
 return JSON.stringify(x)??'null';
}
function canonical(c:ImportedChapter){
 const {id,title,zh,topic,scenes,question,options,correct,prompt,reference,choices,recalls}=c;
 return {id,title,zh,topic,scenes,question,options,correct,prompt,reference,choices,recalls,targets:c.targets.map(t=>({text:t.text,meaning:t.meaning,kind:t.kind,evidence:t.evidence??null,forms:[...new Set([normalizeStoryTerm(t.text),...(t.forms||[]).map(normalizeStoryTerm)])]}))};
}
export function validateBundle(raw:unknown):Bundle{
 requireValue(raw!==null&&typeof raw==='object','需要 JSON 内容包');
 const b=raw as Bundle;
 requireValue(b.format===1&&Array.isArray(b.seasons)&&Array.isArray(b.assets)&&Array.isArray(b.chapters)&&b.chapters.length>0,'内容包格式错误');
 const ids=new Set<string>(),positions=new Set<string>();
 for(const a of b.assets)requireValue(a&&nonempty(a.key)&&a.kind==='builtin-svg'&&nonempty(a.locator),'目前素材仅支持已有内置 SVG');
 for(const s of b.seasons){
  requireValue(s&&isPublishedLevel(s.level)&&nonempty(s.title)&&nonempty(s.summary)&&nonempty(s.art)&&Array.isArray(s.volumes),'故事季格式错误');
  for(const v of s.volumes)requireValue(Number.isInteger(v.id)&&v.id>0&&nonempty(v.title),'卷格式错误');
 }
 for(const c of b.chapters){
  requireValue(c&&isPublishedLevel(c.level)&&Number.isInteger(c.index)&&c.index>=0&&Number.isInteger(c.volume)&&c.volume>0&&c.id===c.level.toLowerCase()+'-'+String(c.index+1).padStart(2,'0'),'章节身份不合法');
  const position=c.level+':'+c.index;requireValue(!ids.has(c.id)&&!positions.has(position),'内容包内章节重复');ids.add(c.id);positions.add(position);
  requireValue([c.title,c.zh,c.topic,c.question,c.prompt,c.reference].every(nonempty),c.id+' 缺少正文元数据或练习');
  requireValue(Array.isArray(c.scenes)&&c.scenes.length>=2&&c.scenes.every(s=>s&&nonempty(s.art)&&nonempty(s.caption)&&strings(s.paragraphs)&&s.paragraphs.length>0),c.id+' 场景格式错误');
   for(const scene of c.scenes)if(scene.media)requireValue(isValidStorySceneMedia(scene.media),c.id+' 场景媒体路径、封面或替代文本错误');
  const body=storyText(c),rule=levelRules[c.level],count=wordCount(body);
  requireValue(count>=rule.minWords&&count<=rule.maxWords,c.id+' 正文篇幅超出等级要求');
  requireValue(strings(c.options,3)&&Number.isInteger(c.correct)&&c.correct>=0&&c.correct<3,c.id+' 理解题格式错误');
  requireValue(Array.isArray(c.choices)&&c.choices.length===2&&c.choices.every(x=>x&&[x.label,x.effect,x.nextOpening].every(nonempty)),c.id+' 选择格式错误');
  requireValue(Array.isArray(c.recalls)&&c.recalls.every(x=>x&&Number.isInteger(x.from)&&x.from>=0&&x.from<c.index&&strings(x.choices,2)),c.id+' 回顾规则格式错误');
  requireValue(Array.isArray(c.targets)&&c.targets.length>=rule.minTargets&&c.targets.length<=rule.maxTargets,c.id+' 目标词数量错误');
  const terms=new Set<string>(),rank=['A1','A2','B1','B2'];
  for(const t of c.targets){
   requireValue(t&&nonempty(t.text)&&t.text.length<=200&&nonempty(t.meaning)&&['new','review'].includes(t.kind)&&matchVocabulary(body,t.text),c.id+' 目标词无实际出现或格式错误');
   const key=normalizeStoryTerm(t.text);requireValue(!terms.has(key),c.id+' 重复目标词');terms.add(key);
   requireValue(t.forms===undefined||strings(t.forms),c.id+' 词形错误');
   if(t.evidence){requireValue(rank.includes(t.evidence.level)&&rank.indexOf(t.evidence.level)<=rank.indexOf(c.level)&&nonempty(t.evidence.sense)&&nonempty(t.evidence.source)&&t.evidence.source.startsWith('https://'),c.id+' 义项等级或来源错误');}
  }
 }
 return b;
}

type ImportResult={id:string;version:number;action:string};
type ImportOptions={preview?:boolean;publishSavedOnly?:boolean};
class PreviewRollback extends Error{
 constructor(readonly results:ImportResult[]){super('Story import preview rollback')}
}
export async function importStoryBundle(db:PrismaClient,raw:unknown,publish=false,expectedLatest?:Record<string,string|null>,options:ImportOptions={}):Promise<ImportResult[]>{
 requireValue(!options.publishSavedOnly||publish,'仅发布已保存版本需要发布模式');
 const bundle=validateBundle(raw);
 for(const chapter of bundle.chapters)for(const scene of chapter.scenes)if(scene.media){
  const paths=[scene.media.src,...(scene.media.poster?[scene.media.poster]:[])];
  for(const path of paths)requireValue(existsSync(resolve(__dirname,'../../../../web/public',path.slice(1))),chapter.id+' 媒体文件不存在：'+path);
 }
 try{return await db.$transaction(async tx=>{
  for(const a of bundle.assets){
   const prior=await tx.storyAsset.findUnique({where:{key:a.key}});
   // Existing SVG components are a known registry; arbitrary new keys would display incorrect art.
   requireValue(prior&&prior.kind===a.kind&&prior.locator===a.locator,'素材尚未注册或试图改写：'+a.key);
  }
  for(const s of bundle.seasons){
   requireValue(await tx.storyAsset.findUnique({where:{key:s.art}}),'封面素材不存在');
   await tx.storySeason.upsert({where:{level:s.level},create:{level:s.level,title:s.title,summary:s.summary,coverAssetKey:s.art},update:{}});
   for(const v of s.volumes)await tx.storyVolume.upsert({where:{level_number:{level:s.level,number:v.id}},create:{level:s.level,number:v.id,title:v.title},update:{}});
  }
  const results:ImportResult[]=[];
  for(const c of [...bundle.chapters].sort((a,b)=>a.level.localeCompare(b.level)||a.index-b.index)){
   requireValue(await tx.storyVolume.findUnique({where:{level_number:{level:c.level,number:c.volume}}}),c.id+' 所属卷不存在');
   for(const scene of c.scenes)requireValue(await tx.storyAsset.findUnique({where:{key:scene.art}}),c.id+' 素材不存在：'+scene.art);
   const current=await tx.storyChapter.findUnique({where:{id:c.id}});
   if(current)requireValue(current.level===c.level&&current.chapterIndex===c.index&&current.volumeNumber===c.volume,c.id+' 禁止修改已存在的章节身份');
   else {
    requireValue(!await tx.storyChapter.findUnique({where:{level_chapterIndex:{level:c.level,chapterIndex:c.index}}}),c.id+' 序号冲突');
    await tx.storyChapter.create({data:{id:c.id,level:c.level,chapterIndex:c.index,volumeNumber:c.volume}});
   }
   if(publish&&c.index>0){
    const previous=await tx.storyChapter.findUnique({where:{level_chapterIndex:{level:c.level,chapterIndex:c.index-1}},include:{revisions:{where:{publishedAt:{not:null}},take:1}}});
    requireValue(previous?.revisions.length,c.id+' 前章尚未发布');
   }
   const previous=await tx.storyRevision.findFirst({where:{chapterId:c.id},orderBy:{version:'desc'},include:revisionInclude});
   if(expectedLatest&&Object.prototype.hasOwnProperty.call(expectedLatest,c.id))requireValue((previous?.id??null)===expectedLatest[c.id],c.id+' 已有更新版本，请重新载入');
   if(publish&&previous&&!previous.publishedAt){
    const workflow=await tx.studioStoryReview.findUnique({where:{revisionId:previous.id},select:{state:true}});
    requireValue(workflow?.state!=='archived',c.id+' 最新草稿已归档，请恢复或先保存新草稿');
   }
   const next=canonical(c);
   for(const [position,t] of next.targets.entries()){
    const key=normalizeStoryTerm(t.text),existing=await tx.lexeme.findUnique({where:{normalized:key}});
    if(existing&&c.targets[position].forms===undefined)t.forms=[...new Set([key,...existing.forms])];
   }
   if(options.publishSavedOnly){
    requireValue(previous&&stable(decodeRevision(previous))===stable(next),c.id+' 请先导入并审核完全一致的草稿');
    if(!previous.publishedAt){
     const review=await tx.studioStoryReview.findUnique({where:{revisionId:previous.id},select:{state:true}});
     requireValue(review?.state==='approved',c.id+' 最新草稿尚未审核批准');
    }
   }
   // Already published identical legacy content can be reimported unchanged.
   // Newly published revisions must reference the exact prior sense ID, not just spelling.
   if(publish&&!(previous?.publishedAt&&stable(decodeRevision(previous))===stable(next))){
    const earlier=await tx.storyRevisionTarget.findMany({where:{revision:{publishedAt:{not:null},chapter:{level:c.level,chapterIndex:{lt:c.index}}}},select:{senseId:true}});
    const seen=new Set(earlier.map(t=>t.senseId));
    for(const t of next.targets)if(t.kind==='review'){
     const e=t.evidence,key=normalizeStoryTerm(t.text),senseId=JSON.stringify([key,t.meaning,e?.level??null,e?.sense??null,e?.source??null]);
     requireValue(seen.has(senseId),c.id+' 复现词缺少完全一致的前章义项：'+t.text+' · '+t.meaning);
    }
   }
   // Keep previous published revisions and completed chapter references immutable.
   if(previous&&stable(decodeRevision(previous))===stable(next)){
    if(publish&&!previous.publishedAt){await tx.storyRevision.update({where:{id:previous.id},data:{publishedAt:new Date()}});results.push({id:c.id,version:previous.version,action:'published'});}
    else results.push({id:c.id,version:previous.version,action:'unchanged'});
    continue;
   }
   const version=(previous?.version??0)+1,revisionId=c.id+':v'+version;
   const {targets,id,title,zh,topic,...payload}=next;
   await tx.storyRevision.create({data:{id:revisionId,chapterId:id,version,title,zh,topic,words:wordCount(storyText(c)),payload:payload as Prisma.InputJsonValue,publishedAt:publish?new Date():null}});
   for(const [position,t] of targets.entries()){
    const key=normalizeStoryTerm(t.text),e=t.evidence;
    const existing=await tx.lexeme.findUnique({where:{normalized:key}});
    const variants=t.forms.filter(x=>x!==key);
    if(existing){
     // Form edits affect shared lookups, so keep existing forms stable; use a new dictionary migration for intentional corrections.
     requireValue(stable([...existing.forms].sort())===stable([...variants].sort())||c.targets[position].forms===undefined,c.id+' 已存在词条词形不同，请先审核词典：'+key);
    }else await tx.lexeme.create({data:{normalized:key,text:t.text,forms:variants}});
    const senseId=JSON.stringify([key,t.meaning,e?.level??null,e?.sense??null,e?.source??null]);
    await tx.lexemeSense.upsert({where:{id:senseId},create:{id:senseId,lexemeKey:key,meaning:t.meaning,cefr:e?.level??null,evidence:e?.sense??null,source:e?.source??null},update:{}});
    await tx.storyRevisionTarget.create({data:{revisionId,position,senseId,surface:t.text,kind:t.kind}});
   }
   results.push({id:c.id,version,action:publish?'published':'draft'});
  }
  if(options.preview)throw new PreviewRollback(results);
  return results;
 },{isolationLevel:Prisma.TransactionIsolationLevel.Serializable,timeout:60000});}catch(e){if(options.preview&&e instanceof PreviewRollback)return e.results;throw e}
}
async function main(){
 config({path:resolve(__dirname,'../../../../../.env')});
 const [file,...flags]=process.argv.slice(2);
 requireValue(file&&flags.every(f=>f==='--publish'||f==='--preview')&&new Set(flags).size===flags.length,'用法：npm run story:import -- <JSON文件> [--preview] [--publish]');
 const db=new PrismaClient();
 try{
  const publish=flags.includes('--publish'),preview=flags.includes('--preview');
  const results=await importStoryBundle(db,JSON.parse(readFileSync(resolve(process.env.INIT_CWD||process.cwd(),file),'utf8')),publish,undefined,{preview,publishSavedOnly:publish});
  console.log(JSON.stringify(preview?{preview:true,results}:results,null,2));
 }
 finally{await db.$disconnect();}
}
if(require.main===module)void main().catch(e=>{console.error(e instanceof Error?e.message:e);process.exitCode=1});
