<script setup lang="ts">
import { computed, onMounted, onUnmounted, ref } from 'vue';
import StoryIllustration from './StoryIllustration.vue';
import StoryMedia from './StoryMedia.vue';
import type { StoryMediaContent } from './story-media';
import LearnerEvidencePanel from './LearnerEvidencePanel.vue';
import type { LearnerEvidence } from './learner-evidence';
import { adaptiveLabels, type AdaptivePlan } from './story-adaptive';
import { senseLabels, type SenseProgress } from './sense-progress';
type Level='A2'|'B1'|'B2';
type StudioTab='overview'|'edit'|'preview'|'dictionary'|'quality'|'assets'|'import';
type ChapterStatus='all'|'published'|'draft';
const studioGroups=[
 {title:'总览',items:[{id:'overview',label:'工作台'}]},
 {title:'内容资源',items:[{id:'dictionary',label:'词汇义项'},{id:'edit',label:'阅读与故事'},{id:'assets',label:'媒体素材'}]},
 {title:'生产与审核',items:[{id:'import',label:'内容导入'},{id:'quality',label:'质量审核'}]},
] as const satisfies readonly {title:string;items:readonly {id:StudioTab;label:string}[]}[];
type Revision={id:string;version:number;title:string;zh:string;words:number;createdAt:string;publishedAt:string|null};
type Identity={id:string;level:Level;index:number;volume:number;latest:Revision|null;published:Revision|null;revisionCount:number};
type Asset={key:string;kind:string;locator:string};
type Season={level:Level;title:string;summary:string;art:string;volumes:{id:number;title:string}[]};
type Catalog={seasons:Season[];assets:Asset[];chapters:Identity[]};
type Evidence={level:'A1'|Level;sense:string;source:string};
type Target={text:string;meaning:string;kind:'new'|'review';forms?:string[];evidence?:Evidence|null};
type Scene={art:string;caption:string;paragraphs:string[];media?:StoryMediaContent};
type Chapter={id:string;level:Level;index:number;volume:number;title:string;zh:string;topic:string;scenes:Scene[];targets:Target[];question:string;options:string[];correct:number;prompt:string;reference:string;choices:{label:string;effect:string;nextOpening:string}[];recalls:{from:number;choices:string[]}[]};
type Detail={chapter:Chapter;selected:{id:string;version:number;publishedAt:string|null};latestId:string|null;revisions:Revision[]};
type Bundle={format:1;seasons:Season[];assets:Asset[];chapters:Chapter[]};
type ProfileSource={id:string;title:string;version:string;sourceUrl:string;license:string;attribution:string;_count?:{entries:number}};
type ProfileAudit={total:number;atOrBelow:number;above:number;ambiguous:number;unlisted:number;matched:number;exact:number;inferred:number;posHints:number;lemmaExamples:{text:string;lemma:string;pos:string|null;count:number}[];available:boolean;top:{text:string;count:number;status:'above'|'ambiguous'|'unlisted';levels:string[];pos:string[];lemma:string|null;match:'exact'|'inferred'|'none';predictedPos:string|null}[];notice:string;sources:ProfileSource[]};
type Dictionary={normalized:string;text:string;forms:string[];profiles:{headword:string;pos:string;cefr:string;sourceId:string;rowNumber:number}[];senses:{id:string;meaning:string;cefr:string|null;evidence:string|null;source:string|null;reviewedAt:string|null;status:'reviewed'|'source-provided'|'ungraded';learning:SenseProgress;_count:{targets:number}}[];words:{id:string;text:string;meaning:string;part:string;mastery:string;banks:{bank:{id:string;name:string}}[]}[]};
type DictionaryPage={total:number;page:number;pageSize:number;banks:{id:string;name:string}[];profileSources:ProfileSource[];rows:Dictionary[]};
const connected=ref(false),busy=ref(false),error=ref(''),message=ref(''),catalog=ref<Catalog|null>(null),detail=ref<Detail|null>(null),chapter=ref<Chapter|null>(null),snapshot=ref(''),level=ref<Level>('A2'),search=ref(''),tab=ref<StudioTab>('overview'),importText=ref(''),dictionary=ref<Dictionary[]>([]),dictSearch=ref('');
const dictionaryPage=ref(1),dictionaryTotal=ref(0),dictionaryPageSize=ref(50),dictionaryBanks=ref<{id:string;name:string}[]>([]),dictBank=ref(''),dictLevel=ref(''),dictStatus=ref(''),dictProfileLevel=ref(''),profileSources=ref<ProfileSource[]>([]),profileAudit=ref<ProfileAudit|null>(null),profileSnapshot=ref(''),learnerAudit=ref<LearnerEvidence|null>(null);
const senseDraft=ref<{lexemeKey:string;text:string;meaning:string;cefr:string;evidence:string;source:string;confirmed:boolean}|null>(null);
const senseStatusLabels={reviewed:'人工确认来源','source-provided':'已有来源 · 待确认',ungraded:'待分级'};
function beginSense(w:Dictionary,s?:Dictionary['senses'][number]){
 if(senseDraft.value&&!window.confirm('放弃当前尚未保存的义项审核？'))return;
 senseDraft.value={lexemeKey:w.normalized,text:w.text,meaning:s?.meaning||w.words[0]?.meaning||'',cefr:s?.cefr||'',evidence:s?.evidence||'',source:s?.source||'',confirmed:false};
}
function saveSense(){
 const d=senseDraft.value;if(!d||!d.confirmed||!d.meaning.trim()||!d.cefr||!d.evidence.trim()||!d.source.trim())return;
 void run(async()=>{await api('/dictionary/sense',{lexemeKey:d.lexemeKey,meaning:d.meaning,cefr:d.cefr,evidence:d.evidence,source:d.source,confirmed:d.confirmed});senseDraft.value=null;await fetchDictionary();message.value='义项已保存，历史章节关联保持原版本。'});
}
type RewriteReport={profile:ProfileAudit;learner:LearnerEvidence|null;words:number};
type RewritePreview={chapter:Chapter;before:RewriteReport;after:RewriteReport;comparison:{metrics:{label:string;before:number;after:number;delta:number}[];assessment:'improved-indicators'|'review-worsened'|'no-demonstrated-improvement';notice:string};expectedLatest:string|null};
const rewriteDirection=ref(''),rewritePersonalize=ref(false),rewritePreview=ref<RewritePreview|null>(null),rewriteSnapshot=ref('');
const rewriteStale=computed(()=>rewriteSnapshot.value!==JSON.stringify(chapter.value));
function rewriteChapter(){
 const c=chapter.value,d=detail.value;if(!c||!d||busy.value)return;
 if(!window.confirm('将当前正文、练习和词表难度提示发送至所选模型；勾选个性化时还发送最多16项生词提示。生成改写预览会消耗模型额度，正文保持原样直到确认采用。继续？'))return;
 void run(async()=>{
  rewritePreview.value=null;const original=JSON.stringify(c);
  const result=await api<RewritePreview>('/rewrite',{chapter:c,provider:aiProvider.value,personalize:rewritePersonalize.value,expectedLatest:d.latestId,direction:rewriteDirection.value});
  rewritePreview.value=result;rewriteSnapshot.value=original;message.value='已生成改写预览，请比较两版正文与难度指标。';
 });
}
function adoptRewrite(){
 const result=rewritePreview.value;
 if(!result||rewriteStale.value||!detail.value||result.expectedLatest!==detail.value.latestId||busy.value)return;
 if(!window.confirm('采用改写后的段落？请先核对剧情事实、目标词义和理解题答案仍然正确。采用后仍需保存草稿与发布。'))return;
 chapter.value=result.chapter;profileAudit.value=result.after.profile;learnerAudit.value=result.after.learner;profileSnapshot.value=JSON.stringify(result.chapter);rewritePreview.value=null;message.value='已采用改写正文，尚未保存。';
}
type AiReport={words:number;targets:number;reviews:number;sourceChecked:number;candidateCount:number;previousChapters:number;distantReviewCandidates:number;distantReviews:number;adaptive:AdaptivePlan|null;profile:ProfileAudit;personalized:boolean;coverage:LearnerEvidence|null;notice:string};
const aiProvider=ref<'codex'|'api'>('codex'),aiTheme=ref(''),aiPersonalize=ref(false),aiReport=ref<AiReport|null>(null),aiGenerating=ref(false);
function generateChapter(){
 if(!allowLeave())return;
 if(!window.confirm('将使用所选模型生成原创章节。会发送近期剧情和候选词汇；勾选个性化时还会使用个人词库与学习记录计算候选词优先级。生成会消耗模型额度，结果仅供审核。继续？'))return;
 void run(async()=>{
  aiGenerating.value=true;aiReport.value=null;
  try{
   const result=await api<{chapter:Chapter;expectedLatest:null;report:AiReport}>('/generate',{level:level.value,provider:aiProvider.value,theme:aiTheme.value,personalize:aiPersonalize.value});
   const c=result.chapter;
   chapter.value=c;detail.value={chapter:c,selected:{id:'',version:0,publishedAt:null},latestId:result.expectedLatest,revisions:[]};snapshot.value='';aiReport.value=result.report;rewritePreview.value=null;profileAudit.value=result.report.profile;learnerAudit.value=result.report.coverage;profileSnapshot.value=JSON.stringify(c);tab.value='edit';message.value='生成完成，尚未写入数据库。请预览并审核，再保存为草稿。';
  }finally{aiGenerating.value=false}
 });
}
const dirty=computed(()=>!!chapter.value&&JSON.stringify(chapter.value)!==snapshot.value);
const volumeFilter=ref<number|null>(null),statusFilter=ref<ChapterStatus>('all');
const volumes=computed(()=>catalog.value?.seasons.find(s=>s.level===level.value)?.volumes||[]);
const visible=computed(()=>(catalog.value?.chapters||[]).filter(c=>c.level===level.value
 &&(volumeFilter.value===null||c.volume===volumeFilter.value)
 &&(statusFilter.value==='all'||(statusFilter.value==='draft'?!!c.latest&&!c.latest.publishedAt:!!c.published))
 &&[c.id,c.latest?.title,c.latest?.zh].join(' ').toLowerCase().includes(search.value.trim().toLowerCase()))
 .sort((a,b)=>a.index-b.index));
const studioSection=computed(()=>tab.value==='preview'?'edit':tab.value);
const levelMetrics=computed(()=>(['A2','B1','B2'] as const).map(l=>{
 const items=catalog.value?.chapters.filter(c=>c.level===l)||[];
 return {level:l,total:items.length,published:items.filter(c=>c.published).length,drafts:items.filter(c=>c.latest&&!c.latest.publishedAt).length};
}));
function browseChapters(l:Level,status:ChapterStatus='all'){
 if(l!==level.value){changeLevel(l);if(level.value!==l)return}
 search.value='';volumeFilter.value=null;statusFilter.value=status;changeTab('edit');
}
const words=computed(()=>chapter.value?.scenes.flatMap(s=>s.paragraphs).join(' ').match(/[A-Za-z]+(?:['’-][A-Za-z]+)*/g)?.length??0);
const limits={A2:[250,450,5,8],B1:[450,750,8,12],B2:[750,1200,10,15]};
const metrics=computed(()=>({chapters:catalog.value?.chapters.length??0,published:catalog.value?.chapters.filter(c=>c.published).length??0,drafts:catalog.value?.chapters.filter(c=>c.latest&&!c.latest.publishedAt).length??0}));
const isNew=computed(()=>detail.value?.latestId===null);
const canPublish=computed(()=>!!detail.value&&!isNew.value&&!dirty.value&&detail.value.selected.id===detail.value.latestId&&!detail.value.selected.publishedAt);
function allowLeave(){return !busy.value&&((!dirty.value&&!senseDraft.value)||window.confirm('放弃尚未保存的编辑？'))}
defineExpose({allowLeave});
function beforeUnload(e:BeforeUnloadEvent){if(dirty.value||senseDraft.value||busy.value){e.preventDefault();e.returnValue=''}}
async function api<T>(path:string,body?:unknown):Promise<T>{
 const r=await fetch('/api/cms/story'+path,{method:body===undefined?'GET':'POST',headers:{'Content-Type':'application/json','X-Lingo-Local-Studio':'1'},...(body===undefined?{}:{body:JSON.stringify(body)})});
 let data;try{data=await r.json()}catch{throw Error('内容服务不可用')}
 if(r.status===403){connected.value=false;catalog.value=null;chapter.value=null;detail.value=null;dictionary.value=[];senseDraft.value=null}
 if(!r.ok)throw Error(Array.isArray(data.message)?data.message.join('；'):data.message||'操作失败');
 return data;
}
async function run(fn:()=>Promise<void>){if(busy.value)return;busy.value=true;error.value='';message.value='';try{await fn()}catch(e){error.value=e instanceof Error?e.message:'操作失败'}finally{busy.value=false}}
async function refresh(){catalog.value=await api<Catalog>('')}
function connect(){void run(async()=>{await refresh();connected.value=true;tab.value='overview'})}

async function load(id:string,revision?:string){aiReport.value=null;profileAudit.value=null;learnerAudit.value=null;rewritePreview.value=null;detail.value=await api<Detail>('/chapter/'+encodeURIComponent(id)+(revision?'?revision='+encodeURIComponent(revision):''));chapter.value=detail.value.chapter;snapshot.value=JSON.stringify(chapter.value);tab.value='edit'}
function open(id:string,revision?:string){if(!allowLeave())return;void run(()=>load(id,revision))}
function changeLevel(l:Level){if(l===level.value||!allowLeave())return;aiReport.value=null;profileAudit.value=null;learnerAudit.value=null;rewritePreview.value=null;level.value=l;volumeFilter.value=null;chapter.value=null;detail.value=null;snapshot.value='';tab.value='edit'}
function newChapter(){
 if(!allowLeave())return;aiReport.value=null;
 const season=catalog.value?.seasons.find(s=>s.level===level.value);
 if(!season||!season.volumes.length){error.value='请先通过内容包导入创建故事卷。';return}
 const index=Math.max(-1,...(catalog.value?.chapters.filter(c=>c.level===level.value).map(c=>c.index)||[]))+1;
 const id=level.value.toLowerCase()+'-'+String(index+1).padStart(2,'0'),asset=catalog.value?.assets[0]?.key||'';
 const c:Chapter={id,level:level.value,index,volume:season.volumes[season.volumes.length-1].id,title:'',zh:'',topic:'',scenes:[{art:asset,caption:'',paragraphs:['']},{art:asset,caption:'',paragraphs:['']}],targets:[],question:'',options:['','',''],correct:0,prompt:'',reference:'',choices:[{label:'',effect:'',nextOpening:''},{label:'',effect:'',nextOpening:''}],recalls:[]};
 chapter.value=c;detail.value={chapter:c,selected:{id:'',version:0,publishedAt:null},latestId:null,revisions:[]};snapshot.value='';tab.value='edit';
}
function bundleFor(c:Chapter):Bundle{return {format:1,seasons:[],assets:catalog.value?.assets||[],chapters:[c]}}
function validate(){const c=chapter.value;if(!c)return;void run(async()=>{const result=await api<{notice:string;profile:ProfileAudit|null;learner:LearnerEvidence|null}>('/validate',bundleFor(c));profileAudit.value=result.profile;learnerAudit.value=result.learner;profileSnapshot.value=JSON.stringify(c);message.value=result.notice})}
function save(){const c=chapter.value,d=detail.value;if(!c||!d)return;void run(async()=>{await api('/save',{bundle:bundleFor(c),expectedLatest:{[c.id]:d.latestId}});await refresh();await load(c.id);message.value='草稿已保存；正式学习内容保持原版本。'})}
function publish(){const c=chapter.value,d=detail.value;if(!c||!d||!canPublish.value||!window.confirm('发布 '+c.id+' · V'+d.selected.version+'？已有学习记录保留原版本。'))return;void run(async()=>{await api('/chapter/'+encodeURIComponent(c.id)+'/publish',{revisionId:d.selected.id});await refresh();await load(c.id);message.value='已发布 V'+detail.value?.selected.version})}
function addTarget(){chapter.value?.targets.push({text:'',meaning:'',kind:'new',evidence:null})}
function setEvidence(t:Target,value:string){t.evidence=value?{level:value as Evidence['level'],sense:t.evidence?.sense||'',source:t.evidence?.source||''}:null}
function addScene(){chapter.value?.scenes.push({art:catalog.value?.assets[0]?.key||'',caption:'',paragraphs:['']})}
function setSceneMedia(scene:Scene,value:string){
 if(!value){delete scene.media;return}
 const type=value as StoryMediaContent['type'];
 scene.media={type,src:'',alt:scene.caption||''};
 if(type==='gif'||type==='video')scene.media.poster='';
}
type QualityReport={levels:{level:Level;chapters:number;words:number;targets:number;reviews:number;verifiedReviews:number;ungraded:number;listeningQuestions:number;flagged:number;gaps:{adjacent:number;twoToThree:number;fourOrMore:number;mean:number|null}}[];chapters:{id:string;title:string;zh:string;level:Level;index:number;revisionId:string;words:number;targets:number;reviews:number;verifiedReviews:number;ungraded:number;gaps:number[];listeningQuestions:number;averageSentenceWords:number;longestSentenceWords:number;issues:{kind:string;detail:string}[]}[];notice:string};
const quality=ref<QualityReport|null>(null),qualityLevel=ref<Level|'all'>('all'),qualityFilter=ref<'all'|'issues'|'ungraded'>('issues');
const qualityRows=computed(()=>quality.value?.chapters.filter(c=>(qualityLevel.value==='all'||c.level===qualityLevel.value)&&(qualityFilter.value==='all'||(qualityFilter.value==='issues'?c.issues.length>0:c.ungraded>0)))||[]);
const qualityLabels:Record<string,string>={'review-without-prior':'复现义项待修正','new-already-seen':'新词重复','target-absent':'目标词缺失',length:'篇幅异常','target-count':'目标数异常',sequence:'章节断档','recall-reference':'回顾引用异常','listening-evidence':'听力依据待核对','listening-structure':'听力题结构异常','missing-listening':'缺少听力','missing-role':'缺少角色任务','role-target':'角色提示待核对'};
type SenseAuditItem={senseId:string;text:string;meaning:string;lexemeKey:string;cefr:string|null;evidence:string|null;source:string|null;status:'ungraded'|'source-provided';occurrences:number;levels:string[];contexts:{chapterId:string;revisionId:string;level:string;excerpt:string}[];profiles:{headword:string;pos:string;cefr:string;rowNumber:number;source:{id:string;title:string;version:string;sourceUrl:string}}[];reviewedAlternatives:{id:string;meaning:string;cefr:string;source:string;evidence:string}[]};
type SenseAuditReport={items:SenseAuditItem[];total:number;ungraded:number;notice:string};
const senseAudit=ref<SenseAuditReport|null>(null),qualityView=ref<'chapters'|'senses'>('chapters'),senseQuery=ref(''),sensePage=ref(1);
const senseResults=computed(()=>senseAudit.value?.items.filter(i=>(qualityLevel.value==='all'||i.levels.includes(qualityLevel.value))&&[i.text,i.meaning].join(' ').toLowerCase().includes(senseQuery.value.trim().toLowerCase()))||[]);
const sensePageItems=computed(()=>senseResults.value.slice((sensePage.value-1)*15,sensePage.value*15));
function loadQuality(){void run(async()=>{quality.value=await api<QualityReport>('/quality');senseAudit.value=await api<SenseAuditReport>('/quality/senses');sensePage.value=1})}
function repairChapter(c:QualityReport['chapters'][number]){
 if(!allowLeave()||!window.confirm('将 '+c.id+' 中缺少前章完全一致义项的复现标签更正为新义项并发布新版本？正文、义项 ID、旧版本及已有练习保持原样。存在未发布草稿时将拒绝操作。'))return;
 void run(async()=>{const result=await api<{changed:unknown[];revisionId:string;action:string}>('/quality/repair',{chapterId:c.id,revisionId:c.revisionId,confirmed:true});quality.value=await api<QualityReport>('/quality');senseAudit.value=await api<SenseAuditReport>('/quality/senses');await refresh();message.value=result.changed.length?'已发布 '+result.revisionId+'，修正 '+result.changed.length+' 项复现标签。旧版本及学习记录保留。':'历史发布版本已有完全一致义项，未修改。'});
}
function reviewFromQueue(i:SenseAuditItem){
 if(!allowLeave())return;
 tab.value='dictionary';dictSearch.value=i.text;dictStatus.value='';dictLevel.value='';dictProfileLevel.value='';dictBank.value='';dictionaryPage.value=1;
 senseDraft.value={lexemeKey:i.lexemeKey,text:i.text,meaning:i.meaning,cefr:i.cefr||'',evidence:i.evidence||'',source:i.source||'',confirmed:false};
 void run(fetchDictionary);
}
function editQualityChapter(id:string){
 if(!allowLeave())return;
 const target=catalog.value?.chapters.find(c=>c.id===id);
 void run(async()=>{
  await load(id);
  if(target){level.value=target.level;volumeFilter.value=null;statusFilter.value='all';search.value=''}
 });
}
function changeTab(value:typeof tab.value){tab.value=value;if(value==='dictionary')loadDictionary();if(value==='quality')loadQuality()}
async function fetchDictionary(){
 const query=new URLSearchParams({q:dictSearch.value,bankId:dictBank.value,level:dictLevel.value,profileLevel:dictProfileLevel.value,status:dictStatus.value,page:String(dictionaryPage.value)});
 const result=await api<DictionaryPage>('/dictionary?'+query.toString());
 dictionary.value=result.rows;dictionaryTotal.value=result.total;dictionaryPageSize.value=result.pageSize;dictionaryBanks.value=result.banks;profileSources.value=result.profileSources;
}
function loadDictionary(reset=true){if(reset)dictionaryPage.value=1;void run(fetchDictionary)}
function dictionaryNavigate(delta:number){dictionaryPage.value=Math.max(1,dictionaryPage.value+delta);loadDictionary(false)}
function readImport(event:Event){const input=event.target as HTMLInputElement;const file=input.files?.[0];if(!file)return;if(file.size>5*1024*1024){error.value='文件超过 5 MB';return}void run(async()=>{importText.value=await file.text()});input.value=''}
function validateImport(){void run(async()=>{const b=JSON.parse(importText.value);const result=await api<{notice:string;chapters:number;targets:number}>('/validate',b);message.value=result.chapters+' 章 · '+result.targets+' 项词汇。'+result.notice})}
function saveImport(){if(!allowLeave())return;void run(async()=>{const bundle=JSON.parse(importText.value) as Bundle;await api('/validate',bundle);const expectedLatest=Object.fromEntries(bundle.chapters.map(c=>[c.id,catalog.value?.chapters.find(x=>x.id===c.id)?.latest?.id??null]));if(!window.confirm('将 '+bundle.chapters.length+' 章导入为草稿？'))return;await api('/save',{bundle,expectedLatest});await refresh();detail.value=null;chapter.value=null;snapshot.value='';message.value='内容包已导入。请在章节列表逐章审核和发布。'})}
function downloadChapter(){if(!chapter.value)return;const blob=new Blob([JSON.stringify(bundleFor(chapter.value),null,2)],{type:'application/json'});const url=URL.createObjectURL(blob);const a=document.createElement('a');a.href=url;a.download=chapter.value.id+'.json';a.click();URL.revokeObjectURL(url)}
onMounted(()=>{window.addEventListener('beforeunload',beforeUnload);connect()});
onUnmounted(()=>window.removeEventListener('beforeunload',beforeUnload));
</script>
<template>
<main class="cms">
 <header class="studio-header"><div><p class="eyebrow">LINGOLIFE · CONTENT STUDIO</p><h1>内容管理台</h1><p>组织学习资源、生产内容与审核发布版本。</p></div><button v-if="connected" class="quiet" :disabled="busy" @click="run(refresh)">刷新目录</button></header>
 <p v-if="error" class="notice error" role="alert">{{error}}</p><p v-if="message" class="notice" role="status">{{message}}</p>
 <section v-if="!connected" class="panel login"><p class="sub">{{busy?'正在打开内容工作台…':'工作台暂时无法连接，请检查本地服务。'}}</p><button v-if="!busy" class="quiet" @click="connect">重试</button></section>
 <template v-else>
 <nav class="studio-nav" aria-label="内容管理导航">
  <div v-for="group in studioGroups" :key="group.title" class="studio-nav-group">
   <span>{{group.title}}</span>
   <div class="studio-nav-items"><button v-for="item in group.items" :key="item.id" type="button" class="quiet" :class="{active:studioSection===item.id}" :aria-current="studioSection===item.id?'page':undefined" :disabled="busy" @click="changeTab(item.id)">{{item.label}}</button></div>
  </div>
 </nav>
 <p v-if="(dirty&&studioSection!=='edit')||(senseDraft&&studioSection!=='dictionary')" class="studio-draft-note" role="status">有未保存的编辑，切换管理模块时会保留当前编辑状态。<button v-if="dirty&&studioSection!=='edit'" class="quiet" :disabled="busy" @click="changeTab('edit')">返回章节草稿</button><button v-if="senseDraft&&studioSection!=='dictionary'" class="quiet" :disabled="busy" @click="changeTab('dictionary')">返回义项审核</button></p>
 <section v-if="tab==='overview'" class="studio-overview">
  <div class="cms-metrics">
   <div class="panel"><small>故事章节</small><h2>{{metrics.chapters}}</h2></div>
   <div class="panel"><small>已有发布版本</small><h2>{{metrics.published}}</h2></div>
   <div class="panel"><small>最新版本待发布</small><h2>{{metrics.drafts}}</h2></div>
  </div>
  <div class="panel studio-overview-panel">
   <div class="section-title"><div><h2>故事内容进度</h2><p class="sub">按当前已支持的故事等级查看；已发布章节也可以拥有待发布的新草稿。</p></div><button class="quiet" :disabled="busy" @click="changeTab('edit')">章节目录</button></div>
   <div class="studio-level-grid"><article v-for="item in levelMetrics" :key="item.level" class="studio-level"><div class="section-title"><strong>{{item.level}}</strong><span class="sub">{{item.total}} 章</span></div><div class="studio-progress" role="progressbar" :aria-label="item.level+' 已发布章节'" :aria-valuenow="item.published" :aria-valuemax="Math.max(1,item.total)"><span :style="{width:(item.total?item.published/item.total*100:0)+'%'}"></span></div><p class="sub">{{item.published}} 已发布 · {{item.drafts}} 待发布</p><div class="row"><button class="quiet" :disabled="busy" @click="browseChapters(item.level)">查看章节</button><button v-if="item.drafts" class="quiet" :disabled="busy" @click="browseChapters(item.level,'draft')">处理草稿</button></div></article></div>
  </div>
  <div class="panel studio-overview-panel"><h2>内容管理</h2><div class="studio-resource-grid">
   <button class="studio-resource quiet" :disabled="busy" @click="changeTab('dictionary')"><strong>词汇义项</strong><span>共享词条、词性、CEFR 来源及义项审核</span></button>
   <button class="studio-resource quiet" :disabled="busy" @click="changeTab('edit')"><strong>阅读与故事</strong><span>章节编辑、AI 生成、预览与版本发布</span></button>
   <button class="studio-resource quiet" :disabled="busy" @click="changeTab('assets')"><strong>媒体素材</strong><span>{{catalog?.assets.length??0}} 个已注册素材</span></button>
   <button class="studio-resource quiet" :disabled="busy" @click="changeTab('import')"><strong>内容导入</strong><span>JSON 故事内容包、校验与批量草稿</span></button>
   <button class="studio-resource quiet" :disabled="busy" @click="changeTab('quality')"><strong>质量审核</strong><span>章节结构、复现问题和义项证据</span></button>
  </div></div>
  <div class="panel studio-overview-panel"><h2>关联学习模块</h2><p class="sub">以下入口使用现有学习端功能，独立管理界面将在后续扩展。</p><div class="studio-resource-grid">
   <RouterLink class="studio-resource" :to="{name:'banks'}"><strong>目标词库</strong><span>查看和维护现有目标词库</span></RouterLink>
   <RouterLink class="studio-resource" :to="{name:'words'}"><strong>个人词汇与建卡</strong><span>进入当前词汇学习和建卡工具</span></RouterLink>
   <RouterLink class="studio-resource" :to="{name:'breadth'}"><strong>万词速览</strong><span>进入词汇广度训练</span></RouterLink>
   <RouterLink class="studio-resource" :to="{name:'practice'}"><strong>练习中心</strong><span>查看现有训练模块</span></RouterLink>
  </div></div>
 </section>
 <details v-if="tab==='edit'||tab==='preview'" class="panel ai-author" :open="aiGenerating||!!aiReport"><summary>AI 内容生成 <span class="sub">· {{level}} 下一章草稿</span></summary><p class="sub">按 {{level}} 难度延续已发布故事。生成下一章到编辑器，人工审核后才保存。</p><div class="fields"><label>生成模型<select v-model="aiProvider" :disabled="busy"><option value="codex">本地 Codex CLI</option><option value="api">已配置的第三方 API</option></select></label><label>章节主题 / 情节方向<input v-model="aiTheme" :disabled="busy" maxlength="500" placeholder="例如：职业面试、朋友关系、日常生活"></label></div><label class="personalize"><input v-model="aiPersonalize" type="checkbox" :disabled="busy"> 使用个人词库与同等级学习反馈调整候选词及生成难度（可选）</label><p class="sub">只生成一章，使用两个近期已发布章节的剧情和历史词汇。不发送个人英文作答、身份或 API 密钥。模型输出未经完整 CEFR 审核。</p><button :disabled="busy" @click="generateChapter">{{aiGenerating?'模型生成中…':'生成下一章草稿候选'}}</button><p v-if="aiReport" class="sub">生成时校验：{{aiReport.words}} 词 · {{aiReport.targets}} 项目标词 · {{aiReport.reviews}} 项跨章复现（{{aiReport.distantReviews}} 项距上次至少4章） · {{aiReport.sourceChecked}} 项已有词典依据。{{aiReport.notice}}</p><div v-if="aiReport?.adaptive" class="edit-block"><strong>{{adaptiveLabels[aiReport.adaptive.mode]}}</strong><p class="sub">建议篇幅 {{aiReport.adaptive.wordRange.join('–')}} 词 · 目标词 {{aiReport.adaptive.targetRange.join('–')}} 项</p><p v-for="reason in aiReport.adaptive.reasons" :key="reason" class="sub">{{reason}}</p><p class="sub">本次建议为生成目标，实际结果仍按原等级规则校验。</p></div><p v-if="aiReport?.coverage" class="sub">本次词汇记录覆盖 {{aiReport.coverage.recordedPercent}}%，有认识记录 {{aiReport.coverage.recognizedPercent}}%，标记生词 {{aiReport.coverage.newPercent}}%，未评估 {{aiReport.coverage.unassessedPercent}}%。该数据不代表实际掌握率。</p></details>
 <div v-if="tab==='edit'||tab==='preview'" class="cms-layout">
 <aside class="panel chapter-list"><div class="section-title"><h2>章节目录</h2><button class="quiet" :disabled="busy" @click="newChapter">新建</button></div><div class="row"><button v-for="l in (['A2','B1','B2'] as const)" :key="l" class="quiet" :class="{active:level===l}" :disabled="busy" @click="changeLevel(l)">{{l}}</button></div><input v-model="search" placeholder="搜索章节" aria-label="搜索章节"><div class="studio-chapter-filters"><select v-model="volumeFilter" aria-label="按卷筛选"><option :value="null">全部卷</option><option v-for="v in volumes" :key="v.id" :value="v.id">{{v.title}}</option></select><select v-model="statusFilter" aria-label="发布状态"><option value="all">全部状态</option><option value="published">已有发布版本</option><option value="draft">最新版本待发布</option></select></div><p class="sub">匹配 {{visible.length}} 章</p><div v-for="c in visible" :key="c.id"><button class="chapter-item" :class="{selected:chapter?.id===c.id}" :disabled="busy" @click="open(c.id)"><small>{{c.id}} · 第 {{c.volume}} 卷</small><strong>{{c.latest?.title||c.id}}</strong><small>{{c.latest?.zh}} · {{c.latest?'V'+c.latest.version:'无版本'}} · {{c.latest?.publishedAt?'已发布':c.latest?'待发布':'未保存'}}</small></button></div><p v-if="!visible.length" class="sub">没有匹配章节。</p></aside>
 <section v-if="!chapter||!detail" class="panel"><h2>选择章节开始编辑</h2><p class="sub">新章节可以通过批量导入创建。历史版本可以查看或另存为新草稿。</p></section>
 <article v-else class="cms-editor" :aria-busy="busy">
 <section class="panel"><div class="section-title"><div><h2>{{chapter.title}}</h2><p class="sub">{{chapter.id}} · {{isNew?'新章节':('V'+detail.selected.version)}} · {{detail.selected.publishedAt?'已发布':'草稿'}} · {{dirty?'有未保存修改':'已同步'}}</p></div><div class="row"><button class="quiet" :class="{active:tab==='edit'}" :disabled="busy" @click="changeTab('edit')">编辑</button><button class="quiet" :class="{active:tab==='preview'}" :disabled="busy" @click="changeTab('preview')">阅读预览</button><button class="quiet" @click="downloadChapter">导出 JSON</button></div></div><div class="row"><label v-if="!isNew">版本 <select :value="detail.selected.id" :disabled="busy" @change="open(chapter.id,($event.target as HTMLSelectElement).value)"><option v-for="r in detail.revisions" :key="r.id" :value="r.id">V{{r.version}} · {{r.publishedAt?'已发布':'草稿'}}</option></select></label><button class="quiet" :disabled="busy" @click="validate">校验</button><button :disabled="busy||!dirty" @click="save">保存新草稿</button><button :disabled="busy||!canPublish" @click="publish">发布当前草稿</button></div><p class="sub">正文 {{words}} 词（{{limits[chapter.level][0]}}–{{limits[chapter.level][1]}}），目标词 {{chapter.targets.length}} 项（{{limits[chapter.level][2]}}–{{limits[chapter.level][3]}}）。发布不会改写历史版本。</p></section><section class="panel"><h2>AI 难度改写</h2><p class="sub">依据词表扫描优化正文表达。固定章节、目标词、题目及答案、场景素材与剧情分支。每次生成一个候选，不自动写入数据库。</p><label>改写方向（可选）<input v-model="rewriteDirection" maxlength="500" :disabled="busy" placeholder="例如：简化长句，保留自然的对话"/></label><label class="personalize"><input type="checkbox" v-model="rewritePersonalize" :disabled="busy"> 使用个人生词记录辅助改写</label><button :disabled="busy" @click="rewriteChapter">生成改写预览（{{aiProvider==='codex'?'Codex CLI':'API'}}）</button><div v-if="rewritePreview" class="edit-block"><h3>复检与对比</h3><p v-if="rewriteStale" class="sub">当前章节已修改，请重新生成改写预览。</p><p>{{rewritePreview.comparison.assessment==='improved-indicators'?'观测指标改善':rewritePreview.comparison.assessment==='review-worsened'?'部分观测指标变差，请谨慎审核':'尚无明确指标改善'}}</p><table class="rewrite-table"><thead><tr><th>指标</th><th>改写前</th><th>改写后</th><th>变化</th></tr></thead><tbody><tr v-for="m in rewritePreview.comparison.metrics" :key="m.label"><td>{{m.label}}</td><td>{{m.before}}</td><td>{{m.after}}</td><td>{{m.delta>0?'+':''}}{{m.delta}}</td></tr></tbody></table><p class="sub">{{rewritePreview.comparison.notice}}</p><details v-for="(scene,i) in rewritePreview.chapter.scenes" :key="i"><summary>场景 {{i+1}} · 正文对照</summary><div class="rewrite-columns"><div><h4>原文</h4><p v-for="(p,j) in chapter.scenes[i]?.paragraphs||[]" :key="j" lang="en">{{p}}</p></div><div><h4>改写</h4><p v-for="(p,j) in scene.paragraphs" :key="j" lang="en">{{p}}</p></div></div></details><div class="row"><button :disabled="busy||rewriteStale" @click="adoptRewrite">采用改写</button><button class="quiet" :disabled="busy" @click="rewritePreview=null">放弃候选</button></div></div></section><section v-if="profileAudit" class="panel"><h2>词表难度扫描</h2><p v-if="profileSnapshot!==JSON.stringify(chapter)" class="sub">正文或字段已修改，请重新校验更新扫描。</p><p v-if="!profileAudit.available" class="sub">词表尚未导入。运行 npm run profile:import 后重新校验。</p><template v-else><p class="sub">词次 {{profileAudit.total}} · 精确匹配 {{profileAudit.exact}} · 推断原形匹配 {{profileAudit.inferred}} · 有词性提示 {{profileAudit.posHints}}</p><div class="profile-summary"><div>等级范围内 <strong>{{profileAudit.atOrBelow}}</strong></div><div>所有收录等级偏高 <strong>{{profileAudit.above}}</strong></div><div>跨级待判断 <strong>{{profileAudit.ambiguous}}</strong></div><div>未收录 <strong>{{profileAudit.unlisted}}</strong></div></div><p class="sub">{{profileAudit.notice}}</p><details v-if="profileAudit.lemmaExamples.length"><summary>词形还原示例</summary><p v-for="w in profileAudit.lemmaExamples" :key="w.text+w.lemma+w.pos" class="sub">{{w.text}} → {{w.lemma}} · {{w.pos}} · {{w.count}} 次（推断）</p></details><div v-for="(w,i) in profileAudit.top" :key="i" class="row"><strong>{{w.text}}<template v-if="w.lemma"> → {{w.lemma}}</template></strong><span class="sub">{{w.count}} 次 · {{w.status==='above'?'词表等级偏高':w.status==='ambiguous'?'跨级待判断':'未收录'}} · {{w.levels.join('/')}} {{w.pos.join('/') }} · {{w.match==='inferred'?'推断':w.match==='exact'?'精确':'未匹配'}}</span></div></template></section><section v-if="learnerAudit" class="panel"><h2>个人阅读难度分析</h2><p v-if="profileSnapshot!==JSON.stringify(chapter)" class="sub">内容已编辑，重新校验以更新报告。</p><LearnerEvidencePanel :evidence="learnerAudit"/></section>
 <template v-if="tab==='preview'"><section class="panel preview"><h2>{{chapter.title}}</h2><p>{{chapter.zh}}</p><div v-for="(s,i) in chapter.scenes" :key="i"><StoryMedia v-if="s.media?.src" :media="s.media" :caption="s.caption"/><StoryIllustration v-else :art="catalog?.assets.find(a=>a.key===s.art)?.locator||s.art" :caption="s.caption"/><p v-for="(p,j) in s.paragraphs" :key="j" lang="en">{{p}}</p></div><h3>理解题</h3><p>{{chapter.question}}</p><p v-for="(o,i) in chapter.options" :key="i">{{i===chapter.correct?'✓ ':''}}{{o}}</p><h3>参考表达</h3><p>{{chapter.reference}}</p></section></template>
 <template v-else>
 <fieldset class="editor-fields" :disabled="busy">
 <section class="panel"><h2>基本信息</h2><label v-if="isNew">所属卷<select v-model.number="chapter.volume"><option v-for="v in catalog?.seasons.find(s=>s.level===chapter?.level)?.volumes||[]" :key="v.id" :value="v.id">{{v.title}}</option></select></label><div class="fields"><label>英文标题<input v-model="chapter.title"></label><label>中文标题<input v-model="chapter.zh"></label></div><label>学习主题<input v-model="chapter.topic"></label></section>
 <section class="panel"><div class="section-title"><h2>场景与正文</h2><button class="quiet" @click="addScene">添加场景</button></div><div v-for="(s,i) in chapter.scenes" :key="i" class="edit-block"><div class="section-title"><h3>场景 {{i+1}}</h3><button class="quiet" @click="chapter.scenes.splice(i,1)">移除</button></div><div class="fields"><label>插画资源<select v-model="s.art"><option v-for="a in catalog?.assets||[]" :key="a.key" :value="a.key">{{a.key}}</option></select></label><label>插画说明<input v-model="s.caption"></label><label>媒体呈现<select :value="s.media?.type||''" @change="setSceneMedia(s,($event.target as HTMLSelectElement).value)"><option value="">内置插画</option><option value="image">静态图片</option><option value="gif">GIF 动图</option><option value="video">短视频</option></select></label></div><div v-if="s.media" class="fields"><label>媒体文件路径<input v-model="s.media.src" maxlength="300" placeholder="/media/story/a2/a2-01/scene-1.gif"></label><label v-if="s.media.type!=='image'">静态封面路径<input v-model="s.media.poster" maxlength="300" placeholder="/media/story/a2/a2-01/scene-1-poster.webp"></label><label>替代文本<input v-model="s.media.alt" maxlength="200" placeholder="Describe this scene for screen readers"></label></div><p v-if="s.media" class="sub">媒体文件先放入 apps/web/public/media/story/。GIF 与视频必须提供静态封面；视频静音循环，开启减少动态效果时显示封面。</p><label>段落（每个空行分隔一段）<textarea :value="s.paragraphs.join('\n\n')" rows="9" @change="s.paragraphs=($event.target as HTMLTextAreaElement).value.split(/\n\s*\n/).map(p=>p.trim()).filter(Boolean)"></textarea></label></div></section>
 <section class="panel"><div class="section-title"><h2>目标词汇与义项</h2><button class="quiet" @click="addTarget">添加目标词</button></div><div v-for="(t,i) in chapter.targets" :key="i" class="edit-block"><div class="fields"><label>词汇<input v-model="t.text" @change="t.forms=undefined"></label><label>具体释义<input v-model="t.meaning"></label><label>学习用途<select v-model="t.kind"><option value="new">本章引入</option><option value="review">跨章复现</option></select></label><label>CEFR 义项等级<select :value="t.evidence?.level||''" @change="setEvidence(t,($event.target as HTMLSelectElement).value)"><option value="">待核查</option><option v-for="l in ['A1','A2','B1','B2']" :key="l">{{l}}</option></select></label></div><template v-if="t.evidence"><label>义项说明<input v-model="t.evidence.sense"></label><label>出处 URL<input v-model="t.evidence.source" type="url"></label></template><p v-if="t.forms?.length" class="sub">已关联词形：{{t.forms.join(' · ')}}</p><button class="quiet" @click="chapter.targets.splice(i,1)">移除词汇</button></div></section>
 <section class="panel"><h2>理解题与表达练习</h2><label>题目<textarea v-model="chapter.question" rows="2"></textarea></label><div v-for="(_,i) in chapter.options" :key="i" class="option-field"><input type="radio" v-model="chapter.correct" :value="i" :aria-label="'选项 '+(i+1)+' 为正确答案'"><input v-model="chapter.options[i]" :aria-label="'选项 '+(i+1)"></div><label>表达任务<textarea v-model="chapter.prompt" rows="3"></textarea></label><label>参考答案<textarea v-model="chapter.reference" rows="5"></textarea></label></section>
 <section class="panel"><h2>剧情选择</h2><div v-for="(c,i) in chapter.choices" :key="i" class="edit-block"><h3>选项 {{i+1}}</h3><label>选项文字<input v-model="c.label"></label><label>选择结果<textarea v-model="c.effect" rows="2"></textarea></label><label>下一章开头<textarea v-model="c.nextOpening" rows="3"></textarea></label></div><h3>历史回顾规则</h3><p class="sub">从此前章节的选择触发对应文字。</p><button v-if="chapter.index>0" class="quiet" @click="chapter.recalls.push({from:0,choices:['','']})">添加回顾</button><div v-for="(r,i) in chapter.recalls" :key="i" class="edit-block"><label>来源章节<select v-model.number="r.from"><option v-for="n in chapter.index" :key="n" :value="n-1">第 {{n}} 章</option></select></label><label>选择一<textarea v-model="r.choices[0]" rows="2"></textarea></label><label>选择二<textarea v-model="r.choices[1]" rows="2"></textarea></label><button class="quiet" @click="chapter.recalls.splice(i,1)">移除回顾规则</button></div></section>
 </fieldset>
 </template>
 </article>
 </div>
 <section v-else-if="tab==='dictionary'" class="panel"><h2>统一词汇义项工作台</h2><p class="sub">雅思、考研和其他个人词库按共享词条关联。个人释义、掌握星级与词典义项分开管理；按具体语境审核等级，未核对来源的词不会自动标记 CEFR。</p>
<form class="row dictionary-filters" @submit.prevent="loadDictionary()"><input v-model="dictSearch" placeholder="英文词汇或中文释义" aria-label="搜索词汇"><select v-model="dictBank" :disabled="busy" aria-label="目标词库" @change="loadDictionary()"><option value="">全部词库及故事词</option><option v-for="b in dictionaryBanks" :key="b.id" :value="b.id">{{b.name}}</option></select><select v-model="dictStatus" :disabled="busy" aria-label="审核状态" @change="loadDictionary()"><option value="">所有审核状态</option><option value="ungraded">待分级</option><option value="source-provided">已有来源待确认</option><option value="reviewed">人工确认来源</option></select><select v-model="dictProfileLevel" :disabled="busy" aria-label="词表等级" @change="loadDictionary()"><option value="">全部词表等级</option><option v-for="l in ['A1','A2','B1','B2','C1','C2']" :key="l">{{l}}</option></select><select v-model="dictLevel" :disabled="busy" aria-label="义项等级" @change="loadDictionary()"><option value="">全部等级</option><option v-for="l in ['A1','A2','B1','B2','C1','C2']" :key="l">{{l}}</option></select><button :disabled="busy">搜索</button></form>
<p class="sub">共 {{dictionaryTotal}} 个匹配词条 · 第 {{dictionaryPage}} 页；词表等级和已审核义项等级分别筛选。</p><details class="edit-block"><summary>外部分级数据及许可</summary><p v-if="!profileSources.length" class="sub">尚未导入外部词表，运行 npm run profile:import。</p><div v-for="source in profileSources" :key="source.id"><p><a :href="source.sourceUrl" target="_blank" rel="noopener noreferrer">{{source.title}} v{{source.version}}</a> · {{source._count?.entries}} 条</p><p class="sub">{{source.license}}</p><p class="sub">{{source.attribution}}</p></div></details>
<section v-if="senseDraft" class="edit-block sense-editor"><h3>{{senseDraft.text}} · 审核义项</h3><div class="fields"><label>具体中文释义<input v-model="senseDraft.meaning" :disabled="busy"></label><label>CEFR 等级<select v-model="senseDraft.cefr" :disabled="busy"><option value="">请选择</option><option v-for="l in ['A1','A2','B1','B2','C1','C2']" :key="l">{{l}}</option></select></label><label>具体义项与词性说明<textarea v-model="senseDraft.evidence" rows="3" :disabled="busy"></textarea></label><label>词典出处 URL<input v-model="senseDraft.source" type="url" :disabled="busy"></label></div><label class="personalize"><input v-model="senseDraft.confirmed" type="checkbox" :disabled="busy"> 已人工核对该具体义项、等级及出处</label><p class="sub">修改释义或等级会新增义项；原故事版本继续引用旧记录。</p><div class="row"><button :disabled="busy||!senseDraft.confirmed||!senseDraft.meaning.trim()||!senseDraft.cefr||!senseDraft.evidence.trim()||!senseDraft.source.trim()" @click="saveSense">保存审核义项</button><button class="quiet" :disabled="busy" @click="senseDraft=null">取消</button></div></section>
<div v-for="w in dictionary" :key="w.normalized" class="edit-block"><div class="section-title"><h3>{{w.text}}</h3><button class="quiet" :disabled="busy" @click="beginSense(w)">新增义项</button></div><p v-if="w.forms.length" class="sub">词形：{{w.forms.join(' · ')}}</p><div v-if="w.profiles.length" class="profile-rows"><strong>词表参考（词条与词性）</strong><p v-for="p in w.profiles" :key="p.sourceId+':'+p.rowNumber" class="sub">{{p.headword}} · {{p.pos||'词性未标注'}} · {{p.cefr}} · {{p.sourceId}}</p><p class="sub">上述等级供核查义项参考，尚未赋给任何具体释义。</p></div><div v-for="personal in w.words" :key="personal.id" class="sub">个人词库：{{personal.banks.map(b=>b.bank.name).join('、')||'未分组'}} · {{personal.meaning||'暂无个人释义'}} · {{({NEW:'½ 星 · 生词',PASSIVE:'1 星 · 能理解',LEARNING:'2 星 · 正在运用',ACTIVE:'3 星 · 主动使用'} as Record<string,string>)[personal.mastery]||personal.mastery}}</div><p v-if="!w.senses.length" class="sub">待分级 · 尚无独立词典义项</p><div v-for="sense in w.senses" :key="sense.id" class="sense"><div class="section-title"><strong>{{sense.meaning}}</strong><button class="quiet" :disabled="busy" @click="beginSense(w,sense)">审核 / 新建版本</button></div><p class="sub">{{sense.cefr||'待核查'}} · {{senseStatusLabels[sense.status]}} · {{sense._count.targets}} 个故事版本关联</p><p class="sub">跨等级义项反馈：{{senseLabels[sense.learning.status]}} · {{sense.learning.contexts}} 个章节语境 · 自评记得 {{sense.learning.known}} / 遗漏 {{sense.learning.missed}}</p><p v-if="sense.evidence" class="sub">{{sense.evidence}}</p><a v-if="sense.source" :href="sense.source" target="_blank" rel="noopener noreferrer">义项来源</a></div></div><p v-if="!dictionary.length" class="sub">没有匹配词条。</p><div class="row"><button class="quiet" :disabled="busy||dictionaryPage<=1" @click="dictionaryNavigate(-1)">上一页</button><button class="quiet" :disabled="busy||dictionaryPage*dictionaryPageSize>=dictionaryTotal" @click="dictionaryNavigate(1)">下一页</button></div></section>
 <section v-else-if="tab==='quality'" class="panel quality-panel"><div class="section-title"><div><h2>课程质量审查</h2><p class="sub">按最新发布章节检查结构与证据，保留历史版本。逐章审核表达自然度和语义。</p></div><button class="quiet" :disabled="busy" @click="loadQuality">重新扫描</button></div>
 <template v-if="quality"><div class="row"><button class="quiet" :class="{active:qualityView==='chapters'}" @click="qualityView='chapters'">章节问题</button><button class="quiet" :class="{active:qualityView==='senses'}" @click="qualityView='senses'">义项审核队列 · {{senseAudit?.total??0}}</button></div><div v-if="qualityView==='senses'&&senseAudit"><p class="sub">{{senseAudit.notice}}</p><p>{{senseAudit.total}} 个待人工核对义项 · {{senseAudit.ungraded}} 个缺少完整等级来源</p><div class="row"><input v-model="senseQuery" @input="sensePage=1" placeholder="搜索词或释义"><select v-model="qualityLevel" @change="sensePage=1"><option value="all">全部等级</option><option v-for="l in ['A2','B1','B2']" :key="l" :value="l">{{l}}</option></select></div><article v-for="i in sensePageItems" :key="i.senseId" class="quality-card"><div class="section-title"><div><strong>{{i.text}} · {{i.meaning}}</strong><p class="sub">{{i.status==='ungraded'?'待分级':'已有来源待核对'}} · {{i.occurrences}} 次章节关联</p></div><button class="quiet" :disabled="busy" @click="reviewFromQueue(i)">人工审核</button></div><details><summary>语境与词表线索</summary><div v-for="c in i.contexts" :key="c.revisionId"><small>{{c.chapterId}} · {{c.level}}</small><p lang="en">{{c.excerpt}}</p></div><p v-if="!i.profiles.length" class="sub">暂无精确词头匹配；可在词典中核查。</p><p v-for="p in i.profiles" :key="p.source.id+':'+p.rowNumber" class="sub">{{p.headword}} · {{p.pos}} · {{p.cefr}} · <a :href="p.source.sourceUrl" target="_blank" rel="noopener noreferrer">{{p.source.title}} {{p.source.version}}</a>（词头参考）</p><p v-for="a in i.reviewedAlternatives" :key="a.id" class="sub">已审核候选：{{a.cefr}} · {{a.meaning}} · {{a.evidence}}（需编辑版本后采用）</p></details></article><p v-if="!senseResults.length" class="sub">暂无符合条件的义项。</p><div class="row"><button class="quiet" :disabled="sensePage<=1" @click="sensePage--">上一页</button><span>{{sensePage}} / {{Math.max(1,Math.ceil(senseResults.length/15))}}</span><button class="quiet" :disabled="sensePage*15>=senseResults.length" @click="sensePage++">下一页</button></div></div><template v-else><div class="quality-grid"><article v-for="l in quality.levels" :key="l.level" class="quality-card"><h3>{{l.level}} · {{l.chapters}} 章</h3><p>{{l.words.toLocaleString()}} 词 · {{l.targets}} 项目标词</p><p>精确复现 {{l.verifiedReviews}} / {{l.reviews}} · 待分级 {{l.ungraded}} 项</p><p>复现间隔：相邻 {{l.gaps.adjacent}} · 2–3章 {{l.gaps.twoToThree}} · 4章以上 {{l.gaps.fourOrMore}}</p><p>平均 {{l.gaps.mean??'—'}} 章 · 听力 {{l.listeningQuestions}} 题 · {{l.flagged}} 章有待核查项</p></article></div><p class="sub">{{quality.notice}}</p><div class="row"><label>等级 <select v-model="qualityLevel"><option value="all">全部</option><option v-for="l in ['A2','B1','B2']" :key="l" :value="l">{{l}}</option></select></label><label>筛选 <select v-model="qualityFilter"><option value="issues">待核查章节</option><option value="ungraded">有待分级义项</option><option value="all">全部章节</option></select></label></div>
 <article v-for="c in qualityRows" :key="c.id" class="quality-card"><div class="section-title"><div><strong>{{c.id}} · {{c.title}}</strong><p class="sub">{{c.zh}} · {{c.revisionId}}</p></div><button class="quiet" :disabled="busy" @click="editQualityChapter(c.id)">进入章节编辑</button><button v-if="c.issues.some(i=>i.kind==='review-without-prior')" class="quiet" :disabled="busy" @click="repairChapter(c)">更正复现标签并发布</button></div><p>{{c.words}} 词 · 近似平均句长 {{c.averageSentenceWords}} 词 · 最长 {{c.longestSentenceWords}} 词 · 复现 {{c.verifiedReviews}} / {{c.reviews}} · 待分级 {{c.ungraded}} · 听力 {{c.listeningQuestions}} 题</p><p v-for="(issue,i) in c.issues" :key="i" class="sub"><strong>{{qualityLabels[issue.kind]||issue.kind}}</strong>：{{issue.detail}}</p><p v-if="!c.issues.length" class="sub">本次结构扫描未发现异常；仍需人工审核。</p></article><p v-if="!qualityRows.length" class="sub">暂无符合筛选条件的章节。</p></template></template><p v-else class="sub">{{busy?'正在扫描课程…':'尚未读取质检报告。'}}</p></section>
 <section v-else-if="tab==='assets'" class="panel"><h2>素材库</h2><p class="sub">已注册的内置 SVG 场景。GIF、图片与短视频文件放入 apps/web/public/media/story/，再从章节编辑器填写路径；媒体引用随章节版本保存。</p><div class="asset-grid"><div v-for="a in catalog?.assets||[]" :key="a.key"><StoryIllustration :art="a.locator" :caption="a.key"/><p class="sub">{{a.key}} · {{a.kind}}</p></div></div></section>
 <section v-else-if="tab==='import'" class="panel"><h2>导入内容包</h2><p class="sub">可导入新章节或批量更新现有章节。输入 format: 1 的内容 JSON，校验后只保存草稿。</p><label class="file">选择 JSON 文件<input type="file" accept=".json,application/json" @change="readImport"></label><textarea v-model="importText" rows="15" placeholder="粘贴 JSON 内容包" aria-label="JSON 内容包"></textarea><div class="row"><button class="quiet" :disabled="busy||!importText.trim()" @click="validateImport">校验 JSON</button><button :disabled="busy||!importText.trim()" @click="saveImport">保存为草稿</button></div></section>
 </template>
</main>
</template>
<style scoped>
.cms{align-self:flex-start;min-width:0}.cms-metrics{display:grid;grid-template-columns:repeat(3,minmax(0,1fr));gap:12px}.cms-metrics h2{font-size:25px;margin:6px 0 0}.cms-tabs{margin:12px 0;flex-wrap:wrap}.cms .active{background:#5268d8;color:#fff}.cms-layout{display:grid;grid-template-columns:minmax(180px,240px) minmax(0,1fr);gap:15px;align-items:start}.chapter-list{position:sticky;top:12px;max-height:calc(100vh - 24px);overflow:auto}.chapter-item{width:100%;display:grid;gap:4px;text-align:left;color:#26354a;background:transparent;border-bottom:1px solid #e5e8ef;border-radius:4px;white-space:normal;padding:12px 5px}.chapter-item.selected{background:#eef0ff;color:#4056bd}.chapter-item small{font-weight:400;font-size:11px}.cms .personalize{display:flex!important;align-items:center;gap:8px}.cms input[type=checkbox]{width:auto;flex:none}.dictionary-filters select{max-width:190px;flex:1}.sense-editor{background:#f5f6fa;padding:14px;border-radius:8px}.profile-summary{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:8px}.profile-summary>div,.profile-rows{background:#f5f6f9;border-radius:6px;padding:8px}.profile-rows p{margin:4px 0}.rewrite-table{width:100%;border-collapse:collapse;font-size:13px}.rewrite-table td,.rewrite-table th{padding:7px;text-align:left;border-bottom:1px solid #e5e8ef}.rewrite-columns{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:12px;font-size:14px;line-height:1.7}.rewrite-columns>div{min-width:0;overflow-wrap:anywhere}.cms-editor{min-width:0}@media(max-width:650px){.rewrite-columns{grid-template-columns:1fr}}.editor-fields{min-width:0;border:0;padding:0;margin:0}.editor-fields:disabled{opacity:.75}.cms .panel{margin-bottom:12px}.cms label:not(.file){display:grid;gap:5px;margin:8px 0;font-size:13px}.cms input:not([type=radio]),.cms textarea,.cms select{min-width:0;width:100%;box-sizing:border-box}.cms textarea{resize:vertical}.cms .row{flex-wrap:wrap}.cms .row>input{flex:1;min-width:120px}.cms .row>label{min-width:110px}.fields{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:8px 12px}.edit-block{border-top:1px solid #e5e8ef;padding:12px 0}.option-field{display:flex;align-items:center;gap:10px;margin:8px 0}.option-field input[type=radio]{width:18px;flex:none}.asset-grid{display:grid;grid-template-columns:repeat(3,minmax(0,1fr));gap:14px}.sense{margin:8px 0;padding:8px;border-radius:6px;background:#f5f6f9}.preview p[lang=en]{font-family:Georgia,serif;font-size:19px;line-height:1.85}.cms .section-title{flex-wrap:wrap;gap:8px}@media(max-width:950px){.cms-layout{grid-template-columns:1fr}.chapter-list{position:static;max-height:320px}.asset-grid{grid-template-columns:repeat(2,minmax(0,1fr))}}@media(max-width:500px){.fields,.asset-grid{grid-template-columns:1fr}.cms-metrics{gap:5px}.cms-metrics .panel{padding:10px}.cms-metrics small{font-size:10px}}
.quality-grid{display:grid;grid-template-columns:repeat(auto-fit,minmax(210px,1fr));gap:10px}.quality-card{border:1px solid #99999940;border-radius:10px;padding:12px;margin:10px 0}.quality-card p{font-size:13px;line-height:1.6;margin:6px 0}.quality-card h3{margin:4px 0}

.studio-header{display:flex;align-items:center;justify-content:space-between;gap:12px;flex-wrap:wrap}
.studio-nav{display:flex;align-items:stretch;gap:16px;flex-wrap:wrap;padding:12px 0;margin:8px 0 14px;border-block:1px solid #e5e8ef}
.studio-nav-group{display:grid;gap:5px;align-content:start}.studio-nav-group>span{font-size:11px;font-weight:600;color:#747e90}.studio-nav-items{display:flex;gap:4px;flex-wrap:wrap}
.studio-nav-items button{padding:7px 12px;white-space:nowrap}.studio-overview .cms-metrics .panel{min-width:0}
.studio-overview-panel h2{margin-top:0}.studio-resource-grid,.studio-level-grid{display:grid;grid-template-columns:repeat(auto-fit,minmax(190px,1fr));gap:10px;margin-top:12px}
.studio-resource,.studio-resource.quiet{display:grid;gap:6px;align-content:start;text-align:left;white-space:normal;text-decoration:none;padding:13px;border:1px solid #e5e8ef;border-radius:9px;background:transparent;color:inherit;min-width:0;line-height:1.5}.studio-resource:hover,.studio-resource:focus-visible{border-color:#5268d8;background:#eef0ff}.studio-resource span{font-size:12px;font-weight:400;color:#64748b}
.studio-level{border:1px solid #e5e8ef;border-radius:9px;padding:12px;min-width:0}.studio-progress{height:6px;background:#e5e8ef;border-radius:6px;overflow:hidden;margin:10px 0}.studio-progress span{display:block;height:100%;background:#5268d8}.studio-level .row{gap:5px}.studio-level button{font-size:12px}
.studio-draft-note{font-size:13px;padding:8px 12px;border:1px solid #e5e8ef;border-radius:8px}.studio-draft-note button{margin-left:6px}.studio-chapter-filters{display:grid;gap:6px;margin-top:6px}.ai-author>summary{cursor:pointer;font-weight:600}.ai-author[open]>summary{margin-bottom:10px}
@media(max-width:500px){.studio-nav{gap:10px}.studio-nav-group{width:100%}.studio-resource-grid,.studio-level-grid{grid-template-columns:1fr}}
</style>
