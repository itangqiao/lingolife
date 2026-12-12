<script setup lang="ts">
import LoadingSkeleton from '../../../components/LoadingSkeleton.vue';
import ReadingSentenceCapture from '../../reading/components/ReadingSentenceCapture.vue';
import VocabularyTags from '../../vocabulary/components/VocabularyTags.vue';
import RouteBreadcrumbs from '../../../layouts/RouteBreadcrumbs.vue';
import { useRouter } from 'vue-router';
import { storyLocation } from '../../../routes/route-state';
import { discardStoryHistory, hasExplicitScroll, navigationScrollRequest } from '../../../routes/router-scroll';
import { buildVocabularyTags, type VocabularyBank } from '../../vocabulary/model/vocabulary-tags';
import { computed, nextTick, onBeforeUnmount, onMounted, onUnmounted, ref } from 'vue';
import { readReaderPreferences,writeReaderPreferences,readChapterBookmark,writeReaderPosition,clearReaderPosition,type ReaderPosition } from '../model/story-reader-state';
import StoryIllustration from '../components/StoryIllustration.vue';
import StoryCastPanel from '../components/StoryCastPanel.vue';
import StoryMedia from '../components/StoryMedia.vue';
import type { StoryMediaContent } from '../model/story-media';
import StoryChapterLibrary from '../components/StoryChapterLibrary.vue';
import SenseReviewPanel from '../../vocabulary/components/SenseReviewPanel.vue';
import SenseUsagePanel from '../../vocabulary/components/SenseUsagePanel.vue';
import StoryRolePanel from '../components/StoryRolePanel.vue';
import StoryWorldPanel from '../components/StoryWorldPanel.vue';
import StoryMissionPanel from '../components/StoryMissionPanel.vue';
import DailyRoutePanel from '../../home/components/DailyRoutePanel.vue';
import StoryListeningPanel from '../components/StoryListeningPanel.vue';
import TopicVocabularyPanel from '../../immersion/components/TopicVocabularyPanel.vue';
import { storyNavigationGroups,storyNavigationGroup,storyGroupDestinations,lastStoryDestinations,type StoryNavigationGroup,type StoryDestination,type StoryLevel } from '../model/story-dashboard';
import LearnerEvidencePanel from '../../learning/components/LearnerEvidencePanel.vue';
import { adaptiveLabels, type AdaptivePlan } from '../model/story-adaptive';
import type { LearnerEvidence } from '../../learning/model/learner-evidence';
import { senseLabels, type SenseProgress, type SenseQueue } from '../../vocabulary/model/sense-progress';
type ChapterCard={id:string;volume:number;title:string;zh:string;topic:string;words:number;status:'ready'|'locked'|'completed'};
type Level='A2'|'B1'|'B2';
type Board={level:Level;title:string;summary:string;art:string;volumes:{id:number;title:string}[];seasons:{level:string;title:string;published:boolean;completed:number;total:number}[];completed:number;chapters:ChapterCard[];adaptive:AdaptivePlan};
type Target={srsDue:boolean;senseId:string;senseProgress:SenseProgress;text:string;meaning:string;kind:'new'|'review';wordId:string|null;forms:string[];bankTerm:string|null;matchKind:'exact'|'form'|null;needsReview:boolean;recallMissed:boolean;lastEncounter:string|null;mastery:string|null;inTargetBank:boolean;senseEvidence:{level:'A1'|'A2'|'B1'|'B2';sense:string;source:string}|null};
type Evidence={total:number;recognized:number;newTokens:number;unassessed:number;recordedPercent:number;recognizedPercent:number;newPercent:number;unassessedPercent:number;topNew:{text:string;count:number}[];topUnassessed:{text:string;count:number}[]};
type Audit={wordCount:number;lengthPass:boolean;minWords:number;maxWords:number;minTargets:number;maxTargets:number;targetCount:number;targetCountPass:boolean;missing:string[];sourceCheckedTargets:number;sourceUncheckedTargets:number;reviewStatus:'editorial-draft'};
type Saved={id:string;choice:number;correct:boolean;answer:string;difficulty:string;reference:string;effect:string;correctIndex:number};
type Chapter={id:string;revisionId:string;version:number;level:Level;rate:number;title:string;zh:string;topic:string;words:number;opening:string;recall:string;evidence:Evidence;learner:LearnerEvidence;adaptive:AdaptivePlan;audit:Audit;scenes:{art:string;caption:string;paragraphs:string[];media?:StoryMediaContent}[];targets:Target[];focus:string[];question:string;options:string[];prompt:string;choices:string[];saved:Saved|null};
const board=ref<Board|null>(null),chapter=ref<Chapter|null>(null),activeWord=ref<Target|null>(null),showGlossary=ref(false),answerIndex=ref<number|null>(null),choice=ref<number|null>(null),answer=ref(''),difficulty=ref<'easy'|'right'|'hard'>('right'),id=ref(''),saved=ref<Saved|null>(null),actionBusy=ref(false),error=ref(''),speechError=ref(''),playing=ref(false);
const senseQueue=ref<SenseQueue|null>(null),senseQueueError=ref('');
const levels:Level[]=['A2','B1','B2'];
const props=defineProps<{initialDestination?:StoryDestination;initialChapterId?:string|null;initialLevel?:StoryLevel|null;initialSenseId?:string|null;banks:VocabularyBank[]}>();
const router=useRouter();
const mountedRoute=router.currentRoute.value;
let disposed=false;
const level=ref<Level>(props.initialLevel??'A2');
const focusedChapterId=ref<string|null>(null);
const emit=defineEmits<{saved:[]}>();
const tagIndex=computed(()=>buildVocabularyTags(props.banks));
const destination=ref<StoryDestination>(props.initialDestination??'overview');
const activeGroup=computed(()=>storyNavigationGroup(destination.value));
const secondaryDestinations=computed(()=>storyGroupDestinations(activeGroup.value));
const lastDestinations=lastStoryDestinations;
function selectGroup(group:StoryNavigationGroup){if(activeGroup.value.id!==group.id)goDestination(lastDestinations[group.id]??group.items[0],'navigation')}
function changeLevel(event:Event){const select=event.target as HTMLSelectElement;switchLevel(select.value);select.value=level.value}
function resumeChapter(chapterId:string){const item=board.value?.chapters.find(c=>c.id===chapterId&&c.status==='ready');if(item)open(item);else goDestination('reading')}
const sentenceCaptures=ref<InstanceType<typeof ReadingSentenceCapture>[]>([]);
const modulePanel=ref<{allowLeave:()=>boolean;hasUnsavedWork:()=>boolean}|null>(null);
// Loading a directory still disables its controls, but is not unsaved work.
const boardLoading=ref(false);
const busy=computed(()=>boardLoading.value||actionBusy.value);
function allowLeave(){
 if(actionBusy.value||recallSaving.value||wordSaving.value||!sentenceCaptures.value.every(panel=>panel.allowLeave()))return false;
 if(chapter.value&&!saved.value&&(answer.value.trim()||choice.value!==null||answerIndex.value!==null)&&!window.confirm('离开本章？未提交的答案不会保存。'))return false;
 return modulePanel.value?.allowLeave()??true;
}
function goDestination(d:StoryDestination,source:'content'|'navigation'='content'){
 if(d===destination.value)return;
 const target=storyLocation(d,{level:level.value});
 const token=source==='navigation'?navigationScrollRequest.request(router.resolve(target).fullPath,{top:window.scrollY,left:window.scrollX}):null;
 void router.push(target).then(failure=>{if(failure&&token)navigationScrollRequest.clear(token)}).catch(()=>{if(token)navigationScrollRequest.clear(token)});
}
function hasUnsavedWork(){return actionBusy.value||recallSaving.value||wordSaving.value||!!(chapter.value&&!saved.value&&(answer.value.trim()||choice.value!==null||answerIndex.value!==null))||!!modulePanel.value?.hasUnsavedWork()||sentenceCaptures.value.some(panel=>panel.hasUnsavedWork())}
defineExpose({allowLeave,hasUnsavedWork});
let audioToken=0;
function readerStorage(){try{return window.localStorage}catch{return null}}
const readerPreferences=ref(readReaderPreferences(readerStorage()));
const readingFont=computed({get:()=>readerPreferences.value.font,set:font=>{readerPreferences.value={...readerPreferences.value,font};writeReaderPreferences(readerStorage(),readerPreferences.value)}});
const highlightWords=computed({get:()=>readerPreferences.value.highlight,set:highlight=>{readerPreferences.value={...readerPreferences.value,highlight};writeReaderPreferences(readerStorage(),readerPreferences.value)}});
const showReadingTools=ref(readerPreferences.value.tools);
function toggleReadingTools(){showReadingTools.value=!showReadingTools.value;readerPreferences.value={...readerPreferences.value,tools:showReadingTools.value};writeReaderPreferences(readerStorage(),readerPreferences.value);if(!showReadingTools.value)activeWord.value=null}
const restoredPosition=ref(false),revisionNotice=ref('');
let restoringPosition=false;
let lastPosition:ReaderPosition|null=null;
let positionFrame=0;
function captureReaderPosition(){
 if(!chapter.value?.revisionId?.trim()||recallMode.value||restoringPosition)return;
 const article=document.getElementById('story-text');if(!article)return;
 const bounds=article.getBoundingClientRect();
 if(bounds.bottom<0)return;
 const readingLine=Math.min(160,window.innerHeight/3);
 let anchor='story-text';
 if(bounds.top<readingLine){
  for(const paragraph of Array.from(article.querySelectorAll<HTMLElement>('[data-reading-anchor]'))){
   if(paragraph.getBoundingClientRect().top>readingLine)break;
   anchor=paragraph.id;
  }
 }
 if(lastPosition?.revisionId===chapter.value.revisionId&&lastPosition.anchor===anchor)return;
 lastPosition={revisionId:chapter.value.revisionId,anchor};
 writeReaderPosition(readerStorage(),chapter.value.level,chapter.value.id,lastPosition);
}
function scheduleReaderPosition(){if(!positionFrame)positionFrame=requestAnimationFrame(()=>{positionFrame=0;captureReaderPosition()})}
async function restoreReaderPosition(c:Chapter){
 restoringPosition=true;restoredPosition.value=false;revisionNotice.value='';lastPosition=null;
 await nextTick();
 if(disposed||(chapter.value!==c&&chapter.value?.id!==c.id)){restoringPosition=false;return}
 const stored=readChapterBookmark(readerStorage(),c.level,c.id);
 if(stored&&c.revisionId?.trim()&&stored.revisionId!==c.revisionId){
  discardStoryHistory(mountedRoute.fullPath);
  const anchor=mountedRoute.hash?document.getElementById(mountedRoute.hash.slice(1)):null;
  const target=anchor?.closest('.story-page')?anchor:null;
  revisionNotice.value=target?'本章已更新，已定位到链接指定的位置。':'本章已更新，已从章首重新开始。';
  await nextTick();
  if(!disposed){
   if(target)target.scrollIntoView({block:'start',behavior:'instant'});
   else window.scrollTo({top:0,behavior:'instant'});
   lastPosition={revisionId:c.revisionId,anchor:'story-text'};
   writeReaderPosition(readerStorage(),c.level,c.id,lastPosition);
  }
  restoringPosition=false;return;
 }
 if(mountedRoute.hash||hasExplicitScroll(mountedRoute.fullPath)){restoringPosition=false;return}
 if(!c.revisionId?.trim()){restoringPosition=false;return}
 const target=stored&&stored.anchor!=='story-text'?document.getElementById(stored.anchor):null;
 if(target){target.scrollIntoView({block:'start',behavior:'auto'});lastPosition=stored;restoredPosition.value=true}
 else{window.scrollTo({top:0,behavior:'auto'});lastPosition={revisionId:c.revisionId,anchor:'story-text'}}
 restoringPosition=false;
}
function restartReading(){
 if(!chapter.value)return;
 clearReaderPosition(readerStorage(),chapter.value.level,chapter.value.id);
 restoredPosition.value=false;lastPosition={revisionId:chapter.value.revisionId,anchor:'story-text'};
 window.scrollTo({top:0,behavior:'auto'});
}
const readingStages=[{id:'story-text',title:'阅读正文'},{id:'story-recall',title:'合书回忆'},{id:'story-understanding',title:'理解故事'},{id:'story-response',title:'英语回应'},{id:'story-choice',title:'剧情选择'}] as const;
function jumpToStage(stage:string,control?:string){
 const target=document.getElementById(stage);
 target?.scrollIntoView({block:'start',behavior:'auto'});
 (control?target?.querySelector<HTMLElement>(control)??target:target)?.focus({preventScroll:true});
}
const missingRequirements=computed(()=>[
 ...(answerIndex.value===null?[{stage:'story-understanding',label:'理解题',control:'button.option'}]:[]),
 ...(!answer.value.trim()?[{stage:'story-response',label:'英文回应',control:'textarea'}]:[]),
 ...(choice.value===null?[{stage:'story-choice',label:'剧情选择',control:'button.option'}]:[]),
]);
const completionError=ref('');
const directoryRefresh=ref<'ready'|'loading'|'failed'>('ready');
const completionHeading=ref<HTMLElement|null>(null);
function focusCompletionIfLost(){
 if(!disposed&&document.activeElement===document.body)completionHeading.value?.focus({preventScroll:true});
}
let recallReturnScroll=0;
const vocabularyPanel=ref<HTMLElement|null>(null);
const wordFeedback=ref(''),wordSaving=ref(false),wordFromBody=ref(false);
let pendingWordRequests=0;
const recallMode=ref(false),recallCards=ref<Target[]>([]),recallIndex=ref(0),recallRevealed=ref(false),recallResults=ref<{text:string;known:boolean;recorded:boolean}[]>([]),recallError=ref(''),recallSaving=ref(false);
const recallCard=computed(()=>recallCards.value[recallIndex.value]);
const recallKnown=computed(()=>recallResults.value.filter(r=>r.known).length);
function startRecall(){if(!chapter.value||recallSaving.value||wordSaving.value)return;captureReaderPosition();recallReturnScroll=window.scrollY;stop();activeWord.value=null;showGlossary.value=false;const candidates=[...focusTargets.value,...chapter.value.targets.filter(t=>!chapter.value?.focus.includes(t.text))];recallCards.value=candidates.filter((t,i)=>candidates.findIndex(w=>w.text===t.text)===i).slice(0,chapter.value.adaptive.recallLimit);recallIndex.value=0;recallRevealed.value=false;recallResults.value=[];recallError.value='';recallMode.value=true;window.scrollTo({top:0,behavior:'auto'})}
async function assessRecall(known:boolean){const c=chapter.value,w=recallCard.value;if(!c||!w||!recallRevealed.value||recallSaving.value)return;recallSaving.value=true;recallError.value='';try{let recorded=false;{const response=await api<{recorded:boolean}>('/'+encodeURIComponent(c.id)+'/encounter',{revisionId:c.revisionId,target:w.text,kind:known?'story_recall_known':'story_recall_missed'});recorded=response.recorded;if(!recorded)throw Error('回忆记录未保存，请重试');}if(chapter.value?.id!==c.id||!recallMode.value)return;recallResults.value.push({text:w.text,known,recorded});recallIndex.value++;recallRevealed.value=false}catch(e){recallError.value=e instanceof Error?e.message:'保存失败'}finally{recallSaving.value=false}}
function closeRecall(){if(recallSaving.value)return;restoringPosition=true;recallMode.value=false;recallError.value='';void nextTick(()=>{window.scrollTo({top:recallReturnScroll,behavior:'auto'});restoringPosition=false})}
async function recordWord(w:Target,kind:'story_lookup'|'story_understood'){const c=chapter.value;if(!c)return;pendingWordRequests++;wordSaving.value=true;wordFeedback.value='';try{const result=await api<{recorded:boolean}>('/'+encodeURIComponent(c.id)+'/encounter',{revisionId:c.revisionId,target:w.text,kind});if(chapter.value?.id===c.id&&activeWord.value?.text===w.text)wordFeedback.value=result.recorded?(kind==='story_lookup'?'已记录本次查词':'已记录自评理解'):'反馈未保存'}catch(e){if(chapter.value?.id===c.id&&activeWord.value?.text===w.text)wordFeedback.value=e instanceof Error?e.message:'记录失败'}finally{pendingWordRequests--;wordSaving.value=pendingWordRequests>0}}
function selectWord(w:Target,fromBody=false){activeWord.value=w;showReadingTools.value=true;wordFeedback.value='';wordFromBody.value=fromBody;void nextTick(()=>{if(vocabularyPanel.value)vocabularyPanel.value.scrollTop=0});if(fromBody)void recordWord(w,'story_lookup')}

const current=computed(()=>board.value?.chapters.find(c=>c.status==='ready'));
function openLibraryChapter(id:string){const item=board.value?.chapters.find(c=>c.id===id);if(item&&item.status!=='locked')open(item)}
const volumes=computed(()=>(board.value?.volumes||[]).map(v=>({...v,chapters:board.value?.chapters.filter(c=>c.volume===v.id)||[]})));
const nextChapter=computed(()=>{const list=board.value?.chapters||[];const index=list.findIndex(c=>c.id===chapter.value?.id);const next=list[index+1];return index>=0&&next&&next.status!=='locked'?next:undefined});
const matched=computed(()=>chapter.value?.targets.filter(t=>t.wordId).length??0);
const focusTargets=computed(()=>{const c=chapter.value;return c?c.focus.flatMap(term=>c.targets.filter(t=>t.text===term)):[]});
async function api<T>(path:string,body?:unknown):Promise<T>{const r=await fetch('/api/story'+path,body===undefined?{}:{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify(body)});const b=await r.json();if(!r.ok)throw Error(Array.isArray(b.message)?b.message.join('；'):b.message||'请求失败');return b}
async function run(fn:()=>Promise<void>,pending=actionBusy){
 if(busy.value)return;
 pending.value=true;error.value='';
 try{await fn()}
 catch(e){if(!disposed)error.value=e instanceof Error?e.message:'操作失败'}
 finally{pending.value=false}
}
async function loadBoard(){
 const result=await api<Board>('?level='+level.value);
 if(disposed)return;
 board.value=result;senseQueue.value=null;senseQueueError.value='';
 if(destination.value==='review')try{
  const queue=await api<SenseQueue>('/senses?level='+level.value);
  if(!disposed)senseQueue.value=queue;
 }catch(e){if(!disposed)senseQueueError.value=e instanceof Error?e.message:'义项反馈暂不可用'}
}
function switchLevel(next:string){if(!levels.includes(next as Level)||next===level.value)return;void router.push(storyLocation('overview',{level:next as Level})).catch(()=>{})}
function stop(){audioToken++;playing.value=false;if('speechSynthesis' in window)window.speechSynthesis.cancel()}
function speak(text:string){stop();speechError.value='';if(!('speechSynthesis' in window)){speechError.value='浏览器不支持朗读';return}const token=audioToken;const u=new SpeechSynthesisUtterance(text);u.lang='en-NZ';u.rate=chapter.value?.rate??.83;u.onstart=()=>{if(token===audioToken)playing.value=true};u.onend=()=>{if(token===audioToken)playing.value=false};u.onerror=()=>{if(token===audioToken){playing.value=false;speechError.value='朗读未完成'}};speechSynthesis.speak(u)}
function open(c:ChapterCard){if(c.status==='locked'||recallSaving.value||wordSaving.value)return;void router.push(storyLocation('reading',{level:level.value,chapter:c.id})).catch(()=>{})}
function loadChapter(c:ChapterCard){if(c.status==='locked')return;void run(async()=>{captureReaderPosition();stop();recallMode.value=false;chapter.value=await api<Chapter>('/'+encodeURIComponent(c.id));saved.value=chapter.value.saved;answerIndex.value=null;choice.value=saved.value?.choice??null;answer.value=saved.value?.answer??'';difficulty.value=(saved.value?.difficulty as typeof difficulty.value)||'right';id.value=crypto.randomUUID();activeWord.value=null;wordFromBody.value=false;wordFeedback.value='';showGlossary.value=false;showReadingTools.value=readerPreferences.value.tools;await restoreReaderPosition(chapter.value)})}
function back(){if(busy.value||recallSaving.value||wordSaving.value)return;if(recallMode.value){closeRecall();return;}void router.push(storyLocation('reading',{level:level.value})).catch(()=>{})}
async function refreshCompletionDirectory(){
 directoryRefresh.value='loading';
 try{await loadBoard();directoryRefresh.value='ready'}
 catch{directoryRefresh.value='failed'}
}
function retryCompletionDirectory(){
 if(!saved.value||directoryRefresh.value!=='failed')return;
 void run(async()=>{await refreshCompletionDirectory();await nextTick();focusCompletionIfLost()});
}
function complete(){
 const c=chapter.value;
 if(!c||saved.value||busy.value||choice.value===null||answerIndex.value===null||!answer.value.trim())return;
 const payload={id:id.value,revisionId:c.revisionId,choice:choice.value,answerIndex:answerIndex.value,answer:answer.value,difficulty:difficulty.value};
 void run(async()=>{
  completionError.value='';
  try{saved.value=await api<Saved>('/'+encodeURIComponent(c.id)+'/complete',payload)}
  catch(e){completionError.value=e instanceof Error?e.message:'保存失败，请重试';return}
  const refresh=refreshCompletionDirectory();
  await nextTick();
  focusCompletionIfLost();
  await refresh;
 });
}
function escapeRegex(s:string){return s.replace(/[.*+?^${}()|[\]\\]/g,'\\$&')}
function pieces(text:string){const targets=chapter.value?.targets||[];if(!targets.length)return [{text,target:null as Target|null}];const pattern=new RegExp('(^|[^A-Za-z0-9_])('+[...new Set(targets.flatMap(t=>t.forms))].map(t=>escapeRegex(t)).sort((a,b)=>b.length-a.length).join('|')+')(?=$|[^A-Za-z0-9_])','gi');const out:{text:string;target:Target|null}[]=[];let last=0;for(const m of text.matchAll(pattern)){const start=(m.index??0)+m[1].length;const target=targets.find(t=>t.text.toLowerCase()===m[2].toLowerCase())||targets.find(t=>t.forms.includes(m[2].toLowerCase()))||null;if(start>last)out.push({text:text.slice(last,start),target:null});out.push({text:m[2],target});last=start+m[2].length}if(last<text.length)out.push({text:text.slice(last),target:null});return out}
async function openInitialChapter(){
  if(busy.value)return;
  await run(loadBoard,boardLoading);
  if(disposed||props.initialDestination==='role'||!props.initialChapterId||!board.value)return;
  const id=props.initialChapterId;
  const target=board.value.chapters.find(c=>c.id===id);
  if(!target){error.value='该故事章节当前不可用';return}
  if(target.status==='locked'){
    destination.value='reading';
    focusedChapterId.value=id;
    error.value='已定位到对应章节；请先完成前置章节以解锁。';
    await nextTick();
    if(!disposed&&!mountedRoute.hash&&!hasExplicitScroll(mountedRoute.fullPath))document.getElementById('story-chapter-'+id)?.scrollIntoView({block:'center'});
    return;
  }
  destination.value='reading';
  loadChapter(target);
}
onMounted(()=>{try{if(!props.initialLevel){const stored=localStorage.getItem('lingolife-story-level');if(levels.includes(stored as Level))level.value=stored as Level}else localStorage.setItem('lingolife-story-level',level.value)}catch{}lastDestinations[storyNavigationGroup(destination.value).id]=destination.value;void openInitialChapter();window.addEventListener('scroll',scheduleReaderPosition,{passive:true});window.addEventListener('pagehide',captureReaderPosition)});
onBeforeUnmount(()=>{disposed=true;captureReaderPosition();window.removeEventListener('scroll',scheduleReaderPosition);window.removeEventListener('pagehide',captureReaderPosition);if(positionFrame)cancelAnimationFrame(positionFrame)});onUnmounted(stop);
</script>
<template>
<main class="story-page" :data-route-loading="busy?'':undefined">
<header v-if="chapter" class="reader-header"><div><RouteBreadcrumbs include-current/><h1>{{recallMode?'合书回忆':chapter.zh}}</h1></div><button class="quiet" :disabled="busy||recallSaving||wordSaving" @click="back">{{recallMode?'返回章节':'返回章节目录'}}</button></header>
<header v-else class="workbench-header"><RouteBreadcrumbs include-current/><h1 class="visually-hidden">英语人生</h1><label class="level-control"><select aria-label="学习等级" :value="level" :disabled="busy||!board" @change="changeLevel"><template v-if="board"><option v-for="s in board.seasons" :key="s.level" :value="s.level" :disabled="!s.published">{{s.level}} · {{s.title}}{{s.published?'':'（尚未发布）'}}</option></template><option v-else :value="level">{{level}}</option></select></label></header>
<p v-if="chapter&&error" role="alert" class="notice error">{{error}}</p>
<template v-if="!chapter">
<nav class="story-workbench-nav" aria-label="英语人生功能">
 <div class="primary-nav" role="group" aria-label="功能分类"><button v-for="g in storyNavigationGroups" :key="g.id" :class="{active:activeGroup.id===g.id}" :aria-pressed="activeGroup.id===g.id" :disabled="busy" @click="selectGroup(g)">{{g.title}}</button></div>
 <div v-if="secondaryDestinations.length>1" class="secondary-nav" role="group" :aria-label="activeGroup?.title"><button v-for="d in secondaryDestinations" :key="d.id" :class="{active:destination===d.id}" :aria-pressed="destination===d.id" :disabled="busy" @click="goDestination(d.id,'navigation')">{{d.title}}</button></div>
</nav>
<p v-if="error" role="alert" class="notice error">{{error}}</p>
<button v-if="!busy&&(!board||error&&props.initialChapterId&&!focusedChapterId)" class="quiet retry-board" @click="openInitialChapter">重新载入故事</button>
<DailyRoutePanel v-if="destination==='overview'" :level="level" :season-art="board?.art" :navigation-busy="busy" @go="goDestination" @resume="resumeChapter" /><StoryMissionPanel v-else-if="destination==='missions'" ref="modulePanel" :level="level" /><template v-else-if="destination==='review'"><SenseReviewPanel ref="modulePanel" :level="level" /><section v-if="senseQueue" class="panel"><h2>义项复现清单 · {{level}}</h2><p class="sub">共 {{senseQueue.total}} 项有遗漏反馈的具体义项（最多显示30项）。{{senseQueue.notice}}</p><p v-if="!senseQueue.items.length" class="sub">当前没有义项遗漏记录。</p><div v-for="w in senseQueue.items" :key="w.senseId" class="vocab-item"><strong>{{w.text}} · {{w.meaning}}</strong><small>{{w.cefr||'等级待核查'}} · {{senseLabels[w.progress.status]}} · {{w.progress.contexts}} 个章节语境 · 自评记得 {{w.progress.known}} / 遗漏 {{w.progress.missed}}</small></div></section><p v-else-if="senseQueueError" class="sub">{{senseQueueError}}</p></template><TopicVocabularyPanel v-else-if="destination==='topics'" ref="modulePanel" :level="level" @saved="emit('saved')" /><StoryListeningPanel v-else-if="destination==='listening'" ref="modulePanel" :level="level" /><SenseUsagePanel v-else-if="destination==='usage'" ref="modulePanel" :level="level" /><StoryWorldPanel v-else-if="destination==='world'" ref="modulePanel" :level="level" /><StoryRolePanel v-else-if="destination==='role'" ref="modulePanel" :level="level" :initial-chapter-id="props.initialChapterId" :initial-sense-id="props.initialSenseId" /><template v-else-if="destination==='reading'">
<StoryChapterLibrary v-if="board" :level="level" :title="board.title" :summary="board.summary" :art="board.art" :completed="board.completed" :total="board.chapters.length" :volumes="volumes" :current="current" :busy="busy" :focused-chapter-id="focusedChapterId" @open="openLibraryChapter"/>
<LoadingSkeleton v-else-if="busy" layout="reader" label="正在读取故事章节" />
</template>
</template>
<template v-else>
<section v-if="recallMode" class="panel recall-panel"><div class="section-title"><h2>合书回忆 · {{chapter.title}}</h2><button class="quiet" :disabled="recallSaving" @click="closeRecall">返回正文</button></div><p class="sub">正文和词表已隐藏。先在心中说出本章语境中的含义，再翻看释义并自评；无需拼写。</p><template v-if="recallCard"><p class="sub">{{recallIndex+1}} / {{recallCards.length}}</p><div class="recall-card"><strong lang="en">{{recallCard.text}}</strong><button v-if="!recallRevealed" @click="recallRevealed=true">显示释义</button><template v-else><p>{{recallCard.meaning}}</p><p v-if="recallCard.senseEvidence" class="sub">{{recallCard.senseEvidence.sense}}</p><div class="row"><button :disabled="recallSaving" class="quiet" @click="assessRecall(false)">没想起来</button><button :disabled="recallSaving" @click="assessRecall(true)">想起来了</button></div></template></div><p v-if="!recallCard.wordId" class="sub">该词尚无个人词库条目，回忆结果仍保存到本章。</p><p v-if="recallError" role="alert" class="notice error">{{recallError}}</p></template><template v-else><h3>本次回忆：{{recallKnown}} / {{recallResults.length}} 项自评记得</h3><div v-for="result in recallResults" :key="result.text" class="recall-result"><span>{{result.text}}</span><span>{{result.known?'记得':'待复现'}} · {{result.recorded?'已保存':'仅本次显示'}}</span></div><button @click="closeRecall">回到章节练习</button></template></section>
<template v-else>
<div class="reader-toolbar" aria-label="阅读工具">
 <nav class="reader-stages" aria-label="本章学习步骤"><button v-for="(stage,i) in readingStages" :key="stage.id" type="button" @click="jumpToStage(stage.id)"><span>{{i+1}}</span>{{stage.title}}</button></nav>
 <div class="reader-controls" role="group" aria-label="阅读显示设置"><button type="button" :aria-pressed="readingFont==='large'" @click="readingFont=readingFont==='large'?'normal':'large'">{{readingFont==='large'?'标准字号':'放大字号'}}</button><button type="button" :aria-pressed="highlightWords" @click="highlightWords=!highlightWords">重点词高亮</button><button type="button" :aria-pressed="showReadingTools" @click="toggleReadingTools">词汇辅助</button><button type="button" @click="restartReading">回到开头</button></div>
</div>
<p v-if="revisionNotice" class="reader-resume sub" role="status">{{revisionNotice}}</p>
<p v-else-if="restoredPosition" class="reader-resume sub" role="status">已恢复上次阅读段落 · 仅保存在当前浏览器</p>
<div class="reading-layout" :class="{'reader-focus':!showReadingTools}"><article id="story-text" tabindex="-1" class="panel story-article" :class="{'reader-large':readingFont==='large','no-highlight':!highlightWords}"><p class="eyebrow">CHAPTER {{chapter.id.slice(-2)}} · 目标 {{chapter.level}}</p><h2>{{chapter.title}}</h2><p class="sub">{{chapter.zh}} · {{chapter.words}} 词（正文） · {{chapter.topic}}</p><div v-if="chapter.opening" class="opening"><span class="sub">承接上一章的选择</span><p lang="en">{{chapter.opening}}</p></div>
<div v-if="chapter.recall" class="opening"><span class="sub">之前的决定</span><p lang="en">{{chapter.recall}}</p></div><StoryCastPanel :level="chapter.level"/><section v-for="(scene,i) in chapter.scenes" :key="i"><StoryMedia v-if="scene.media" :media="scene.media" :caption="scene.caption"/><StoryIllustration v-else :art="scene.art" :caption="scene.caption"/><div class="scene-toolbar"><span>场景 {{i+1}} / {{chapter.scenes.length}}</span><button class="quiet" :disabled="playing" @click="speak(scene.paragraphs.join(' '))">朗读本节</button><button v-if="playing" class="quiet" @click="stop">停止</button></div><p v-for="(paragraph,j) in scene.paragraphs" :id="'reader-p-'+i+'-'+j" data-reading-anchor :key="j" lang="en" class="story-paragraph"><template v-for="(part,k) in pieces(paragraph)" :key="k"><button v-if="part.target" type="button" class="story-word" :class="{focus:chapter.focus.includes(part.target.text)}" @click="selectWord(part.target,true)">{{part.text}}</button><template v-else>{{part.text}}</template></template></p><ReadingSentenceCapture ref="sentenceCaptures" :key="chapter.revisionId+'-sentence-'+i" :text="scene.paragraphs.join('\n\n')" :title="chapter.title" :source="'LingoLife 故事 '+chapter.id+' · '+chapter.revisionId+' · 场景 '+(i+1)"/></section><p v-if="speechError" role="alert" class="sub">{{speechError}}</p>
</article><aside v-show="showReadingTools" ref="vocabularyPanel" class="panel vocab-panel" aria-label="词汇辅助"><h2>本章重点词</h2><div v-if="activeWord" class="active-word" role="region" aria-label="当前词卡"><div class="row"><strong>{{activeWord.text}}</strong><button class="quiet" @click="activeWord=null">关闭</button></div><VocabularyTags v-if="activeWord.wordId" :tags="tagIndex.get(activeWord.wordId)"/><p>{{activeWord.meaning}}</p><p class="sub">{{senseLabels[activeWord.senseProgress.status]}} · 历史自评记得 {{activeWord.senseProgress.known}} / 遗漏 {{activeWord.senseProgress.missed}}。记录仅对应本处义项。</p><p v-if="activeWord.matchKind==='form'" class="sub">关联词库词形：{{activeWord.bankTerm}}（词形关联，具体义项仍需判断）</p><button class="quiet" @click="speak(activeWord.text)">朗读</button><button v-if="wordFromBody" class="quiet" :disabled="wordSaving" @click="recordWord(activeWord,'story_understood')">我已理解本处含义</button><p v-if="wordFeedback" role="status" class="sub">{{wordFeedback}}</p></div><details class="adaptive-plan"><summary>{{adaptiveLabels[chapter.adaptive.mode]}} · 学习依据</summary><p class="sub">依据此前 {{chapter.adaptive.chapters}} 章 · 理解题 {{chapter.adaptive.accuracy===null?'暂无':chapter.adaptive.accuracy+'%'}} · 回忆自评 {{chapter.adaptive.recallRate===null?'暂无':chapter.adaptive.recallRate+'%'}}（{{chapter.adaptive.recallCount}} 项）</p><p v-for="reason in chapter.adaptive.reasons" :key="reason" class="sub">{{reason}}</p><p class="sub">本章最多 {{chapter.adaptive.focusLimit}} 项重点词 · {{chapter.adaptive.recallLimit}} 张回忆卡。{{chapter.adaptive.notice}}</p><p class="sub">依据同等级近期学习反馈调整重点词数量；已发布正文保持固定。</p></details><p class="sub">个人词库匹配 {{matched}} / {{chapter.targets.length}} 项；优先学习当前目标词库中的词。</p><div v-for="w in focusTargets" :key="w.text" class="vocab-item"><button type="button" class="focus-word-link" @click="selectWord(w)">{{w.text}}</button><VocabularyTags v-if="w.wordId" :tags="tagIndex.get(w.wordId)"/><span>{{w.meaning}}</span><small>{{senseLabels[w.senseProgress.status]}} · {{w.senseProgress.contexts}} 个章节语境<span v-if="w.srsDue"> · FSRS 已到期</span></small><small>{{w.kind==='review'?'跨章复现':'本章引入'}}<span v-if="w.recallMissed"> · 回忆遗漏</span><span v-else-if="w.needsReview"> · 查词后待复现</span> · {{w.mastery==='NEW'?'个人词级生词':w.mastery?'已在词库':'词级状态未知'}}</small><small><a v-if="w.senseEvidence" :href="w.senseEvidence.source" target="_blank" rel="noopener noreferrer">{{w.senseEvidence.level}} · {{w.senseEvidence.sense}}</a><span v-else>义项等级待核查</span></small></div><button class="quiet" :aria-expanded="showGlossary" @click="showGlossary=!showGlossary">全部词卡</button><div v-if="showGlossary"><button v-for="w in chapter.targets" :key="w.text" class="quiet word-link" @click="selectWord(w)">{{w.text}} · {{w.meaning}}</button></div><p class="sub">目标 {{chapter.level}} 为编辑目标；全文与具体词义尚待完整等级审核。</p><details class="chapter-audit"><summary>本章词汇证据与难度检查</summary><LearnerEvidencePanel :evidence="chapter.learner" /><p class="sub">正文篇幅 {{chapter.audit.lengthPass?'符合':'超出'}} {{chapter.audit.minWords}}–{{chapter.audit.maxWords}} 词；重点词 {{chapter.audit.targetCount}} 项，义项出处已核查 {{chapter.audit.sourceCheckedTargets}} 项，待核查 {{chapter.audit.sourceUncheckedTargets}} 项。完整 CEFR 审核仍待完成。</p></details></aside></div>
<div class="chapter-learning"><div class="learning-heading"><p class="eyebrow">READ · RECALL · RESPOND</p><h2>完成本章学习</h2><p class="sub">回忆重点词，理解情节，作出回应与选择。</p></div><section id="story-recall" tabindex="-1" class="panel learning-stage"><h2><span>02</span>合书回忆 <small class="sub">选做</small></h2><p>读完正文后，花几分钟回忆本章重点词的含义。遗漏词在后续章节再次出现时会优先列入学习重点。</p><button :disabled="busy||wordSaving" @click="startRecall">开始 {{Math.min(chapter.adaptive.recallLimit,chapter.targets.length)}} 张回忆卡 →</button></section>
<section id="story-understanding" tabindex="-1" class="panel learning-stage"><h2><span>03</span>理解故事</h2><p lang="en">{{chapter.question}}</p><div class="options"><button v-for="(opt,i) in chapter.options" :key="i" class="quiet option" :class="{selected:answerIndex===i,correct:saved&&saved.correctIndex===i}" :disabled="!!saved||busy" @click="answerIndex=i">{{opt}}</button></div><p v-if="saved" role="status">{{saved.correct?'本章理解题正确':'参考答案已标出。'}}</p></section>
<section id="story-response" tabindex="-1" class="panel learning-stage"><h2><span>04</span>用英语回应</h2><p lang="en">{{chapter.prompt}}</p><textarea v-model="answer" :disabled="!!saved||busy" aria-label="英文回应" rows="4" maxlength="2000" placeholder="Write your response in English…"></textarea><div v-if="saved"><p class="sub">参考表达 · 自评对照</p><p lang="en">{{saved.reference}}</p></div></section>
<section id="story-choice" tabindex="-1" class="panel learning-stage"><h2><span>05</span>你的下一步</h2><p class="sub">这个选择将写入下一章开头，并保存在本地数据库。</p><div class="options"><button v-for="(opt,i) in chapter.choices" :key="i" class="quiet option" :class="{selected:choice===i}" :disabled="!!saved||busy" @click="choice=i">{{opt}}</button></div><template v-if="!saved"><h3>这章对你而言如何？</h3><div class="row"><button v-for="item in [{v:'easy',label:'偏简单'},{v:'right',label:'刚刚好'},{v:'hard',label:'偏难'}] as const" :key="item.v" class="quiet" :class="{selected:difficulty===item.v}" :aria-pressed="difficulty===item.v" @click="difficulty=item.v">{{item.label}}</button></div><p class="sub">自评、理解题和实际回忆反馈共同影响后续学习节奏。</p></template>
 <div class="chapter-completion" aria-labelledby="story-completion-heading">
  <h3 id="story-completion-heading" ref="completionHeading" tabindex="-1">{{saved?'本章已保存':'提交本章'}}</h3>
  <template v-if="!saved">
   <div v-if="missingRequirements.length">
    <p class="sub">还差 {{missingRequirements.length}} 项。点击可直接补上：</p>
    <div class="row" role="group" aria-label="未完成项目">
     <button v-for="item in missingRequirements" :key="item.stage" type="button" class="quiet" :disabled="busy" @click="jumpToStage(item.stage,item.control)">{{item.label}}</button>
    </div>
   </div>
   <p v-if="completionError" role="alert" class="notice error">保存未确认：{{completionError}}</p>
   <button type="button" :disabled="busy||missingRequirements.length>0" @click="complete">{{actionBusy?'正在保存…':'完成本章并保存选择 →'}}</button>
  </template>
  <template v-else>
   <p v-if="saved.effect" role="status">{{saved.effect}}</p>
   <p v-if="directoryRefresh==='loading'" role="status" class="sub">正在刷新目录…</p>
   <p v-else-if="directoryRefresh==='failed'" role="status" class="sub">目录暂时无法刷新。答案已保存，无需再次提交。</p>
   <div class="row">
    <button type="button" class="quiet" :disabled="busy" @click="jumpToStage('story-understanding')">看理解题解析</button>
    <button v-if="directoryRefresh==='failed'" type="button" :disabled="busy" @click="retryCompletionDirectory">重试刷新目录</button>
    <button v-if="directoryRefresh==='ready'&&nextChapter" type="button" :disabled="busy" @click="open(nextChapter)">继续下一章 →</button>
    <button v-else class="quiet" type="button" :disabled="busy" @click="back">返回目录</button>
   </div>
  </template>
 </div>
</section></div>
</template>
</template>
</main>
</template>
<style scoped>
.visually-hidden{position:absolute;width:1px;height:1px;overflow:hidden;clip-path:inset(50%);white-space:nowrap}
.recall-panel{max-width:720px;margin:0 auto}.recall-card{display:grid;justify-items:center;gap:18px;text-align:center;border:1px solid #e1e5eb;border-radius:12px;padding:32px 16px;margin:20px 0}.recall-card strong{font-family:Georgia,serif;font-size:28px;overflow-wrap:anywhere}.recall-card p{margin:0}.recall-result{display:flex;justify-content:space-between;gap:12px;border-bottom:1px solid #e5e8ee;padding:10px 0}.recall-result:last-of-type{margin-bottom:16px}.chapter-audit{margin-top:14px;border-top:1px solid #e5e8ef;padding-top:12px}.chapter-audit summary{cursor:pointer;font-size:13px;font-weight:600}.evidence-bar{display:flex;height:10px;border-radius:6px;overflow:hidden;background:#e9edf3}.evidence-bar i.recognized{background:#398c72}.evidence-bar i.new{background:#d9a44d}.evidence-bar i.unassessed{background:#c0c8d4}.evidence-key{display:flex;flex-direction:column;gap:5px;margin-top:9px;font-size:12px}.evidence-key span{display:flex;justify-content:space-between}.story-page{align-self:flex-start;min-width:0;margin:0 auto}:global(html:has(.story-page)){scrollbar-gutter:stable}.vocab-item small{font-size:12px;font-weight:400}.reading-layout{display:grid;grid-template-columns:minmax(0,1fr) 250px;gap:18px;align-items:start}.story-article h2{font-family:Georgia,serif;font-size:30px}.story-paragraph{font-family:Georgia,'Times New Roman',serif;font-size:19px;line-height:1.9;color:inherit;overflow-wrap:anywhere;margin:16px 0}.story-word{display:inline;padding:0 1px;font:inherit;background:transparent;color:inherit;border:0;border-bottom:1px dotted #8b97a8;border-radius:0}.story-word.focus{background:#f9eac3;color:#473719;border-radius:3px}.opening{border-left:3px solid #899bd3;padding:8px 14px;background:#f3f5fa}.vocab-item{display:flex;flex-direction:column;gap:4px;border-bottom:1px solid #e5e8ef;padding:10px 0}.vocab-item small{color:#697484}.active-word{background:#edf0ff;border-radius:8px;padding:10px;margin-top:12px}.word-link{display:block;text-align:left;width:100%;margin-top:5px}.options{display:grid;gap:8px;margin:12px 0}.option{text-align:left;white-space:normal;border:1px solid #e0e5ea}.selected,.option.selected{background:#5268d8;color:#fff}.option.correct{background:#dff2e7;color:#186448;opacity:1}.story-page textarea{width:100%;resize:vertical}.story-page .row{flex-wrap:wrap}.story-page [lang=en]{overflow-wrap:anywhere}@media(max-width:950px){.reading-layout{grid-template-columns:1fr}.vocab-panel{order:-1}.active-word{position:fixed;z-index:60;bottom:14px;left:14px;right:14px;box-shadow:0 5px 24px #27335333;border:1px solid #bac4e1;max-width:420px;margin:0 auto;padding:15px}}@media(max-width:600px){.story-paragraph{font-size:17px}}
.workbench-header{display:flex;align-items:center;justify-content:flex-start;margin-bottom:12px}.level-control{display:flex;align-items:center;min-width:0;max-width:100%}.level-control select{width:fit-content;max-width:min(100%,320px);min-height:44px;font-weight:600;color:#344b92}.retry-board{margin-bottom:12px}.story-workbench-nav{margin-bottom:18px}.primary-nav,.secondary-nav{display:flex;align-items:center;gap:6px;overflow-x:auto;scrollbar-width:thin}.primary-nav{border-bottom:1px solid #dce1ea}.primary-nav button,.secondary-nav button{background:transparent;color:#59677a;white-space:nowrap;flex-shrink:0;min-height:44px}.primary-nav button{border-radius:0;padding:11px 15px;border-bottom:3px solid transparent}.primary-nav button.active{color:#344dbb;border-bottom-color:#5268d8;background:transparent}.secondary-nav{padding:10px 0 0;gap:8px}.secondary-nav button{min-height:38px;padding:8px 13px;font-size:13px}.secondary-nav button.active{background:#e8edff;color:#344dbb}.primary-nav button:hover,.secondary-nav button:hover{color:#344dbb}.primary-nav button:focus-visible,.secondary-nav button:focus-visible{outline-offset:-3px}
@media(max-width:800px){.workbench-header{margin-bottom:10px}.level-control select{max-width:100%}.primary-nav button{padding:10px 12px;font-size:14px}.story-workbench-nav{margin-bottom:16px}}

.reader-header{align-items:center;margin-bottom:16px}.reader-header .eyebrow{margin:0 0 5px}.reader-header h1{font-size:25px}.reader-toolbar{display:grid;gap:8px;margin-bottom:16px;padding:10px 12px;background:#fff;border:1px solid #e3e7ee;border-radius:12px}.reader-stages,.reader-controls{display:flex;gap:4px;align-items:center;overflow-x:auto;scrollbar-width:thin}.reader-stages button,.reader-controls button{display:flex;gap:7px;align-items:center;white-space:nowrap;min-height:38px;background:transparent;color:#59677a;padding:6px 10px;font-size:13px}.reader-stages button span{display:grid;place-items:center;width:20px;height:20px;border-radius:50%;background:#edf0fc;color:#344dbb;font-size:11px}.reader-controls{border-top:1px solid #edf0f3;padding-top:6px}.reader-controls button[aria-pressed=true]{background:#edf0fc;color:#344dbb}.reader-stages button:hover,.reader-controls button:hover{color:#344dbb}.reading-layout{grid-template-columns:minmax(0,1fr) minmax(220px,270px);gap:18px}.reading-layout.reader-focus{grid-template-columns:minmax(0,1fr)}.story-article{margin-bottom:0;padding:clamp(18px,3.5vw,36px);min-width:0}.story-article>.eyebrow{margin-top:0;color:#59677a}.story-article h2{font-size:clamp(26px,3vw,34px);line-height:1.2;overflow-wrap:anywhere}.story-article :deep(figure){margin:22px 0 8px}.story-article :deep(svg){border-radius:10px;display:block;width:100%;height:auto}.story-paragraph{max-width:72ch;margin:18px auto;font-size:20px;line-height:1.85}.reader-large .story-paragraph{font-size:24px}.no-highlight .story-word.focus{background:transparent;color:inherit}.scene-toolbar{display:flex;align-items:center;gap:8px;flex-wrap:wrap;padding:5px 0}.scene-toolbar>span{flex:1;color:#59677a;font-size:12px}.scene-toolbar button{font-size:12px;padding:7px 10px}.vocab-panel{width:100%;flex-shrink:1;min-width:0;padding:16px;gap:10px;position:sticky;top:12px;max-height:calc(100dvh - 24px);overflow-y:auto}.vocab-panel .adaptive-plan{font-size:13px;color:#59677a}.vocab-panel summary{cursor:pointer}.focus-word-link{background:transparent;color:#344dbb;text-align:left;padding:2px 0;font-size:15px;align-self:flex-start}.active-word{margin:0;padding:12px}.active-word .row{justify-content:space-between}.active-word .quiet{padding:7px 9px;margin-top:4px;font-size:12px}.chapter-learning{max-width:800px;margin:24px auto 0;display:grid;gap:14px}.learning-heading{padding:6px 0}.learning-heading .eyebrow{margin:0 0 4px;color:#59677a}.learning-stage{margin:0;scroll-margin-top:16px}.learning-stage h2{display:flex;gap:10px;align-items:center}.learning-stage h2 span{display:grid;place-items:center;width:28px;height:28px;background:#edf0fc;color:#344dbb;border-radius:8px;font-size:12px}.story-article:focus,.learning-stage:focus{outline:2px solid #8593ef;outline-offset:3px}.story-article{scroll-margin-top:16px}
@media(max-width:950px){.reading-layout{grid-template-columns:1fr}.vocab-panel{order:0;position:static;max-height:none;overflow:visible}.active-word{position:fixed;z-index:60;bottom:14px;left:14px;right:14px;max-height:55dvh;overflow:auto;box-shadow:0 5px 24px #27335333;border:1px solid #bac4e1;max-width:420px;margin:0 auto}.story-article{padding:22px}.reader-header{display:flex;flex-wrap:wrap}}
@media(max-width:600px){.story-article{padding:18px}.story-paragraph{font-size:18px;line-height:1.8}.reader-large .story-paragraph{font-size:22px}.reader-toolbar{padding:8px}.reader-stages button,.reader-controls button{padding:6px 8px}.learning-stage{padding:16px}}
.chapter-completion{display:grid;justify-items:start;gap:10px;margin-top:16px;padding-top:16px;border-top:1px solid #e5e8ef}.chapter-completion h3,.chapter-completion p{margin:0}.chapter-completion .row{gap:8px}.chapter-completion .sub + .row{margin-top:8px}.chapter-completion h3:focus{outline:2px solid #8593ef;outline-offset:3px}
.story-paragraph{scroll-margin-top:120px}.reader-resume{margin:0 0 10px}
</style>
