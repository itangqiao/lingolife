<script setup lang="ts">
import LoadingSkeleton from '../../../components/LoadingSkeleton.vue';
import '../styles/studio-ui.css';
import { computed, onMounted, onUnmounted, ref } from 'vue';
import ContentStudioAssistant from '../components/ContentStudioAssistant.vue';
import StudioContentCatalog from '../catalog/components/StudioContentCatalog.vue';
import ContentStudioReadingLab from '../reading/components/ContentStudioReadingLab.vue';
import ContentStudioNav from '../components/ContentStudioNav.vue';
import ContentStudioOverview from '../components/ContentStudioOverview.vue';
import ContentStudioBanks from '../catalog/components/ContentStudioBanks.vue';
import ContentStudioContexts from '../components/ContentStudioContexts.vue';
import ContentStudioMedia from '../media/components/ContentStudioMedia.vue';
import {defaultMediaBrowseState} from '../media/model/studio-media-navigation';
import type {MediaCatalog} from '../media/model/studio-media-types';
import ContentStudioTraining from '../components/ContentStudioTraining.vue';
import ContentStudioBatch from '../production/components/ContentStudioBatch.vue';
import ContentStudioQuality from '../components/ContentStudioQuality.vue';
import ContentStudioRelations from '../components/ContentStudioRelations.vue';
import ContentStudioLifecycle from '../components/ContentStudioLifecycle.vue';
import ContentStudioProduction from '../production/components/ContentStudioProduction.vue';
import ContentStudioCoverage from '../components/ContentStudioCoverage.vue';
import ContentStudioUsage from '../components/ContentStudioUsage.vue';
import ContentStudioEfficiency from '../components/ContentStudioEfficiency.vue';
import ContentStudioHealth from '../components/ContentStudioHealth.vue';
import type {HealthTarget} from '../model/studio-health-types';
import type { UsageTarget } from '../model/studio-usage-types';
import type { ProductionTarget,ProductionTask } from '../production/model/studio-production-types';
import { buildProductionBrief } from '../production/model/studio-production-brief';
import type { RelationReport,Relation } from '../model/studio-relations-types';
import type { AuditReport, AuditRow } from '../model/studio-quality-types';
import ContentStudioSearch from '../catalog/components/ContentStudioSearch.vue';
import type { SearchHit,SearchResult } from '../catalog/model/studio-search-types';
import type { TrainingCatalog } from '../model/studio-training-types';
import SenseCurationPanel from '../../vocabulary/components/SenseCurationPanel.vue';
import { useVocabulary } from '../../vocabulary/store/vocabulary-state';
import { recentStudioDrafts,isActionableStudioDraft, studioSection as sectionForTab, type StudioLevel as Level, type StudioTab, type ChapterStatus } from '../model/content-studio';
import StoryIllustration from '../../story/components/StoryIllustration.vue';
import StoryMedia from '../../story/components/StoryMedia.vue';
import StudioChapterPreview from '../reading/components/StudioChapterPreview.vue';
import StudioParagraphEditor from '../reading/components/StudioParagraphEditor.vue';
import StudioScenePicker from '../media/components/StudioScenePicker.vue';
import type { StoryMediaContent } from '../../story/model/story-media';
import LearnerEvidencePanel from '../../learning/components/LearnerEvidencePanel.vue';
import type { LearnerEvidence } from '../../learning/model/learner-evidence';
import { adaptiveLabels, type AdaptivePlan } from '../../story/model/story-adaptive';
import ContentStudioDictionary from '../catalog/components/ContentStudioDictionary.vue';
import type { Dictionary } from '../catalog/model/studio-dictionary';
type Revision={id:string;version:number;title:string;zh:string;words:number;createdAt:string;publishedAt:string|null;reviewWorkflow?:{state:string;version:number}|null};
type Identity={id:string;level:Level;index:number;volume:number;latest:Revision|null;published:Revision|null;revisionCount:number};
type Asset={key:string;kind:string;locator:string};
type Season={level:Level;title:string;summary:string;art:string;volumes:{id:number;title:string}[]};
type Catalog={seasons:Season[];assets:Asset[];chapters:Identity[]};
type Evidence={level:'A1'|Level;sense:string;source:string};
type Target={text:string;meaning:string;kind:'new'|'review';forms?:string[];evidence?:Evidence|null};
type Scene={art:string;caption:string;paragraphs:string[];media?:StoryMediaContent};
type Chapter={id:string;level:Level;index:number;volume:number;title:string;zh:string;topic:string;scenes:Scene[];targets:Target[];question:string;options:string[];correct:number;prompt:string;reference:string;choices:{label:string;effect:string;nextOpening:string}[];recalls:{from:number;choices:string[]}[]};
type Detail={chapter:Chapter;selected:{id:string;version:number;publishedAt:string|null;reviewState?:string|null};latestId:string|null;revisions:Revision[]};
type Bundle={format:1;seasons:Season[];assets:Asset[];chapters:Chapter[]};
type ProfileSource={id:string;title:string;version:string;sourceUrl:string;license:string;attribution:string;_count?:{entries:number}};
type ProfileAudit={total:number;atOrBelow:number;above:number;ambiguous:number;unlisted:number;matched:number;exact:number;inferred:number;posHints:number;lemmaExamples:{text:string;lemma:string;pos:string|null;count:number}[];available:boolean;top:{text:string;count:number;status:'above'|'ambiguous'|'unlisted';levels:string[];pos:string[];lemma:string|null;match:'exact'|'inferred'|'none';predictedPos:string|null}[];notice:string;sources:ProfileSource[]};

type DictionaryPage={total:number;page:number;pageSize:number;banks:{id:string;name:string}[];profileSources:ProfileSource[];rows:Dictionary[]};
const connected=ref(false),busy=ref(false),error=ref(''),message=ref(''),catalog=ref<Catalog|null>(null),detail=ref<Detail|null>(null),chapter=ref<Chapter|null>(null),snapshot=ref(''),level=ref<Level>('A2'),search=ref(''),tab=ref<StudioTab>('overview'),importText=ref(''),dictionary=ref<Dictionary[]>([]),dictSearch=ref('');
const dictionaryPage=ref(1),dictionaryTotal=ref(0),dictionaryPageSize=ref(50),dictionaryBanks=ref<{id:string;name:string}[]>([]),dictBank=ref(''),dictLevel=ref(''),dictStatus=ref(''),dictProfileLevel=ref(''),profileSources=ref<ProfileSource[]>([]),profileAudit=ref<ProfileAudit|null>(null),profileSnapshot=ref(''),learnerAudit=ref<LearnerEvidence|null>(null);
const assistantBusy=ref(false),assistantDirty=ref(false),catalogBusy=ref(false),catalogDirty=ref(false);
const assistantPanel=ref<InstanceType<typeof ContentStudioAssistant>|null>(null);
const vocabulary=useVocabulary();
const {banks:cardBanks,current:currentCardBank,loaded:cardBanksLoaded}=vocabulary;
const cardBankId=ref<string|null>(null),cardPanel=ref<InstanceType<typeof SenseCurationPanel>|null>(null);
const batchBusy=ref(false),lifecycleBusy=ref(false),productionBusy=ref(false),governanceBusy=ref(false),readingLabBusy=ref(false),readingLabDirty=ref(false);
const contextBankId=ref<string|null>(null),contextPanel=ref<InstanceType<typeof ContentStudioContexts>|null>(null);
const contextLocked=computed(()=>contextPanel.value?.isStudioLocked()??false);
const cardLocked=computed(()=>(cardPanel.value?.isStudioLocked()??false)||batchBusy.value||lifecycleBusy.value||productionBusy.value||governanceBusy.value||catalogBusy.value||contextLocked.value||readingLabBusy.value);
function refreshCardVocabulary(){void vocabulary.run(vocabulary.refresh)}
const senseDraft=ref<{lexemeKey:string;text:string;meaning:string;cefr:string;evidence:string;source:string;confirmed:boolean}|null>(null);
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
  rewritePreview.value=result;rewriteSnapshot.value=original;editorView.value='review';tab.value='edit';message.value='已生成改写预览，请比较两版正文与难度指标。';
 });
}
function adoptRewrite(){
 const result=rewritePreview.value;
 if(!result||rewriteStale.value||!detail.value||result.expectedLatest!==detail.value.latestId||busy.value)return;
 if(!window.confirm('采用改写后的段落？请先核对剧情事实、目标词义和理解题答案仍然正确。采用后仍需保存草稿与发布。'))return;
 chapter.value=result.chapter;profileAudit.value=result.after.profile;learnerAudit.value=result.after.learner;profileSnapshot.value=JSON.stringify(result.chapter);rewritePreview.value=null;editorView.value='content';tab.value='edit';message.value='已采用改写正文，尚未保存。';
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
   chapter.value=c;detail.value={chapter:c,selected:{id:'',version:0,publishedAt:null},latestId:result.expectedLatest,revisions:[]};snapshot.value='';aiReport.value=result.report;rewritePreview.value=null;profileAudit.value=result.report.profile;learnerAudit.value=result.report.coverage;profileSnapshot.value=JSON.stringify(c);editorView.value='content';tab.value='edit';message.value='生成完成，尚未写入数据库。请预览并审核，再保存为草稿。';
  }finally{aiGenerating.value=false}
 });
}
const livePreview=ref(false);
const editorView=ref<'content'|'vocabulary'|'practice'|'plot'|'review'>('content');
const editorTabs=[{id:'content',label:'正文与场景'},{id:'vocabulary',label:'目标词汇'},{id:'practice',label:'练习'},{id:'plot',label:'剧情'},{id:'review',label:'校验与审核'}] as const;
function chooseEditorView(view:typeof editorView.value){if(busy.value)return;editorView.value=view;changeTab('edit')}
const dirty=computed(()=>!!chapter.value&&JSON.stringify(chapter.value)!==snapshot.value);
const volumeFilter=ref<number|null>(null),statusFilter=ref<ChapterStatus>('all');
const volumes=computed(()=>catalog.value?.seasons.find(s=>s.level===level.value)?.volumes||[]);
const visible=computed(()=>(catalog.value?.chapters||[]).filter(c=>c.level===level.value
 &&(volumeFilter.value===null||c.volume===volumeFilter.value)
 &&(statusFilter.value==='all'||(statusFilter.value==='draft'?isActionableStudioDraft(c.latest):!!c.published))
 &&[c.id,c.latest?.title,c.latest?.zh].join(' ').toLowerCase().includes(search.value.trim().toLowerCase()))
 .sort((a,b)=>a.index-b.index));
const studioSection=computed(()=>sectionForTab(tab.value));
const levelMetrics=computed(()=>(['A2','B1','B2'] as const).map(l=>{
 const items=catalog.value?.chapters.filter(c=>c.level===l)||[];
 return {level:l,total:items.length,published:items.filter(c=>c.published).length,drafts:items.filter(c=>isActionableStudioDraft(c.latest)).length};
}));
function browseChapters(l:Level,status:ChapterStatus='all'){
 if(l!==level.value){changeLevel(l);if(level.value!==l)return}
 search.value='';volumeFilter.value=null;statusFilter.value=status;changeTab('edit');
}
const words=computed(()=>chapter.value?.scenes.flatMap(s=>s.paragraphs).join(' ').match(/[A-Za-z]+(?:['’-][A-Za-z]+)*/g)?.length??0);
const limits={A2:[250,450,5,8],B1:[450,750,8,12],B2:[750,1200,10,15]};
const draftTasks=computed(()=>recentStudioDrafts(catalog.value?.chapters||[]));
const metrics=computed(()=>({chapters:catalog.value?.chapters.length??0,published:catalog.value?.chapters.filter(c=>c.published).length??0,drafts:catalog.value?.chapters.filter(c=>isActionableStudioDraft(c.latest)).length??0}));
const isNew=computed(()=>detail.value?.latestId===null);
const canPublish=computed(()=>!!detail.value&&!isNew.value&&!dirty.value&&detail.value.selected.id===detail.value.latestId&&!detail.value.selected.publishedAt&&detail.value.selected.reviewState!=='archived');
function allowLeave(){return !mediaLocked.value&&(mediaPanel.value?.allowStudioLeave()??true)&&!busy.value&&!assistantBusy.value&&!cardLocked.value&&!catalogBusy.value&&(contextPanel.value?.allowStudioLeave()??true)&&(!cardPanel.value||cardPanel.value.allowStudioLeave())&&((!dirty.value&&!senseDraft.value&&!assistantDirty.value&&!catalogDirty.value&&!readingLabDirty.value)||window.confirm('离开会放弃尚未保存的编辑、创作对话或审核记录，继续？'))}
function hasUnsavedWork(){return !!mediaPanel.value?.hasUnsavedWork()||!!contextPanel.value?.hasUnsavedWork()||busy.value||assistantBusy.value||catalogBusy.value||batchBusy.value||lifecycleBusy.value||productionBusy.value||governanceBusy.value||dirty.value||!!senseDraft.value||assistantDirty.value||catalogDirty.value||readingLabDirty.value||readingLabBusy.value||!!cardPanel.value?.hasUnsavedWork()}
defineExpose({allowLeave,hasUnsavedWork});
function beforeUnload(e:BeforeUnloadEvent){if(hasUnsavedWork()){e.preventDefault();e.returnValue=''}}
async function api<T>(path:string,body?:unknown):Promise<T>{
 const r=await fetch('/api/cms/story'+path,{method:body===undefined?'GET':'POST',headers:{'Content-Type':'application/json','X-Lingo-Local-Studio':'1'},...(body===undefined?{}:{body:JSON.stringify(body)})});
 let data;try{data=await r.json()}catch{throw Error('内容服务不可用')}
 if(r.status===403){mediaBrowseState.value=defaultMediaBrowseState();mediaCatalog.value=null;connected.value=false;catalog.value=null;chapter.value=null;detail.value=null;dictionary.value=[];senseDraft.value=null}
 if(!r.ok)throw Error(Array.isArray(data.message)?data.message.join('；'):data.message||'操作失败');
 return data;
}
async function run(fn:()=>Promise<void>){if(busy.value)return;busy.value=true;error.value='';message.value='';try{await fn()}catch(e){error.value=e instanceof Error?e.message:'操作失败'}finally{busy.value=false}}
async function refresh(){catalog.value=await api<Catalog>('')}
function connect(){void run(async()=>{await refresh();connected.value=true;tab.value='overview'})}

async function load(id:string,revision?:string){aiReport.value=null;profileAudit.value=null;learnerAudit.value=null;rewritePreview.value=null;detail.value=await api<Detail>('/chapter/'+encodeURIComponent(id)+(revision?'?revision='+encodeURIComponent(revision):''));chapter.value=detail.value.chapter;snapshot.value=JSON.stringify(chapter.value);editorView.value='content';tab.value='edit'}
function open(id:string,revision?:string){if(!allowLeave())return;void run(()=>load(id,revision))}
function changeLevel(l:Level){if(l===level.value||!allowLeave())return;aiReport.value=null;profileAudit.value=null;learnerAudit.value=null;rewritePreview.value=null;level.value=l;volumeFilter.value=null;chapter.value=null;detail.value=null;snapshot.value='';tab.value='edit'}
function newChapter(){
 if(!allowLeave())return;aiReport.value=null;
 const season=catalog.value?.seasons.find(s=>s.level===level.value);
 if(!season||!season.volumes.length){error.value='请先通过内容包导入创建故事卷。';return}
 const index=Math.max(-1,...(catalog.value?.chapters.filter(c=>c.level===level.value).map(c=>c.index)||[]))+1;
 const id=level.value.toLowerCase()+'-'+String(index+1).padStart(2,'0'),asset=catalog.value?.assets[0]?.key||'';
 const c:Chapter={id,level:level.value,index,volume:season.volumes[season.volumes.length-1].id,title:'',zh:'',topic:'',scenes:[{art:asset,caption:'',paragraphs:['']},{art:asset,caption:'',paragraphs:['']}],targets:[],question:'',options:['','',''],correct:0,prompt:'',reference:'',choices:[{label:'',effect:'',nextOpening:''},{label:'',effect:'',nextOpening:''}],recalls:[]};
 chapter.value=c;detail.value={chapter:c,selected:{id:'',version:0,publishedAt:null},latestId:null,revisions:[]};snapshot.value='';editorView.value='content';profileAudit.value=null;learnerAudit.value=null;rewritePreview.value=null;tab.value='edit';
}
function bundleFor(c:Chapter):Bundle{return {format:1,seasons:[],assets:catalog.value?.assets||[],chapters:[c]}}
function validate(){const c=chapter.value;if(!c)return;void run(async()=>{const result=await api<{notice:string;profile:ProfileAudit|null;learner:LearnerEvidence|null}>('/validate',bundleFor(c));profileAudit.value=result.profile;learnerAudit.value=result.learner;profileSnapshot.value=JSON.stringify(c);editorView.value='review';tab.value='edit';message.value=result.notice})}
function save(){const c=chapter.value,d=detail.value;if(!c||!d)return;void run(async()=>{await api('/save',{bundle:bundleFor(c),expectedLatest:{[c.id]:d.latestId}});await refresh();await load(c.id);message.value='草稿已保存；正式学习内容保持原版本。'})}
function publish(){const c=chapter.value,d=detail.value;if(!c||!d||!canPublish.value||!window.confirm('发布 '+c.id+' · V'+d.selected.version+'？已有学习记录保留原版本。'))return;void run(async()=>{await api('/chapter/'+encodeURIComponent(c.id)+'/publish',{revisionId:d.selected.id});await refresh();await load(c.id);message.value='已发布 V'+detail.value?.selected.version})}
function addTarget(){chapter.value?.targets.push({text:'',meaning:'',kind:'new',evidence:null})}
function setEvidence(t:Target,value:string){t.evidence=value?{level:value as Evidence['level'],sense:t.evidence?.sense||'',source:t.evidence?.source||''}:null}
const sceneEditorIds=new WeakMap<Scene,number>();let nextSceneEditorId=0;
function sceneEditorKey(scene:Scene){let id=sceneEditorIds.get(scene);if(id===undefined){id=++nextSceneEditorId;sceneEditorIds.set(scene,id)}return id}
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
const senseAudit=ref<SenseAuditReport|null>(null),qualityView=ref<'overview'|'chapters'|'senses'>('overview'),senseQuery=ref(''),sensePage=ref(1);
const senseResults=computed(()=>senseAudit.value?.items.filter(i=>(qualityLevel.value==='all'||i.levels.includes(qualityLevel.value))&&[i.text,i.meaning].join(' ').toLowerCase().includes(senseQuery.value.trim().toLowerCase()))||[]);
const sensePageItems=computed(()=>senseResults.value.slice((sensePage.value-1)*15,sensePage.value*15));
const qualityOverview=ref<AuditReport|null>(null);
function loadQuality(){void run(async()=>{
 if(qualityView.value==='overview'){qualityOverview.value=await api<AuditReport>('/quality/overview');return}
 quality.value=await api<QualityReport>('/quality');senseAudit.value=await api<SenseAuditReport>('/quality/senses');sensePage.value=1
})}
function switchQualityView(value:typeof qualityView.value){if(busy.value)return;qualityView.value=value;loadQuality()}
function openQualityIssue(row:AuditRow){
 if(busy.value||assistantBusy.value||cardLocked.value)return;
 const t=row.target;
 if(t.type==='dictionary'||t.type==='story'||t.type==='training'||t.type==='assets'){
  openSearchHit({id:row.id,kind:t.type==='story'?'stories':t.type==='dictionary'?'dictionary':t.type==='training'?'training':'assets',title:row.title,subtitle:'',excerpt:'',target:t});
 }
}
function repairChapter(c:QualityReport['chapters'][number]){
 if(!allowLeave()||!window.confirm('将 '+c.id+' 中缺少前章完全一致义项的复现标签更正为新义项并发布新版本？正文、义项 ID、旧版本及已有练习保持原样。存在未发布草稿时将拒绝操作。'))return;
 void run(async()=>{const result=await api<{changed:unknown[];revisionId:string;action:string}>('/quality/repair',{chapterId:c.id,revisionId:c.revisionId,confirmed:true});quality.value=await api<QualityReport>('/quality');senseAudit.value=await api<SenseAuditReport>('/quality/senses');await refresh();message.value=result.changed.length?'已发布 '+result.revisionId+'，修正 '+result.changed.length+' 项复现标签。旧版本及学习记录保留。':'历史发布版本已有完全一致义项，未修改。'});
}
function reviewFromQueue(i:SenseAuditItem){
 if(!allowLeave())return;
 tab.value='dictionary';exactLexeme.value='';dictSearch.value=i.text;dictStatus.value='';dictLevel.value='';dictProfileLevel.value='';dictBank.value='';dictionaryPage.value=1;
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
function openBankDictionary(id:string){
 dictBank.value=id;exactLexeme.value='';dictSearch.value='';dictLevel.value='';dictProfileLevel.value='';dictStatus.value='';
 changeTab('dictionary');
}
function openBankCards(id:string){cardBankId.value=id;changeTab('cards')}
function openBankContexts(id:string){contextBankId.value=id;changeTab('contexts')}
const mediaBrowseState=ref(defaultMediaBrowseState());
const mediaCatalog=ref<MediaCatalog|null>(null),mediaPanel=ref<InstanceType<typeof ContentStudioMedia>|null>(null);
const mediaLocked=computed(()=>mediaPanel.value?.isStudioLocked()??false);
function loadMedia(){void run(async()=>{mediaCatalog.value=await api<MediaCatalog>('/media')})}
function refreshCatalogSources(){assistantPanel.value?.refreshCatalogAssets();void run(refresh)}
function openMediaPlan(id:string){changeTab('assistant');if(tab.value==='assistant'&&!assistantPanel.value?.openCoursePlan(id))message.value='课程工作台暂不可用，请稍后重新打开。'}
function openCatalogCandidate(id:string){if(assistantPanel.value?.openCatalogAsset(id))changeTab('assistant')}
function openCatalogChapter(id:string,version?:number){const target=catalog.value?.chapters.find(c=>c.id===id);if(!target||!allowLeave())return;const revision=target.latest?.version===version?target.latest:target.published?.version===version?target.published:null;if(!revision){message.value='章节版本已变化，请刷新目录。';return}void run(async()=>{await load(id,revision.id);level.value=target.level;volumeFilter.value=null;statusFilter.value='all';search.value=''})}
function openAiCards(id:string,count:number){openBankCards(id);message.value='已加入 '+count+' 条 AI 候选本机草稿，请在批量建卡中进行质量预检与正式保存。'}
const training=ref<TrainingCatalog|null>(null),trainingTarget=ref<{id:string;module:string}|null>(null),exactLexeme=ref('');
const globalResult=ref<SearchResult|null>(null),relationReport=ref<RelationReport|null>(null);
function findRelations(q:string){void run(async()=>{relationReport.value=await api<RelationReport>('/relations?'+new URLSearchParams({q}).toString())})}
const activeProductionTask=ref<ProductionTask|null>(null);
const productionNote=ref('');
const productionBrief=computed(()=>activeProductionTask.value?buildProductionBrief(activeProductionTask.value.snapshot):null);
function selectProductionTask(task:ProductionTask){activeProductionTask.value=task;productionNote.value='';}
function attachProductionStory(){
 const task=activeProductionTask.value,d=detail.value;
 if(!task||!d?.selected.id||dirty.value||!productionNote.value.trim()||!['planned','in-progress'].includes(task.state)||!window.confirm('关联已保存版本 '+d.selected.id+' 至任务？保留内容及发布状态。'))return;
 void run(async()=>{const result=await api<{unchanged:boolean}>('/production/tasks/'+encodeURIComponent(task.id)+'/story-output',{revisionId:d.selected.id,note:productionNote.value,expectedVersion:task.version,confirmed:true});if(!result.unchanged)activeProductionTask.value={...task,version:task.version+1};productionNote.value='';message.value=result.unchanged?'该版本已有任务关联':'故事版本已关联生产任务；可在生产计划查看实际发布状态。'});
}
const coverageTarget=ref<{rowId:string;level:string}|null>(null);
const usageTarget=ref<{id:string;domain:string}|null>(null);
function openHealthTarget(t:HealthTarget){
 if(busy.value||assistantBusy.value||cardLocked.value)return;
 if(t.type==='word'&&t.extra){changeTab('relations');findRelations(t.extra);return}
 if(t.type==='story'&&t.extra){openLifecycleRevision(t.id,t.extra);return}
 if(t.type==='reading'){changeTab('quality');return}
 if(t.type==='assets'){changeTab('assets');return}
 if(t.type==='bank'){openBankCards(t.id);return}
 if(t.type==='dictionary')openSearchHit({id:t.id,kind:'dictionary',title:'',subtitle:'',excerpt:'',target:{type:'dictionary',id:t.id}})
}
function openUsageTarget(t:UsageTarget){
 if(t.type==='story'&&t.extra){openLifecycleRevision(t.id,t.extra);return}
 if(t.type==='training'&&t.extra){openSearchHit({id:t.id,kind:'training',title:'',subtitle:'',excerpt:'',target:{type:'training',id:t.id,extra:t.extra}});return}
 if(t.type==='word'&&t.extra){changeTab('relations');findRelations(t.extra);return}
 if(t.type==='reading')changeTab('coverage');
}
function openProductionTarget(t:ProductionTarget){
 if(busy.value||assistantBusy.value||cardLocked.value)return;
 if(t.type==='usage'){usageTarget.value={id:t.id,domain:t.extra||''};changeTab('usage');return}
 if(t.type==='coverage'){coverageTarget.value={rowId:t.id,level:t.extra||''};changeTab('coverage');return}
 if(t.type==='bank'){openBankCards(t.id);return}
 if(t.type==='quality'){qualityView.value='overview';changeTab('quality');return}
 if(t.type==='lifecycle'&&t.extra){openLifecycleRevision(t.id,t.extra);return}
 if(t.type==='relations'&&t.extra){changeTab('relations');findRelations(t.extra);return}
 if(t.type==='edit'&&(['A2','B1','B2'] as string[]).includes(t.id)){level.value=t.id as Level;volumeFilter.value=null;statusFilter.value='all';search.value='';changeTab('edit')}
}
function openLifecycleRevision(id:string,revision:string){if(!allowLeave())return;const target=catalog.value?.chapters.find(c=>c.id===id);void run(async()=>{await load(id,revision);if(target){level.value=target.level;volumeFilter.value=null;statusFilter.value='all';search.value=''}})}
function openRelation(r:Relation){const t=r.target;if(!t)return;openSearchHit({id:r.id,kind:t.type==='story'?'stories':t.type==='training'?'training':t.type==='bank'?'banks':t.type==='dictionary'?'dictionary':'assets',title:r.title,subtitle:'',excerpt:'',target:t})}
function executeSearch(q:string,kind:string){void run(async()=>{globalResult.value=await api<SearchResult>('/search?'+new URLSearchParams({q,kind}).toString())})}
function openSearchHit(hit:SearchHit){
 const t=hit.target;if(!t||busy.value||assistantBusy.value||cardLocked.value)return;
 if(t.type==='story'&&t.extra){if(!allowLeave())return;const target=catalog.value?.chapters.find(c=>c.id===t.id);void run(async()=>{await load(t.id,t.extra);if(target){level.value=target.level;volumeFilter.value=null;statusFilter.value='all';search.value=''}});return}
 if(t.type==='dictionary'){dictSearch.value='';dictBank.value='';dictLevel.value='';dictStatus.value='';dictProfileLevel.value='';exactLexeme.value=t.id;dictionaryPage.value=1;tab.value='dictionary';void run(fetchDictionary);return}
 if(t.type==='bank'){openBankDictionary(t.id);return}
 if(t.type==='training'&&t.extra){trainingTarget.value={id:t.id,module:t.extra};tab.value='training';loadTraining();return}
 if(t.type==='assets')changeTab('assets');
}
function loadTraining(){void run(async()=>{training.value=await api<TrainingCatalog>('/training')})}
function changeTab(value:typeof tab.value){
 if(value===tab.value||mediaLocked.value)return;
 if(tab.value==='assets'&&!(mediaPanel.value?.allowStudioLeave()??true))return;
 if(assistantBusy.value||busy.value||cardLocked.value||catalogBusy.value)return;
 if(tab.value==='contexts'&&value!=='contexts'&&contextPanel.value&&!contextPanel.value.allowStudioLeave())return;
 if(tab.value==='catalog'&&value!=='catalog'&&catalogDirty.value&&!window.confirm('离开会放弃未保存的审核修改，继续？'))return;
  if(tab.value==='readingLab'&&value!=='readingLab'&&readingLabDirty.value&&!window.confirm('离开会放弃尚未保存的阅读文章修改，继续？'))return;
  if(value!=='readingLab')readingLabDirty.value=false;
 if(value!=='catalog')catalogDirty.value=false;
 if(tab.value==='cards'&&value!=='cards'&&cardPanel.value&&!cardPanel.value.allowStudioLeave())return;
 if((value==='cards'||value==='catalog'||value==='assistant')&&!cardBanksLoaded.value)refreshCardVocabulary();
 tab.value=value;
 if(value==='dictionary')loadDictionary();
 if(value==='quality')loadQuality();
 if(value==='assets'&&!mediaCatalog.value)loadMedia();
 if(value==='training'){trainingTarget.value=null;loadTraining();}
}
async function fetchDictionary(){
 const query=new URLSearchParams({q:dictSearch.value,bankId:dictBank.value,level:dictLevel.value,profileLevel:dictProfileLevel.value,status:dictStatus.value,page:String(dictionaryPage.value),lexemeKey:exactLexeme.value});
 const result=await api<DictionaryPage>('/dictionary?'+query.toString());
 dictionary.value=result.rows;dictionaryTotal.value=result.total;dictionaryPage.value=result.page;dictionaryPageSize.value=result.pageSize;dictionaryBanks.value=result.banks;profileSources.value=result.profileSources;
}
function loadDictionary(reset=true){if(reset){dictionaryPage.value=1;exactLexeme.value=''}void run(fetchDictionary)}
function dictionaryNavigate(delta:number){
 const next=Math.max(1,Math.min(Math.max(1,Math.ceil(dictionaryTotal.value/dictionaryPageSize.value)),dictionaryPage.value+delta));
 if(next===dictionaryPage.value||busy.value)return;
 void run(async()=>{const previous=dictionaryPage.value;dictionaryPage.value=next;try{await fetchDictionary()}catch(e){dictionaryPage.value=previous;throw e}});
}
function readImport(event:Event){const input=event.target as HTMLInputElement;const file=input.files?.[0];if(!file)return;if(file.size>5*1024*1024){error.value='文件超过 5 MB';return}void run(async()=>{importText.value=await file.text()});input.value=''}
type ImportResult={id:string;version:number;action:string};
async function previewImport(){
 const bundle=JSON.parse(importText.value) as Bundle;
 await api('/validate',bundle);
 const expectedLatest=Object.fromEntries(bundle.chapters.map(c=>[c.id,catalog.value?.chapters.find(x=>x.id===c.id)?.latest?.id??null]));
 const result=await api<{results:ImportResult[]}>('/import/preview',{bundle,expectedLatest});
 const summary=result.results.filter(r=>r.action==='draft').length+' 章新草稿 · '+result.results.filter(r=>r.action==='unchanged').length+' 章无变化';
 return {bundle,expectedLatest,summary};
}
function validateImport(){void run(async()=>{const {summary}=await previewImport();message.value=summary+'。预演通过，数据库未变更。'})}
function saveImport(){if(!allowLeave())return;void run(async()=>{const {bundle,expectedLatest,summary}=await previewImport();if(!window.confirm(summary+'。确认导入为草稿？'))return;await api('/save',{bundle,expectedLatest});await refresh();detail.value=null;chapter.value=null;snapshot.value='';message.value='内容包已导入。请在章节列表逐章审核和发布。'})}
function downloadChapter(){if(!chapter.value)return;const blob=new Blob([JSON.stringify(bundleFor(chapter.value),null,2)],{type:'application/json'});const url=URL.createObjectURL(blob);const a=document.createElement('a');a.href=url;a.download=chapter.value.id+'.json';a.click();URL.revokeObjectURL(url)}
onMounted(()=>{window.addEventListener('beforeunload',beforeUnload);connect()});
onUnmounted(()=>window.removeEventListener('beforeunload',beforeUnload));
</script>
<template>
<main class="cms">
 <header class="studio-header"><div><h1>内容管理台</h1><p class="sub">资源管理 · 内容生产 · 审核与治理</p></div><button v-if="connected" class="quiet" :disabled="busy||assistantBusy||cardLocked||catalogBusy" @click="run(refresh)">刷新目录</button></header>
 <p v-if="error" class="notice error" role="alert">{{error}}</p><p v-if="message" class="notice" role="status">{{message}}</p>
 <section v-if="!connected" class="panel login"><LoadingSkeleton v-if="busy" layout="dashboard" label="正在打开内容工作台"/><template v-else><p class="sub">工作台暂时无法连接，请检查本地服务。</p><button class="quiet" @click="connect">重试</button></template></section>
 <template v-else>
 <ContentStudioNav :active="studioSection" :busy="busy||assistantBusy||cardLocked||catalogBusy||mediaLocked||readingLabBusy" @navigate="changeTab"/>
 <p v-if="(dirty&&studioSection!=='edit')||(senseDraft&&studioSection!=='dictionary')" class="studio-draft-note" role="status">有未保存的编辑，切换管理模块时会保留当前编辑状态。<button v-if="dirty&&studioSection!=='edit'" class="quiet" :disabled="busy" @click="changeTab('edit')">返回章节草稿</button><button v-if="senseDraft&&studioSection!=='dictionary'" class="quiet" :disabled="busy" @click="changeTab('dictionary')">返回义项审核</button></p>
 <section v-if="activeProductionTask&&['assistant','edit','preview'].includes(tab)" class="panel"><div class="section-title"><div><strong>当前生产任务 · {{activeProductionTask.snapshot.title}}</strong><p class="sub">{{activeProductionTask.snapshot.detail}}</p></div><div class="row"><button type="button" class="quiet" :disabled="busy||assistantBusy||cardLocked" @click="changeTab('production')">返回生产计划</button><button type="button" class="quiet" :disabled="busy||assistantBusy||cardLocked" @click="activeProductionTask=null;productionNote=''">结束当前任务上下文</button></div></div><template v-if="(tab==='edit'||tab==='preview')&&detail?.selected.id"><p class="sub">关联当前已保存版本：{{detail.selected.id}} · {{detail.selected.publishedAt?'已发布':'草稿'}}；关联为人工记录，保留原版本。</p><textarea v-model="productionNote" maxlength="2000" rows="2" placeholder="说明此版本如何对应生产任务" :disabled="busy||dirty"/><button type="button" :disabled="busy||dirty||!productionNote.trim()||!['planned','in-progress'].includes(activeProductionTask.state)" @click="attachProductionStory">关联故事版本</button></template></section>
 <ContentStudioAssistant ref="assistantPanel" v-show="tab==='assistant'" :production-brief="productionBrief" :disabled="busy" :banks="cardBanks" :current-bank-id="currentCardBank" @busy="assistantBusy=$event" @dirty="assistantDirty=$event" @navigate="changeTab" @cards="openAiCards" @refresh-banks="refreshCardVocabulary"/>
 <ContentStudioReadingLab v-if="tab==='readingLab'" @busy="readingLabBusy=$event" @dirty="readingLabDirty=$event"/>
 <StudioContentCatalog v-if="tab==='catalog'" :assets="assistantPanel?.catalogAssets||[]" :local-issue="assistantPanel?.catalogIssue||''" :chapters="catalog?.chapters||[]" :banks="cardBanks" :disabled="busy||assistantBusy||cardLocked" @busy="catalogBusy=$event" @dirty="catalogDirty=$event" @candidate="openCatalogCandidate" @bank="openBankCards" @chapter="openCatalogChapter" @refresh="refreshCatalogSources" @navigate="changeTab"/>
 <ContentStudioRelations v-show="tab==='relations'" :report="relationReport" :busy="busy||assistantBusy||cardLocked" @search="findRelations" @open="openRelation"/>
 <ContentStudioSearch v-show="tab==='search'" :result="globalResult" :busy="busy||assistantBusy||cardLocked" @search="executeSearch" @open="openSearchHit"/>
 <ContentStudioOverview v-if="tab==='overview'" :metrics="metrics" :level-metrics="levelMetrics" :assets="catalog?.assets.length??0" :busy="busy||assistantBusy||cardLocked" :draft-tasks="draftTasks" @navigate="changeTab" @browse="browseChapters" @open-chapter="editQualityChapter"/>
 <details v-if="tab==='edit'||tab==='preview'" class="panel ai-author" :open="aiGenerating||!!aiReport"><summary>AI 内容生成 <span class="sub">· {{level}} 下一章草稿</span></summary><p class="sub">按 {{level}} 难度延续已发布故事。生成下一章到编辑器，人工审核后才保存。</p><div class="fields"><label>生成模型<select v-model="aiProvider" :disabled="busy"><option value="codex">本地 Codex CLI</option><option value="api">已配置的第三方 API</option></select></label><label>章节主题 / 情节方向<input v-model="aiTheme" :disabled="busy" maxlength="500" placeholder="例如：职业面试、朋友关系、日常生活"></label></div><label class="personalize"><input v-model="aiPersonalize" type="checkbox" :disabled="busy"> 使用个人词库与同等级学习反馈调整候选词及生成难度（可选）</label><p class="sub">只生成一章，使用两个近期已发布章节的剧情和历史词汇。不发送个人英文作答、身份或 API 密钥。模型输出未经完整 CEFR 审核。</p><button :disabled="busy" @click="generateChapter">{{aiGenerating?'模型生成中…':'生成下一章草稿候选'}}</button><p v-if="aiReport" class="sub">生成时校验：{{aiReport.words}} 词 · {{aiReport.targets}} 项目标词 · {{aiReport.reviews}} 项跨章复现（{{aiReport.distantReviews}} 项距上次至少4章） · {{aiReport.sourceChecked}} 项已有词典依据。{{aiReport.notice}}</p><div v-if="aiReport?.adaptive" class="edit-block"><strong>{{adaptiveLabels[aiReport.adaptive.mode]}}</strong><p class="sub">建议篇幅 {{aiReport.adaptive.wordRange.join('–')}} 词 · 目标词 {{aiReport.adaptive.targetRange.join('–')}} 项</p><p v-for="reason in aiReport.adaptive.reasons" :key="reason" class="sub">{{reason}}</p><p class="sub">本次建议为生成目标，实际结果仍按原等级规则校验。</p></div><p v-if="aiReport?.coverage" class="sub">本次词汇记录覆盖 {{aiReport.coverage.recordedPercent}}%，有认识记录 {{aiReport.coverage.recognizedPercent}}%，标记生词 {{aiReport.coverage.newPercent}}%，未评估 {{aiReport.coverage.unassessedPercent}}%。该数据不代表实际掌握率。</p></details>
 <div v-if="tab==='edit'||tab==='preview'" class="cms-layout">
 <aside class="panel chapter-list"><div class="section-title"><h2>章节目录</h2><button class="quiet" :disabled="busy" @click="newChapter">新建</button></div><div class="row"><button v-for="l in (['A2','B1','B2'] as const)" :key="l" class="quiet" :class="{active:level===l}" :disabled="busy" @click="changeLevel(l)">{{l}}</button></div><input v-model="search" placeholder="搜索章节" aria-label="搜索章节"><div class="studio-chapter-filters"><select v-model="volumeFilter" aria-label="按卷筛选"><option :value="null">全部卷</option><option v-for="v in volumes" :key="v.id" :value="v.id">{{v.title}}</option></select><select v-model="statusFilter" aria-label="发布状态"><option value="all">全部状态</option><option value="published">已有发布版本</option><option value="draft">待处理草稿</option></select></div><p class="sub">匹配 {{visible.length}} 章</p><div v-for="c in visible" :key="c.id"><button class="chapter-item" :class="{selected:chapter?.id===c.id}" :disabled="busy" @click="open(c.id)"><small>{{c.id}} · 第 {{c.volume}} 卷</small><strong>{{c.latest?.title||c.id}}</strong><small>{{c.latest?.zh}} · {{c.latest?'V'+c.latest.version:'无版本'}} · {{c.latest?.publishedAt?'已发布':c.latest?.reviewWorkflow?.state==='archived'?'已归档':c.latest?'待发布':'未保存'}}</small></button></div><p v-if="!visible.length" class="sub">没有匹配章节。</p></aside>
 <section v-if="!chapter||!detail" class="panel"><h2>选择章节开始编辑</h2><p class="sub">新章节可以通过批量导入创建。历史版本可以查看或另存为新草稿。</p></section>
 <article v-else class="cms-editor" :aria-busy="busy">
 <section class="panel"><div class="section-title"><div><h2>{{chapter.title}}</h2><p class="sub">{{chapter.id}} · {{isNew?'新章节':('V'+detail.selected.version)}} · {{detail.selected.publishedAt?'已发布':detail.selected.reviewState==='archived'?'已归档草稿':'草稿'}} · {{dirty?'有未保存修改':'已同步'}}</p></div><div class="row"><button class="quiet" @click="downloadChapter">导出 JSON</button></div></div><div class="row"><label v-if="!isNew">版本 <select :value="detail.selected.id" :disabled="busy" @change="open(chapter.id,($event.target as HTMLSelectElement).value)"><option v-for="r in detail.revisions" :key="r.id" :value="r.id">V{{r.version}} · {{r.publishedAt?'已发布':'草稿'}}</option></select></label><button class="quiet" :disabled="busy" @click="validate">校验</button><button :disabled="busy||!dirty" @click="save">保存新草稿</button><button :disabled="busy||!canPublish" @click="publish">发布当前草稿</button></div><p class="sub">正文 {{words}} 词（{{limits[chapter.level][0]}}–{{limits[chapter.level][1]}}），目标词 {{chapter.targets.length}} 项（{{limits[chapter.level][2]}}–{{limits[chapter.level][3]}}）。发布不会改写历史版本。</p><nav class="studio-toolbar chapter-workspace-tabs" aria-label="章节编辑工作区"><button v-for="item in editorTabs" :key="item.id" type="button" class="quiet" :aria-pressed="tab==='edit'&&editorView===item.id" :disabled="busy" @click="chooseEditorView(item.id)">{{item.label}}</button><button type="button" class="quiet" :aria-pressed="tab==='preview'" :disabled="busy" @click="changeTab('preview')">阅读预览</button></nav></section><section v-if="tab==='edit'&&editorView==='review'" class="panel"><h2>AI 难度改写</h2><p class="sub">依据词表扫描优化正文表达。固定章节、目标词、题目及答案、场景素材与剧情分支。每次生成一个候选，不自动写入数据库。</p><label>改写方向（可选）<input v-model="rewriteDirection" maxlength="500" :disabled="busy" placeholder="例如：简化长句，保留自然的对话"/></label><label class="personalize"><input type="checkbox" v-model="rewritePersonalize" :disabled="busy"> 使用个人生词记录辅助改写</label><button :disabled="busy" @click="rewriteChapter">生成改写预览（{{aiProvider==='codex'?'Codex CLI':'API'}}）</button><div v-if="rewritePreview" class="edit-block"><h3>复检与对比</h3><p v-if="rewriteStale" class="sub">当前章节已修改，请重新生成改写预览。</p><p>{{rewritePreview.comparison.assessment==='improved-indicators'?'观测指标改善':rewritePreview.comparison.assessment==='review-worsened'?'部分观测指标变差，请谨慎审核':'尚无明确指标改善'}}</p><table class="rewrite-table"><thead><tr><th>指标</th><th>改写前</th><th>改写后</th><th>变化</th></tr></thead><tbody><tr v-for="m in rewritePreview.comparison.metrics" :key="m.label"><td>{{m.label}}</td><td>{{m.before}}</td><td>{{m.after}}</td><td>{{m.delta>0?'+':''}}{{m.delta}}</td></tr></tbody></table><p class="sub">{{rewritePreview.comparison.notice}}</p><details v-for="(scene,i) in rewritePreview.chapter.scenes" :key="i"><summary>场景 {{i+1}} · 正文对照</summary><div class="rewrite-columns"><div><h4>原文</h4><p v-for="(p,j) in chapter.scenes[i]?.paragraphs||[]" :key="j" lang="en">{{p}}</p></div><div><h4>改写</h4><p v-for="(p,j) in scene.paragraphs" :key="j" lang="en">{{p}}</p></div></div></details><div class="row"><button :disabled="busy||rewriteStale" @click="adoptRewrite">采用改写</button><button class="quiet" :disabled="busy" @click="rewritePreview=null">放弃候选</button></div></div></section><section v-if="tab==='edit'&&editorView==='review'&&profileAudit" class="panel"><h2>词表难度扫描</h2><p v-if="profileSnapshot!==JSON.stringify(chapter)" class="sub">正文或字段已修改，请重新校验更新扫描。</p><p v-if="!profileAudit.available" class="sub">词表尚未导入。运行 npm run profile:import 后重新校验。</p><template v-else><p class="sub">词次 {{profileAudit.total}} · 精确匹配 {{profileAudit.exact}} · 推断原形匹配 {{profileAudit.inferred}} · 有词性提示 {{profileAudit.posHints}}</p><div class="profile-summary"><div>等级范围内 <strong>{{profileAudit.atOrBelow}}</strong></div><div>所有收录等级偏高 <strong>{{profileAudit.above}}</strong></div><div>跨级待判断 <strong>{{profileAudit.ambiguous}}</strong></div><div>未收录 <strong>{{profileAudit.unlisted}}</strong></div></div><p class="sub">{{profileAudit.notice}}</p><details v-if="profileAudit.lemmaExamples.length"><summary>词形还原示例</summary><p v-for="w in profileAudit.lemmaExamples" :key="w.text+w.lemma+w.pos" class="sub">{{w.text}} → {{w.lemma}} · {{w.pos}} · {{w.count}} 次（推断）</p></details><div v-for="(w,i) in profileAudit.top" :key="i" class="row"><strong>{{w.text}}<template v-if="w.lemma"> → {{w.lemma}}</template></strong><span class="sub">{{w.count}} 次 · {{w.status==='above'?'词表等级偏高':w.status==='ambiguous'?'跨级待判断':'未收录'}} · {{w.levels.join('/')}} {{w.pos.join('/') }} · {{w.match==='inferred'?'推断':w.match==='exact'?'精确':'未匹配'}}</span></div></template></section><section v-if="tab==='edit'&&editorView==='review'&&learnerAudit" class="panel"><h2>个人阅读难度分析</h2><p v-if="profileSnapshot!==JSON.stringify(chapter)" class="sub">内容已编辑，重新校验以更新报告。</p><LearnerEvidencePanel :evidence="learnerAudit"/></section>
 <template v-if="tab==='preview'"><StudioChapterPreview :chapter="chapter" :assets="catalog?.assets||[]" :dirty="dirty"/></template>
 <template v-else>
 <div class="chapter-editor-workspace" :class="{'with-preview':editorView==='content'&&livePreview}"><fieldset class="editor-fields" :disabled="busy">
 <section v-show="editorView==='content'" class="panel"><h2>基本信息</h2><label v-if="isNew">所属卷<select v-model.number="chapter.volume"><option v-for="v in catalog?.seasons.find(s=>s.level===chapter?.level)?.volumes||[]" :key="v.id" :value="v.id">{{v.title}}</option></select></label><div class="fields"><label>英文标题<input v-model="chapter.title"></label><label>中文标题<input v-model="chapter.zh"></label></div><label>学习主题<input v-model="chapter.topic"></label></section>
 <section v-show="editorView==='content'" class="panel"><div class="section-title"><h2>场景与正文</h2><div class="row"><button type="button" class="quiet" :aria-pressed="livePreview" @click="livePreview=!livePreview">{{livePreview?'关闭实时预览':'实时预览'}}</button><button class="quiet" @click="addScene">添加场景</button></div></div><div v-for="(s,i) in chapter.scenes" :key="sceneEditorKey(s)" class="edit-block"><div class="section-title"><h3>场景 {{i+1}}</h3><button class="quiet" @click="chapter.scenes.splice(i,1)">移除</button></div><StudioScenePicker :assets="catalog?.assets||[]" :catalog="mediaCatalog" :busy="busy" :art="s.art" :media="s.media" :caption="s.caption" @refresh="loadMedia" @choose-art="key=>{s.art=key;delete s.media}" @choose-media="media=>s.media=media"/><details class="scene-manual"><summary>手动设置媒体路径及说明</summary><div class="fields"><label>插画资源<select v-model="s.art"><option v-for="a in catalog?.assets||[]" :key="a.key" :value="a.key">{{a.key}}</option></select></label><label>插画说明<input v-model="s.caption"></label><label>媒体呈现<select :value="s.media?.type||''" @change="setSceneMedia(s,($event.target as HTMLSelectElement).value)"><option value="">内置插画</option><option value="image">静态图片</option><option value="gif">GIF 动图</option><option value="video">短视频</option></select></label></div><div v-if="s.media" class="fields"><label>媒体文件路径<input v-model="s.media.src" maxlength="300" placeholder="/media/story/a2/a2-01/scene-1.gif"></label><label v-if="s.media.type!=='image'">静态封面路径<input v-model="s.media.poster" maxlength="300" placeholder="/media/story/a2/a2-01/scene-1-poster.webp"></label><label>替代文本<input v-model="s.media.alt" maxlength="200" placeholder="Describe this scene for screen readers"></label></div><p v-if="s.media" class="sub">媒体文件先放入 apps/web/public/media/story/。GIF 与视频必须提供静态封面；视频静音循环，开启减少动态效果时显示封面。</p></details><StudioParagraphEditor v-model="s.paragraphs" :disabled="busy"/></div></section>
 <section v-show="editorView==='vocabulary'" class="panel"><div class="section-title"><h2>目标词汇与义项</h2><button class="quiet" @click="addTarget">添加目标词</button></div><div v-for="(t,i) in chapter.targets" :key="i" class="edit-block"><div class="fields"><label>词汇<input v-model="t.text" @change="t.forms=undefined"></label><label>具体释义<input v-model="t.meaning"></label><label>学习用途<select v-model="t.kind"><option value="new">本章引入</option><option value="review">跨章复现</option></select></label><label>CEFR 义项等级<select :value="t.evidence?.level||''" @change="setEvidence(t,($event.target as HTMLSelectElement).value)"><option value="">待核查</option><option v-for="l in ['A1','A2','B1','B2']" :key="l">{{l}}</option></select></label></div><template v-if="t.evidence"><label>义项说明<input v-model="t.evidence.sense"></label><label>出处 URL<input v-model="t.evidence.source" type="url"></label></template><p v-if="t.forms?.length" class="sub">已关联词形：{{t.forms.join(' · ')}}</p><button class="quiet" @click="chapter.targets.splice(i,1)">移除词汇</button></div></section>
 <section v-show="editorView==='practice'" class="panel"><h2>理解题与表达练习</h2><label>题目<textarea v-model="chapter.question" rows="2"></textarea></label><div v-for="(_,i) in chapter.options" :key="i" class="option-field"><input type="radio" v-model="chapter.correct" :value="i" :aria-label="'选项 '+(i+1)+' 为正确答案'"><input v-model="chapter.options[i]" :aria-label="'选项 '+(i+1)"></div><label>表达任务<textarea v-model="chapter.prompt" rows="3"></textarea></label><label>参考答案<textarea v-model="chapter.reference" rows="5"></textarea></label></section>
 <section v-show="editorView==='plot'" class="panel"><h2>剧情选择</h2><div v-for="(c,i) in chapter.choices" :key="i" class="edit-block"><h3>选项 {{i+1}}</h3><label>选项文字<input v-model="c.label"></label><label>选择结果<textarea v-model="c.effect" rows="2"></textarea></label><label>下一章开头<textarea v-model="c.nextOpening" rows="3"></textarea></label></div><h3>历史回顾规则</h3><p class="sub">从此前章节的选择触发对应文字。</p><button v-if="chapter.index>0" class="quiet" @click="chapter.recalls.push({from:0,choices:['','']})">添加回顾</button><div v-for="(r,i) in chapter.recalls" :key="i" class="edit-block"><label>来源章节<select v-model.number="r.from"><option v-for="n in chapter.index" :key="n" :value="n-1">第 {{n}} 章</option></select></label><label>选择一<textarea v-model="r.choices[0]" rows="2"></textarea></label><label>选择二<textarea v-model="r.choices[1]" rows="2"></textarea></label><button class="quiet" @click="chapter.recalls.splice(i,1)">移除回顾规则</button></div></section>
 </fieldset><aside v-if="editorView==='content'&&livePreview" class="chapter-live-preview" aria-label="实时阅读预览"><StudioChapterPreview :chapter="chapter" :assets="catalog?.assets||[]" :dirty="dirty" compact/></aside></div>
 </template>
 </article>
 </div>
 <ContentStudioHealth v-else-if="tab==='health'" :disabled="busy||assistantBusy" @open="openHealthTarget" @navigate="changeTab" @busy="governanceBusy=$event" @saved="refreshCardVocabulary"/>
 <ContentStudioEfficiency v-else-if="tab==='efficiency'" :disabled="busy||assistantBusy" @navigate="changeTab"/>
 <ContentStudioUsage v-else-if="tab==='usage'" :disabled="busy||assistantBusy" :target="usageTarget" @open="openUsageTarget" @navigate="changeTab"/>
 <ContentStudioCoverage v-else-if="tab==='coverage'" :disabled="busy||assistantBusy" :target="coverageTarget" @navigate="changeTab"/>
 <ContentStudioProduction v-else-if="tab==='production'" :disabled="busy||assistantBusy" @busy="productionBusy=$event" @open="openProductionTarget" @activate="selectProductionTask" @create="task=>{selectProductionTask(task);changeTab('assistant')}" @open-revision="openLifecycleRevision" @open-plan="openMediaPlan"/>
 <ContentStudioLifecycle v-else-if="tab==='lifecycle'" :disabled="busy||assistantBusy" @busy="lifecycleBusy=$event" @open="openLifecycleRevision"/>
 <ContentStudioBatch v-else-if="tab==='batch'" :disabled="busy||assistantBusy" @busy="batchBusy=$event" @navigate="changeTab" @saved="run(refresh)" @vocabulary-saved="refreshCardVocabulary"/>
 <ContentStudioTraining v-else-if="tab==='training'"  :catalog="training" :busy="busy" :target="trainingTarget" @refresh="loadTraining"/>
 <ContentStudioBanks v-else-if="tab==='banks'" :studio-busy="busy" @dictionary="openBankDictionary" @cards="openBankCards" @contexts="openBankContexts"/>
 <ContentStudioContexts v-else-if="tab==='contexts'" ref="contextPanel" :initial-bank-id="contextBankId" @saved="refreshCardVocabulary"/>
 <template v-else-if="tab==='cards'">
  <section v-if="!cardBanksLoaded" class="panel"><LoadingSkeleton v-if="vocabulary.busy.value" layout="list" :rows="4" label="正在读取词库"/><template v-else><p class="sub" :role="vocabulary.error.value?'alert':'status'">{{vocabulary.error.value||'词库尚未加载。'}}</p><button type="button" class="quiet" @click="refreshCardVocabulary">刷新词库</button></template></section>
  <section v-else-if="!cardBanks.length" class="panel"><h2>尚无可建卡的词库</h2><p class="sub">先导入目标词库，再从待建卡队列生成个人义项。</p><button type="button" class="quiet" @click="changeTab('banks')">进入词库管理</button></section>
  <SenseCurationPanel v-else ref="cardPanel" :banks="cardBanks" :current-bank-id="currentCardBank" :initial-bank-id="cardBankId" standalone @saved="refreshCardVocabulary"/>
 </template>
 <section v-else-if="tab==='dictionary'" class="panel"><h2>统一词汇义项工作台</h2><p class="sub">雅思、考研和其他个人词库按共享词条关联。个人释义、掌握星级与词典义项分开管理；按具体语境审核等级，未核对来源的词不会自动标记 CEFR。</p>
<form class="row dictionary-filters" @submit.prevent="loadDictionary()"><input v-model="dictSearch" placeholder="英文词汇或中文释义" aria-label="搜索词汇"><select v-model="dictBank" :disabled="busy" aria-label="目标词库" @change="loadDictionary()"><option value="">全部词库及故事词</option><option v-for="b in dictionaryBanks" :key="b.id" :value="b.id">{{b.name}}</option></select><select v-model="dictStatus" :disabled="busy" aria-label="审核状态" @change="loadDictionary()"><option value="">所有审核状态</option><option value="ungraded">待分级</option><option value="source-provided">已有来源待确认</option><option value="reviewed">人工确认来源</option></select><select v-model="dictProfileLevel" :disabled="busy" aria-label="词表等级" @change="loadDictionary()"><option value="">全部词表等级</option><option v-for="l in ['A1','A2','B1','B2','C1','C2']" :key="l">{{l}}</option></select><select v-model="dictLevel" :disabled="busy" aria-label="义项等级" @change="loadDictionary()"><option value="">全部等级</option><option v-for="l in ['A1','A2','B1','B2','C1','C2']" :key="l">{{l}}</option></select><button :disabled="busy">搜索</button></form>
<p class="sub">共 {{dictionaryTotal}} 个匹配词条 · 第 {{dictionaryPage}} 页；词表等级和已审核义项等级分别筛选。</p><details class="edit-block"><summary>外部分级数据及许可</summary><p v-if="!profileSources.length" class="sub">尚未导入外部词表，运行 npm run profile:import。</p><div v-for="source in profileSources" :key="source.id"><p><a :href="source.sourceUrl" target="_blank" rel="noopener noreferrer">{{source.title}} v{{source.version}}</a> · {{source._count?.entries}} 条</p><p class="sub">{{source.license}}</p><p class="sub">{{source.attribution}}</p></div></details>
<section v-if="senseDraft" class="edit-block sense-editor"><h3>{{senseDraft.text}} · 审核义项</h3><div class="fields"><label>具体中文释义<input v-model="senseDraft.meaning" :disabled="busy"></label><label>CEFR 等级<select v-model="senseDraft.cefr" :disabled="busy"><option value="">请选择</option><option v-for="l in ['A1','A2','B1','B2','C1','C2']" :key="l">{{l}}</option></select></label><label>具体义项与词性说明<textarea v-model="senseDraft.evidence" rows="3" :disabled="busy"></textarea></label><label>词典出处 URL<input v-model="senseDraft.source" type="url" :disabled="busy"></label></div><label class="personalize"><input v-model="senseDraft.confirmed" type="checkbox" :disabled="busy"> 已人工核对该具体义项、等级及出处</label><p class="sub">修改释义或等级会新增义项；原故事版本继续引用旧记录。</p><div class="row"><button :disabled="busy||!senseDraft.confirmed||!senseDraft.meaning.trim()||!senseDraft.cefr||!senseDraft.evidence.trim()||!senseDraft.source.trim()" @click="saveSense">保存审核义项</button><button class="quiet" :disabled="busy" @click="senseDraft=null">取消</button></div></section>
<p v-if="exactLexeme" class="sub">精确定位：{{exactLexeme}} <button type="button" class="quiet" :disabled="busy" @click="loadDictionary()">清除定位</button></p><ContentStudioDictionary :rows="dictionary" :busy="busy" :draft-key="senseDraft?.lexemeKey??null" @review="beginSense"/><div class="row dictionary-pagination"><button class="quiet" :disabled="busy||dictionaryPage<=1" @click="dictionaryNavigate(-1)">上一页</button><span class="sub">{{dictionaryPage}} / {{Math.max(1,Math.ceil(dictionaryTotal/dictionaryPageSize))}} 页</span><button class="quiet" :disabled="busy||dictionaryPage*dictionaryPageSize>=dictionaryTotal" @click="dictionaryNavigate(1)">下一页</button></div></section>
 <section v-else-if="tab==='quality'" class="panel quality-panel"><div class="section-title"><div><h2>统一内容质量审核</h2><p class="sub">集中检查各类资源，保留课程与义项详细审核流程。</p></div><button class="quiet" :disabled="busy" @click="loadQuality">重新扫描</button></div>
 <div class="row"><button class="quiet" :disabled="busy" :class="{active:qualityView==='overview'}" @click="switchQualityView('overview')">跨模块总览</button><button class="quiet" :disabled="busy" :class="{active:qualityView==='chapters'}" @click="switchQualityView('chapters')">章节问题</button><button class="quiet" :disabled="busy" :class="{active:qualityView==='senses'}" @click="switchQualityView('senses')">义项审核队列</button></div>
 <ContentStudioQuality v-if="qualityView==='overview'" :report="qualityOverview" :busy="busy" @open="openQualityIssue" @navigate="changeTab"/>
 <template v-else-if="quality"><div v-if="qualityView==='senses'&&senseAudit"><p class="sub">{{senseAudit.notice}}</p><p>{{senseAudit.total}} 个待人工核对义项 · {{senseAudit.ungraded}} 个缺少完整等级来源</p><div class="row"><input v-model="senseQuery" @input="sensePage=1" placeholder="搜索词或释义"><select v-model="qualityLevel" @change="sensePage=1"><option value="all">全部等级</option><option v-for="l in ['A2','B1','B2']" :key="l" :value="l">{{l}}</option></select></div><article v-for="i in sensePageItems" :key="i.senseId" class="quality-card"><div class="section-title"><div><strong>{{i.text}} · {{i.meaning}}</strong><p class="sub">{{i.status==='ungraded'?'待分级':'已有来源待核对'}} · {{i.occurrences}} 次章节关联</p></div><button class="quiet" :disabled="busy" @click="reviewFromQueue(i)">人工审核</button></div><details><summary>语境与词表线索</summary><div v-for="c in i.contexts" :key="c.revisionId"><small>{{c.chapterId}} · {{c.level}}</small><p lang="en">{{c.excerpt}}</p></div><p v-if="!i.profiles.length" class="sub">暂无精确词头匹配；可在词典中核查。</p><p v-for="p in i.profiles" :key="p.source.id+':'+p.rowNumber" class="sub">{{p.headword}} · {{p.pos}} · {{p.cefr}} · <a :href="p.source.sourceUrl" target="_blank" rel="noopener noreferrer">{{p.source.title}} {{p.source.version}}</a>（词头参考）</p><p v-for="a in i.reviewedAlternatives" :key="a.id" class="sub">已审核候选：{{a.cefr}} · {{a.meaning}} · {{a.evidence}}（需编辑版本后采用）</p></details></article><p v-if="!senseResults.length" class="sub">暂无符合条件的义项。</p><div class="row"><button class="quiet" :disabled="sensePage<=1" @click="sensePage--">上一页</button><span>{{sensePage}} / {{Math.max(1,Math.ceil(senseResults.length/15))}}</span><button class="quiet" :disabled="sensePage*15>=senseResults.length" @click="sensePage++">下一页</button></div></div><template v-else><div class="quality-grid"><article v-for="l in quality.levels" :key="l.level" class="quality-card"><h3>{{l.level}} · {{l.chapters}} 章</h3><p>{{l.words.toLocaleString()}} 词 · {{l.targets}} 项目标词</p><p>精确复现 {{l.verifiedReviews}} / {{l.reviews}} · 待分级 {{l.ungraded}} 项</p><p>复现间隔：相邻 {{l.gaps.adjacent}} · 2–3章 {{l.gaps.twoToThree}} · 4章以上 {{l.gaps.fourOrMore}}</p><p>平均 {{l.gaps.mean??'—'}} 章 · 听力 {{l.listeningQuestions}} 题 · {{l.flagged}} 章有待核查项</p></article></div><p class="sub">{{quality.notice}}</p><div class="row"><label>等级 <select v-model="qualityLevel"><option value="all">全部</option><option v-for="l in ['A2','B1','B2']" :key="l" :value="l">{{l}}</option></select></label><label>筛选 <select v-model="qualityFilter"><option value="issues">待核查章节</option><option value="ungraded">有待分级义项</option><option value="all">全部章节</option></select></label></div>
 <article v-for="c in qualityRows" :key="c.id" class="quality-card"><div class="section-title"><div><strong>{{c.id}} · {{c.title}}</strong><p class="sub">{{c.zh}} · {{c.revisionId}}</p></div><button class="quiet" :disabled="busy" @click="editQualityChapter(c.id)">进入章节编辑</button><button v-if="c.issues.some(i=>i.kind==='review-without-prior')" class="quiet" :disabled="busy" @click="repairChapter(c)">更正复现标签并发布</button></div><p>{{c.words}} 词 · 近似平均句长 {{c.averageSentenceWords}} 词 · 最长 {{c.longestSentenceWords}} 词 · 复现 {{c.verifiedReviews}} / {{c.reviews}} · 待分级 {{c.ungraded}} · 听力 {{c.listeningQuestions}} 题</p><p v-for="(issue,i) in c.issues" :key="i" class="sub"><strong>{{qualityLabels[issue.kind]||issue.kind}}</strong>：{{issue.detail}}</p><p v-if="!c.issues.length" class="sub">本次结构扫描未发现异常；仍需人工审核。</p></article><p v-if="!qualityRows.length" class="sub">暂无符合筛选条件的章节。</p></template></template><LoadingSkeleton v-else-if="busy" layout="list" label="正在扫描课程"/><p v-else class="sub">尚未读取质检报告。</p></section>
 <ContentStudioMedia ref="mediaPanel" v-else-if="tab==='assets'" :catalog="mediaCatalog" :browse-state="mediaBrowseState" @browse-state="mediaBrowseState=$event" :busy="busy" @refresh="loadMedia" @open-revision="openLifecycleRevision" @open-plan="openMediaPlan"/>
 <section v-else-if="tab==='import'" class="panel"><h2>导入内容包</h2><p class="sub">可导入新章节或批量更新现有章节。输入 format: 1 的内容 JSON，校验后只保存草稿。</p><label class="file">选择 JSON 文件<input type="file" accept=".json,application/json" @change="readImport"></label><textarea v-model="importText" rows="15" placeholder="粘贴 JSON 内容包" aria-label="JSON 内容包"></textarea><div class="row"><button class="quiet" :disabled="busy||!importText.trim()" @click="validateImport">预演导入</button><button :disabled="busy||!importText.trim()" @click="saveImport">保存为草稿</button></div></section>
 </template>
</main>
</template>
<style scoped>
.cms{align-self:flex-start;min-width:0}.cms-tabs{margin:12px 0;flex-wrap:wrap}.cms .active{background:#5268d8;color:#fff}.cms-layout{display:grid;grid-template-columns:minmax(180px,240px) minmax(0,1fr);gap:15px;align-items:start}.chapter-list{position:sticky;top:12px;max-height:calc(100vh - 24px);overflow:auto}.chapter-item{width:100%;display:grid;gap:4px;text-align:left;color:#26354a;background:transparent;border-bottom:1px solid #e5e8ef;border-radius:4px;white-space:normal;padding:12px 5px}.chapter-item.selected{background:#eef0ff;color:#4056bd}.chapter-item small{font-weight:400;font-size:11px}.cms .personalize{display:flex!important;align-items:center;gap:8px}.cms input[type=checkbox]{width:auto;flex:none}.dictionary-filters select{max-width:190px;flex:1}.sense-editor{background:#f5f6fa;padding:14px;border-radius:8px}.profile-summary{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:8px}.profile-summary>div,.profile-rows{background:#f5f6f9;border-radius:6px;padding:8px}.profile-rows p{margin:4px 0}.rewrite-table{width:100%;border-collapse:collapse;font-size:13px}.rewrite-table td,.rewrite-table th{padding:7px;text-align:left;border-bottom:1px solid #e5e8ef}.rewrite-columns{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:12px;font-size:14px;line-height:1.7}.rewrite-columns>div{min-width:0;overflow-wrap:anywhere}.cms-editor{min-width:0}@media(max-width:650px){.rewrite-columns{grid-template-columns:1fr}}.editor-fields{min-width:0;border:0;padding:0;margin:0}.editor-fields:disabled{opacity:.75}.cms .panel{margin-bottom:12px}.cms label:not(.file){display:grid;gap:5px;margin:8px 0;font-size:13px}.cms input:not([type=radio]),.cms textarea,.cms select{min-width:0;width:100%;box-sizing:border-box}.cms textarea{resize:vertical}.cms .row{flex-wrap:wrap}.cms .row>input{flex:1;min-width:120px}.cms .row>label{min-width:110px}.fields{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:8px 12px}.edit-block{border-top:1px solid #e5e8ef;padding:12px 0}.option-field{display:flex;align-items:center;gap:10px;margin:8px 0}.option-field input[type=radio]{width:18px;flex:none}.asset-grid{display:grid;grid-template-columns:repeat(3,minmax(0,1fr));gap:14px}.sense{margin:8px 0;padding:8px;border-radius:6px;background:#f5f6f9}.preview p[lang=en]{font-family:Georgia,serif;font-size:19px;line-height:1.85}.cms .section-title{flex-wrap:wrap;gap:8px}@media(max-width:950px){.cms-layout{grid-template-columns:1fr}.chapter-list{position:static;max-height:320px}.asset-grid{grid-template-columns:repeat(2,minmax(0,1fr))}}@media(max-width:500px){.fields,.asset-grid{grid-template-columns:1fr}.cms-metrics{gap:5px}.cms-metrics .panel{padding:10px}.cms-metrics small{font-size:10px}}
.quality-grid{display:grid;grid-template-columns:repeat(auto-fit,minmax(210px,1fr));gap:10px}.quality-card{border:1px solid #99999940;border-radius:10px;padding:12px;margin:10px 0}.quality-card p{font-size:13px;line-height:1.6;margin:6px 0}.quality-card h3{margin:4px 0}

.studio-header{display:flex;align-items:center;justify-content:space-between;gap:12px;flex-wrap:wrap;margin-bottom:14px}.studio-header h1{font-size:25px;margin:0}.studio-header .sub{margin:5px 0 0}.cms :deep(.section-title h2){font-size:16px}.cms :deep(.section-title>div){min-width:0}.cms :deep(.panel){min-width:0}.cms :deep(.section-title button){font-size:13px;padding:8px 12px}.cms :deep(input[type=checkbox]){width:auto;min-width:0;flex:none}.cms :deep(button:focus-visible){outline:2px solid #8593ef;outline-offset:2px}
.studio-draft-note{font-size:13px;padding:8px 12px;border:1px solid #e5e8ef;border-radius:8px}.studio-draft-note button{margin-left:6px}.studio-chapter-filters{display:grid;gap:6px;margin-top:6px}.ai-author>summary{cursor:pointer;font-weight:600}.ai-author[open]>summary{margin-bottom:10px}

 .chapter-workspace-tabs{border-top:1px solid #e5e8ef;padding-top:8px;margin-bottom:0;overflow-x:auto;flex-wrap:nowrap}.chapter-workspace-tabs button{white-space:nowrap;flex:none}.chapter-workspace-tabs button[aria-pressed=true]{background:#edf0ff;color:#344dbb;font-weight:600}
.chapter-editor-workspace{min-width:0}.chapter-editor-workspace.with-preview{display:grid;grid-template-columns:minmax(0,1.15fr) minmax(0,1fr);gap:10px;align-items:start}.chapter-live-preview{position:sticky;top:12px;max-height:calc(100vh - 24px);overflow:auto;min-width:0}.chapter-workspace-tabs{min-width:0}@media(max-width:1150px){.chapter-editor-workspace.with-preview{grid-template-columns:1fr}.chapter-live-preview{position:static;max-height:none}}
</style>
