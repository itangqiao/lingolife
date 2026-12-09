<script setup lang="ts">
import BreadthGaps from './BreadthGaps.vue';
import { readFrequencyTarget } from './frequency-route';
import WordFamilyPanel from './WordFamilyPanel.vue';
import MasteryRating from './MasteryRating.vue';
import { computed, nextTick, onBeforeUnmount, onMounted, ref, watch } from 'vue';
import { useRoute } from 'vue-router';
import type { Page } from './route-state';
import RouteBreadcrumbs from './RouteBreadcrumbs.vue';
import { breadthShortcut } from './breadth-shortcuts';
import { BREADTH_CHECKPOINT_KEY, parseCheckpoint, restoreRows, appendUnique, type Checkpoint } from './breadth-checkpoint';
import { useWordSpeech } from './use-word-speech';
import MediaCaptureHistory from './MediaCaptureHistory.vue';
import VocabularyTags from './VocabularyTags.vue';
import CorpusCollocationReference from './CorpusCollocationReference.vue';
import DictionaryReference from './DictionaryReference.vue';
import KnownWordImport from './KnownWordImport.vue';
import BreadthExpansion from './BreadthExpansion.vue';
import { buildVocabularyTags, bankLabel, collectionPriority, hasMeaning, type VocabularyBank } from './vocabulary-tags';
const props=defineProps<{banks:VocabularyBank[]}>();
const route=useRoute();
const {supported:audioSupported,locale,voiceLabel,playing,error:audioError,spokenText,play,stop}=useWordSpeech();
function speakWord(text:string){if(playing.value&&spokenText.value===text)stop();else play(text)}
const tagIndex=computed(()=>buildVocabularyTags(props.banks));
const tagFilter=ref('all'),readiness=ref('all'),priority=ref(true),page=ref(1);
type Mastery='NEW'|'PASSIVE'|'LEARNING'|'ACTIVE';type Word={id:string;text:string;meaning:string;part:string;phonetic:string;example:string;mastery:Mastery};
const emit=defineEmits<{review:[id:string];refresh:[]}>();
const words=ref<Word[]>([]),query=ref(''),filter=ref('all'),editing=ref<Word|null>(null),adding=ref(false),busy=ref(false),error=ref('');const form=ref({text:'',meaning:'',part:'',phonetic:'',example:'',mastery:'NEW' as Mastery});
const matching=computed(()=>words.value.filter(w=>(tagFilter.value==='all'||(tagFilter.value==='exam:both'?['exam:雅思','exam:考研'].every(key=>tagIndex.value.get(w.id)?.some(t=>t.key===key)):tagIndex.value.get(w.id)?.some(t=>t.key===tagFilter.value)))&&(filter.value==='all'||w.mastery===filter.value)&&`${w.text} ${w.meaning}`.toLowerCase().includes(query.value.toLowerCase())));
const readyCount=computed(()=>matching.value.filter(hasMeaning).length);
const visible=computed(()=>{
 const rows=matching.value.filter(w=>readiness.value==='all'||(readiness.value==='ready'?hasMeaning(w):!hasMeaning(w)));
 return priority.value?rows.sort((a,b)=>collectionPriority(tagIndex.value.get(b.id))-collectionPriority(tagIndex.value.get(a.id))||a.text.localeCompare(b.text)):rows;
});
const paged=computed(()=>visible.value.slice((page.value-1)*100,page.value*100));
const pageCount=computed(()=>Math.max(1,Math.ceil(visible.value.length/100)));
watch([query,filter,tagFilter,readiness,priority],()=>page.value=1);
watch(pageCount,n=>page.value=Math.min(page.value,n));
async function api<T>(url:string,init?:RequestInit):Promise<T>{const r=await fetch('/api'+url,{...init,headers:{'Content-Type':'application/json'}});const body=await r.json();if(!r.ok)throw Error(Array.isArray(body.message)?body.message.join('；'):body.message||'请求失败');return body}
async function refresh(){words.value=await api('/words')}
async function change(w:Word,mastery:Mastery){busy.value=true;error.value='';try{await api('/words/'+w.id+'/mastery',{method:'PATCH',body:JSON.stringify({mastery})});w.mastery=mastery;emit('refresh')}catch(e){error.value=(e as Error).message}finally{busy.value=false}}
async function save(){busy.value=true;error.value='';try{if(editing.value){const {id,meaning,part,phonetic,example}=editing.value;await api('/words/'+id,{method:'PATCH',body:JSON.stringify({meaning,part,phonetic,example})});editing.value=null}else{await api('/words',{method:'POST',body:JSON.stringify(form.value)});form.value={text:'',meaning:'',part:'',phonetic:'',example:'',mastery:'NEW'};adding.value=false}await refresh();emit('refresh')}catch(e){error.value=(e as Error).message}finally{busy.value=false}}
const breadth=computed(()=>route.name==='sprint'), size=ref(50), scope=ref('all'), mode=ref('continuous');
const initializingBreadth=ref(false),crossBand=ref(false),initFailed=ref(false),checkpointError=ref(''),resumed=ref(false),skipped=ref<string[]>([]),batchIds=ref<string[]>([]);
const revealMode=ref<'visible'|'recall'>('visible'), revealed=ref<Record<string,boolean>>({}), expanded=ref<Record<string,boolean>>({});
const breadthPanel=ref<HTMLElement|null>(null);
const expansionRef=ref<InstanceType<typeof BreadthExpansion>|null>(null);
const gapsRef=ref<InstanceType<typeof BreadthGaps>|null>(null);
let initialized=false;
const expansionActive=computed(()=>expansionRef.value?.isActive()??false);
function meaningVisible(id:string){return mode.value==='list'||revealMode.value==='visible'||!!revealed.value[id]}
function revealWord(id:string){revealed.value={...revealed.value,[id]:true}}
function toggleDetails(id:string){expanded.value={...expanded.value,[id]:!expanded.value[id]}}
function focusPanel(){void nextTick(()=>breadthPanel.value?.focus({preventScroll:true}))}
type FrequencySnapshot={id:string;sourceKey:string;unit:string;_count:{entries:number}};
type FrequencyRow={rank:number;count:number;perMillion:number;word:Word|null};
const snapshots=ref<FrequencySnapshot[]>([]),snapshotId=ref(''),band=ref(1),frequencyStats=ref<{bandTotal:number;pending:number;ready:number;cooling:number;missingMeaning:number;due:number}|null>(null),rankMap=ref<Record<string,{rank:number;perMillion:number}>>({});
const currentSnapshot=computed(()=>snapshots.value.find(s=>s.id===snapshotId.value));
const bandsCount=computed(()=>Math.max(1,Math.ceil((currentSnapshot.value?._count.entries??10000)/1000)));
watch(snapshotId,()=>{band.value=1;frequencyStats.value=null});watch(band,()=>frequencyStats.value=null);
type BreadthStatus={date:string;asOf:string;today:{actions:number;words:number;known:number;later:number;promoted:number};recommended:{budget:number;left:number;handledIds:string[]};deferred:number;due:number;states:{wordId:string;dueAt:string|null;deferCount:number}[]};
const status=ref<BreadthStatus|null>(null),statusError=ref('');
const schedule=computed(()=>new Map((status.value?.states??[]).map(s=>[s.wordId,s.dueAt])));
function priorityOf(id:string){const due=schedule.value.get(id);return !due?1:Date.parse(due)<=Date.now()?0:2}
async function loadStatus(){try{status.value=await api<BreadthStatus>('/vocabulary/breadth/status');statusError.value=''}catch(e){statusError.value=e instanceof Error?e.message:'学习统计读取失败'}}
const pendingRequests=ref<Record<string,{id:string;action:'known'|'later'}>>({});
const batch=ref<Word[]>([]), decisions=ref<Record<string,'known'|'later'>>({}), batchBusy=ref(false), batchError=ref(''), dirty=ref(false);
const candidates=computed(()=>words.value.filter(w=>w.mastery==='NEW'&&(scope.value==='all'||tagIndex.value.get(w.id)?.some(t=>t.key===scope.value))));
const ready=computed(()=>candidates.value.filter(w=>hasMeaning(w)&&priorityOf(w.id)!==2).sort((a,b)=>priorityOf(a.id)-priorityOf(b.id)||collectionPriority(tagIndex.value.get(b.id))-collectionPriority(tagIndex.value.get(a.id))||a.text.localeCompare(b.text)||a.id.localeCompare(b.id)));
const remaining=computed(()=>batch.value.filter(w=>!Object.hasOwn(decisions.value,w.id)));
const processed=computed(()=>Object.keys(decisions.value).length+skipped.value.length);
const hasPending=computed(()=>Object.keys(pendingRequests.value).length>0);
const batchRanks=computed(()=>Object.values(rankMap.value).map(r=>r.rank));
const batchRange=computed(()=>batchRanks.value.length?Math.min(...batchRanks.value)+'–'+Math.max(...batchRanks.value):'');
function persistCheckpoint(){
 if(initializingBreadth.value||!batchIds.value.length)return;
 try{
  const value:Checkpoint={version:1,ids:batchIds.value,skipped:skipped.value,decisions:decisions.value,pending:pendingRequests.value,ranks:rankMap.value,size:size.value,scope:scope.value,snapshotId:snapshotId.value,band:band.value,crossBand:crossBand.value,mode:mode.value==='list'?'list':'continuous',revealMode:revealMode.value};
  if(!remaining.value.length&&!hasPending.value)localStorage.removeItem(BREADTH_CHECKPOINT_KEY);else localStorage.setItem(BREADTH_CHECKPOINT_KEY,JSON.stringify(value));
  checkpointError.value='';
 }catch{checkpointError.value='浏览器无法保存断点，刷新后可能需要重新开始批次。已确认记录仍保存在数据库。'}
}
watch([mode,revealMode],persistCheckpoint);
function abandonPending(word:Word){
 if(batchBusy.value||!pendingRequests.value[word.id]||!window.confirm('跳过本次未确认提交？数据库中已经成功的记录仍会保留，本批不计为确认或暂缓。'))return;
 delete pendingRequests.value[word.id];
 skipped.value=[...new Set([...skipped.value,word.id])];batch.value=batch.value.filter(w=>w.id!==word.id);batchError.value='';persistCheckpoint();
 if(!remaining.value.length)syncBatch();
 focusPanel();
}
function discardBatch(){
 if(batchBusy.value||hasPending.value)return;
 if(remaining.value.length&&!window.confirm('结束本批？已确认学习记录会保留。'))return;
 stop();syncBatch();batch.value=[];batchIds.value=[];decisions.value={};skipped.value=[];rankMap.value={};revealed.value={};expanded.value={};resumed.value=false;
 try{localStorage.removeItem(BREADTH_CHECKPOINT_KEY);checkpointError.value=''}catch{checkpointError.value='无法清除浏览器断点。'}
}
const knownCount=computed(()=>Object.values(decisions.value).filter(x=>x==='known').length);
const laterCount=computed(()=>Object.values(decisions.value).filter(x=>x==='later').length);
const batchVisible=computed(()=>mode.value==='continuous'?remaining.value.slice(0,1):remaining.value);
function onBreadthKey(event:KeyboardEvent){
 const word=remaining.value[0];
 if(!word||mode.value!=='continuous'||batchBusy.value)return;
 const target=event.target;
 const blocked=target instanceof Element&&!!target.closest('input,textarea,select,[contenteditable]:not([contenteditable="false"]),[role="textbox"],[role="combobox"],[data-breadth-detail]');
 const action=breadthShortcut({key:event.key,repeat:event.repeat,modified:event.altKey||event.ctrlKey||event.metaKey||event.shiftKey,composing:event.isComposing,blocked,visible:meaningVisible(word.id),audio:audioSupported});
 if(!action)return;
 event.preventDefault();
 if(action==='reveal')revealWord(word.id);
 else if(action==='audio')speakWord(word.text);
 else void assess(word,action==='known');
}
function syncBatch(){if(dirty.value){dirty.value=false;emit('refresh')}}
async function startBatch(recommended=false){
 if(batchBusy.value||initializingBreadth.value||initFailed.value||hasPending.value||remaining.value.length||expansionActive.value)return;
 syncBatch();batchError.value='';batchBusy.value=true;
 try{
  await loadStatus();if(statusError.value)throw Error(statusError.value);
  const limit=[30,50,75,100].includes(size.value)?size.value:50;
  let next:Word[],ranks:typeof rankMap.value={};
  if(recommended){
   const target=Math.min(100,status.value?.recommended.left??0);
   if(target<1){batchError.value='今日建议预算已完成，可继续手动组批。';return}
   await refresh();
   const handled=new Set(status.value?.recommended.handledIds??[]);
   next=words.value.filter(w=>w.mastery==='NEW'&&hasMeaning(w)&&priorityOf(w.id)!==2&&!handled.has(w.id)).sort((a,b)=>priorityOf(a.id)-priorityOf(b.id)||collectionPriority(tagIndex.value.get(b.id))-collectionPriority(tagIndex.value.get(a.id))||a.text.localeCompare(b.text)||a.id.localeCompare(b.id)).slice(0,target);
   snapshotId.value='';scope.value='all';await nextTick();
   if(!next.length){batchError.value='全词库暂无剩余可学词条，请补充释义或等待复现。';return}
  }else if(snapshotId.value){
   next=[];
   const last=crossBand.value?Math.min(10,bandsCount.value):band.value;
   for(let b=band.value;b<=last&&next.length<limit;b++){
    const result=await api<{bandTotal:number;pending:number;ready:number;cooling:number;missingMeaning:number;due:number;rows:FrequencyRow[]}>('/vocabulary/frequency/queue?'+new URLSearchParams({snapshotId:snapshotId.value,band:String(b),mode:'ready',page:'1'}));
    if(b===band.value)frequencyStats.value={bandTotal:result.bandTotal,pending:result.pending,ready:result.ready,cooling:result.cooling,missingMeaning:result.missingMeaning,due:result.due};
    const selected=appendUnique(next,result.rows.flatMap(r=>r.word?[r.word]:[]),limit);
    for(const row of result.rows)if(row.word&&selected.some(w=>w.id===row.word!.id))ranks[row.word.id]={rank:row.rank,perMillion:row.perMillion};
    next=selected;
   }
  }else{await refresh();next=[...new Map(ready.value.map(w=>[w.id,w])).values()].slice(0,limit)}
  stop();batch.value=next;batchIds.value=next.map(w=>w.id);decisions.value={};skipped.value=[];rankMap.value=ranks;revealed.value={};expanded.value={};resumed.value=false;persistCheckpoint();if(next.length)focusPanel();
 }catch(e){batchError.value=e instanceof Error?e.message:'无法创建批次'}finally{batchBusy.value=false}

}
async function applyFrequencyTarget(){
 if(!breadth.value)return;
 const target=readFrequencyTarget(route.query,snapshots.value);
 if(!target)return;
 if(remaining.value.length||hasPending.value||batchBusy.value){
  if(snapshotId.value!==target.snapshotId||band.value!==target.band)batchError.value='已保留当前批次。完成或结束批次后可重新从万词地图进入目标梯度。';
  return;
 }
 const fullPath=route.fullPath;
 snapshotId.value=target.snapshotId;
 await nextTick();
 if(breadth.value&&route.fullPath===fullPath&&snapshotId.value===target.snapshotId)band.value=target.band;
}
async function initializeBreadth(){
 if(initializingBreadth.value)return;
 initializingBreadth.value=true;initFailed.value=false;batchError.value='';
 try{
  await refresh();
  await loadStatus();if(statusError.value)throw Error(statusError.value);
  const rows=await api<FrequencySnapshot[]>('/vocabulary/frequency/snapshots');
  snapshots.value=rows;if(rows.length)snapshotId.value=rows.find(r=>r.unit==='lemma')?.id??rows[0].id;
  let saved:Checkpoint|null=null;
  try{const raw=localStorage.getItem(BREADTH_CHECKPOINT_KEY);saved=parseCheckpoint(raw);if(raw&&!saved)checkpointError.value='旧断点格式无效，请开始新批次。'}catch{checkpointError.value='浏览器断点不可读取。'}
  if(saved){
   const cooling=new Set((status.value?.states??[]).filter(s=>s.dueAt&&Date.parse(s.dueAt)>Date.now()).map(s=>s.wordId));
   const restored=restoreRows(saved,words.value,cooling);
   size.value=saved.size;scope.value=saved.scope;snapshotId.value=rows.some(r=>r.id===saved!.snapshotId)?saved.snapshotId:'';
   await nextTick();band.value=snapshotId.value?Math.min(saved.band,bandsCount.value):1;crossBand.value=saved.crossBand;mode.value=saved.mode;revealMode.value=saved.revealMode;
   batchIds.value=saved.ids;batch.value=restored.rows;decisions.value=saved.decisions;skipped.value=restored.skipped;rankMap.value=saved.ranks;
   pendingRequests.value=Object.fromEntries(Object.entries(saved.pending).filter(([key])=>restored.rows.some(w=>w.id===key)));
   revealed.value=Object.fromEntries(Object.entries(pendingRequests.value).filter(([,p])=>p.action==='known').map(([key])=>[key,true]));
   resumed.value=true;
   if(restored.rows.length)focusPanel();
  }
  initialized=true;
  if(!saved||(!remaining.value.length&&!hasPending.value))await applyFrequencyTarget();
  else {const target=readFrequencyTarget(route.query,rows);if(target&&(snapshotId.value!==target.snapshotId||band.value!==target.band))batchError.value='已恢复当前批次，完成后可重新从万词地图进入目标梯度。';}
 }catch(e){initFailed.value=true;batchError.value=e instanceof Error?e.message:'学习状态读取失败，请重试'}finally{initializingBreadth.value=false;if(resumed.value)persistCheckpoint()}
}
function familySaved(){emit('refresh');void refresh().catch(e=>error.value=e.message)}
const familyPanel=ref<InstanceType<typeof WordFamilyPanel>|null>(null);
function allowLeave(next:Page|'not-found'){
 if(batchBusy.value||busy.value||initializingBreadth.value)return false;
 if(next!=='words'&&familyPanel.value&&!familyPanel.value.allowLeave())return false;
 const withinVocabulary=next==='words'||next==='sprint';
 if(!withinVocabulary&&(editing.value||adding.value)&&!window.confirm('离开词汇模块？尚未保存的词汇表单将丢失。'))return false;
 if((breadth.value&&next!=='sprint'||!withinVocabulary)&&(remaining.value.length||hasPending.value)){
  persistCheckpoint();
  if(checkpointError.value&&!withinVocabulary&&!window.confirm('浏览器断点保存失败，仍要离开？'))return false;
 }
 if(breadth.value&&next!=='sprint'){
  if(expansionRef.value&&!expansionRef.value.allowLeave())return false;
  if(gapsRef.value&&!gapsRef.value.allowLeave())return false;
 }
 return true;
}
function hasUnsavedWork(){
 return !!familyPanel.value?.hasUnsavedWork()||busy.value||batchBusy.value||initializingBreadth.value||!!editing.value||adding.value||
  !!expansionRef.value?.hasUnsavedWork()||!!gapsRef.value?.hasUnsavedWork()||((remaining.value.length>0||hasPending.value)&&!!checkpointError.value);
}
defineExpose({allowLeave,hasUnsavedWork});
async function assess(w:Word,known:boolean){
 if(batchBusy.value||decisions.value[w.id]||!batch.value.some(x=>x.id===w.id)|| (known&&!meaningVisible(w.id)&&!pendingRequests.value[w.id]))return;
 batchError.value='';
 const action=known?'known':'later';
 const existing=pendingRequests.value[w.id];
 if(!existing&&(w.mastery!=='NEW'||!hasMeaning(w))){batchError.value='词条状态已变化，请结束本批后重新开始。';return}
 if(existing&&existing.action!==action){batchError.value='上一次提交尚未确认，请重试原操作或刷新页面。';return}
 const request=existing??{id:crypto.randomUUID(),action};pendingRequests.value[w.id]=request;persistCheckpoint();
 batchBusy.value=true;
 try{
  const result=await api<{mastery:Mastery;decision:{dueAt:string|null}}>('/words/'+encodeURIComponent(w.id)+'/breadth-decision',{method:'POST',body:JSON.stringify(request)});
  delete pendingRequests.value[w.id];
  stop();
  w.mastery=result.mastery;const local=words.value.find(x=>x.id===w.id);if(local)local.mastery=result.mastery;
  if(known)dirty.value=true;
  decisions.value={...decisions.value,[w.id]:action};persistCheckpoint();
  await loadStatus();
  if(!remaining.value.length){syncBatch();try{await api('/vocabulary/milestones/snapshot',{method:'POST'})}catch{checkpointError.value='本批学习记录已保存，词汇量快照未能保存；成长看板可重试。'}}
  if(mode.value==='continuous'&&(document.activeElement===document.body||breadthPanel.value?.contains(document.activeElement)))focusPanel();
 }catch(e){batchError.value=e instanceof Error?e.message:'保存失败，请重试'}finally{batchBusy.value=false;if(!breadth.value)syncBatch()}
}
watch(breadth,active=>{
 if(active){if(!initialized)void initializeBreadth();else{void loadStatus();if(remaining.value.length)focusPanel();void applyFrequencyTarget()}}
 else{syncBatch();stop()}
});
watch(()=>[route.query.snapshot,route.query.band],()=>{if(breadth.value&&initialized&&!initializingBreadth.value)void applyFrequencyTarget()});
onBeforeUnmount(()=>{syncBatch();stop()});
onMounted(()=>{if(breadth.value)void initializeBreadth();else void refresh().catch(()=>error.value='无法读取词汇，请检查本地服务。')});
</script>
<template><main class="words-page"><header><div><RouteBreadcrumbs v-if="breadth"/><h1>{{breadth?'万词速览':'我的词汇库'}}</h1></div><div class="row"><RouterLink :to="{name:breadth?'words':'sprint'}" class="quiet">{{breadth?'返回词汇库':'万词速览'}}</RouterLink><button v-if="!breadth" @click="adding=true;editing=null">＋ 添加词汇</button></div></header><KnownWordImport v-if="!breadth" @imported="refresh().then(()=>emit('refresh')).catch(e=>error=String(e))"/><template v-if="breadth"><section ref="breadthPanel" tabindex="-1" class="panel breadth-panel" aria-label="万词速览" @keydown="onBreadthKey">
<h2>接受性词汇积累</h2><p v-if="initializingBreadth" class="sub" role="status">正在读取学习状态与语料来源…</p><p>连续浏览单词、释义和例句。确认能理解后保存为一星；暂缓保持原星级，并在 1、3、7 天后自动复现。</p>
<p v-if="error" class="notice error" role="alert">{{error}}</p>
<div v-if="status" class="breadth-daily" aria-live="polite"><span class="sub">{{status.date}} · 今日学习（UTC+8）</span><div class="row"><strong>已处理 {{status.today.words}} 词</strong><span>确认理解 {{status.today.known}}</span><span>实际升星 {{status.today.promoted}}</span><span>暂缓 {{status.today.later}}</span></div><p class="sub">全部学习范围：{{status.due}} 个到期复现 · {{status.deferred}} 个暂缓中 · 今日 {{status.today.actions}} 次操作（含复现）</p><div class="row"><span class="sub">今日建议 {{status.recommended.budget}} 词条 · 剩余 {{status.recommended.left}} 条</span><button type="button" :disabled="!status.recommended.left||batchBusy||initializingBreadth||initFailed||expansionActive||!!remaining.length||hasPending" @click="startBatch(true)">按今日预算组批（最多 100）</button></div><p class="sub">自动组批使用全个人词库，优先到期、排除今日已处理与冷却词条；手动组批可继续按语料选择。</p></div>
<p v-if="statusError" class="notice error" role="alert">{{statusError}} <button class="quiet" :disabled="batchBusy" @click="loadStatus">重试</button></p>
<p v-if="checkpointError" class="notice error" role="alert">{{checkpointError}}</p><p v-if="resumed" class="sub" role="status">已从本浏览器恢复批次；已重新核对数据库词条，状态变化跳过 {{skipped.length}} 词。<span v-if="hasPending"> 上次未确认的提交需按原操作重试。</span></p><div class="row breadth-controls">
<label>每批 <select v-model.number="size" :disabled="batchBusy||initializingBreadth||!!remaining.length"><option v-for="n in [30,50,75,100]" :key="n" :value="n">{{n}} 词</option></select></label>
<label>推荐来源 <select v-model="snapshotId" :disabled="batchBusy||initializingBreadth||!!remaining.length"><option value="">个人词库 / 考试收录</option><option v-for="s in snapshots" :key="s.id" :value="s.id">{{s.unit==='lemma'?'OANC 书面词头':'OANC 口语词形'}} · {{s._count.entries}} · {{s.id.slice(-8)}}</option></select></label>
<label v-if="snapshotId">频率梯度 <select v-model.number="band" :disabled="batchBusy||initializingBreadth||!!remaining.length"><option v-for="n in bandsCount" :key="n" :value="n">{{(n-1)*1000+1}}–{{Math.min(n*1000,currentSnapshot?._count.entries||10000)}}</option></select></label>
<label v-if="snapshotId"><input type="checkbox" v-model="crossBand" :disabled="batchBusy||initializingBreadth||!!remaining.length"> 跨梯度补满批次</label><label v-else>范围 <select v-model="scope" :disabled="batchBusy||initializingBreadth||!!remaining.length"><option value="all">全部个人词汇</option><option value="exam:雅思">雅思</option><option value="exam:考研">考研</option><option v-for="bank in banks" :key="bank.id" :value="'bank:'+bank.id">{{bankLabel(bank.name)}}</option></select></label>
<label>模式 <select v-model="mode" :disabled="batchBusy"><option value="continuous">连续卡片</option><option value="list">密集列表</option></select></label><label v-if="mode==='continuous'">释义 <select v-model="revealMode" :disabled="batchBusy"><option value="visible">直接浏览</option><option value="recall">先看词，再揭晓</option></select></label>
<button :disabled="initializingBreadth||initFailed||batchBusy||expansionActive||!!remaining.length||hasPending||(!snapshotId&&!ready.length)" @click="startBatch()">{{batchIds.length?'开始新批次':'开始学习'}}</button><button v-if="remaining.length" class="quiet" :disabled="batchBusy||hasPending" @click="discardBatch">结束本批</button></div>
<p v-if="snapshotId" class="sub">按所选语料真实排名推荐具备释义的待学词。{{frequencyStats?'批次开始时的梯度 '+frequencyStats.bandTotal+' 词 · 待学 '+frequencyStats.pending+' · 可学 '+frequencyStats.ready+' · 暂缓中 '+frequencyStats.cooling+' · 到期 '+frequencyStats.due+' · 待补 '+frequencyStats.missingMeaning:'开始批次后读取统计。'}} 书面词头和口语词形分开计算。{{crossBand?' 从所选梯度向更低频梯度补足；每个梯度到期词优先。':''}}</p>
<p v-else class="sub">当前范围 {{candidates.length}} 个生词 · {{ready.length}} 个可学 · {{candidates.filter(w=>hasMeaning(w)&&priorityOf(w.id)===2).length}} 个暂缓中 · {{candidates.filter(w=>!hasMeaning(w)).length}} 个待补释义。按考研/雅思多源收录排序。</p>
<p v-if="batchError" class="notice error" role="alert">{{batchError}} <button v-if="initFailed" :disabled="initializingBreadth" class="quiet" @click="initializeBreadth">重新读取学习状态</button></p>
<div v-if="batchIds.length" class="breadth-progress"><progress :value="processed" :max="batchIds.length" aria-label="本批进度"></progress><span aria-live="polite">已处理 {{knownCount+laterCount}} / {{batchIds.length}} · 确认理解 {{knownCount}} · 暂缓 {{laterCount}}<template v-if="skipped.length"> · 状态变化跳过 {{skipped.length}}</template><template v-if="batchRange"> · 批次词频范围 {{batchRange}}</template></span></div>
<p v-if="mode==='continuous'&&remaining.length" class="sub">键盘快捷键（焦点在速览区）：1 确认理解 · 2 暂缓 · 3 揭晓释义 · 4 朗读。输入框和扩展资料内暂停快捷键。</p><div v-if="batchIds.length&&!remaining.length" class="breadth-finish"><strong>本批结束</strong><p>确认理解 {{knownCount}} · 暂缓 {{laterCount}}<template v-if="skipped.length"> · 跳过 {{skipped.length}}</template>。已确认的学习记录已保存。</p><button :disabled="initializingBreadth||initFailed||batchBusy||expansionActive||(!snapshotId&&!ready.length)" @click="startBatch()">继续下一批</button></div>
<p v-if="!batchIds.length&&(snapshotId?frequencyStats?.ready===0:!ready.length)" class="sub">当前范围暂无可学词。可切换频率梯度、补全释义或等待暂缓词到期。</p>
<article v-for="word in batchVisible" :key="word.id" class="breadth-word" :class="{'breadth-compact':mode==='list'}">
<div><strong class="breadth-text">{{word.text}}</strong> <span class="sub">{{word.phonetic}}</span> <button v-if="audioSupported" type="button" class="quiet word-audio-button" @click="speakWord(word.text)" :aria-label="'朗读 '+word.text">{{playing&&spokenText===word.text?'停止':'朗读'}}</button><VocabularyTags :tags="tagIndex.get(word.id)"/><template v-if="meaningVisible(word.id)"><p><b>{{word.part||'词性待补充'}}</b> {{word.meaning}}</p><p v-if="word.example" class="sub">{{word.example}}</p></template><button v-else type="button" class="quiet" @click="revealWord(word.id)">揭晓释义 · 3</button><p v-if="priorityOf(word.id)===0" class="sub">到期复现</p><p v-if="rankMap[word.id]" class="sub">词频排名 #{{rankMap[word.id].rank}} · 每百万词 {{rankMap[word.id].perMillion.toFixed(2)}}</p>
<div v-if="meaningVisible(word.id)" class="breadth-details" data-breadth-detail><button type="button" class="quiet" :aria-expanded="!!expanded[word.id]" @click="toggleDetails(word.id)">{{expanded[word.id]?'收起词典与搭配':'查看词典与搭配'}}</button><div v-if="expanded[word.id]"><DictionaryReference :key="'dictionary:'+word.id" :word-id="word.id"/><CorpusCollocationReference :key="'corpus:'+word.id" :word-id="word.id" :word-text="word.text"/></div></div></div>
<div class="row"><template v-if="pendingRequests[word.id]"><button :disabled="batchBusy" @click="assess(word,pendingRequests[word.id].action==='known')">重试{{pendingRequests[word.id].action==='known'?'确认理解':'暂缓'}}</button><button class="quiet" :disabled="batchBusy" @click="abandonPending(word)">跳过未确认提交</button></template><template v-else><button class="quiet" :disabled="batchBusy" @click="assess(word,false)">暂缓</button><button :disabled="batchBusy||!meaningVisible(word.id)" @click="assess(word,true)">确认理解 · 1 星</button></template></div></article>
<p v-if="audioError" class="notice error" role="alert">{{audioError}}</p>
</section><BreadthExpansion ref="expansionRef" :blocked="batchBusy||initializingBreadth||!!remaining.length" :snapshots="snapshots" @refresh="refresh().then(()=>{void loadStatus();emit('refresh')}).catch(e=>error=String(e))"/><BreadthGaps ref="gapsRef" :snapshots="snapshots" @refresh="refresh().then(()=>emit('refresh')).catch(e=>error=String(e))"/></template><template v-else><p class="sub">0 星生词 · 1 星认识 · 2 星正在运用 · 3 星能主动使用。点击星星设置熟练度，再点当前星级可清除。</p><div v-if="error" class="notice error" role="alert">{{error}}</div><div class="row search"><input v-model="query" aria-label="搜索词汇" placeholder="搜索单词或中文释义…"><select v-model="filter" aria-label="筛选词汇"><option value="all">全部词汇</option><option value="NEW">0 星 · 生词</option><option value="PASSIVE">1 星 · 认识</option><option value="LEARNING">2 星 · 正在运用</option><option value="ACTIVE">3 星 · 能主动使用</option></select><select v-model="tagFilter" aria-label="筛选词库来源"><option value="all">全部来源</option><option value="exam:雅思">雅思</option><option value="exam:考研">考研</option><option value="exam:both">雅思 + 考研</option><option v-for="bank in banks" :key="bank.id" :value="'bank:'+bank.id">{{bankLabel(bank.name)}}</option></select><select v-model="readiness" aria-label="筛选释义状态"><option value="all">全部释义状态</option><option value="ready">已有释义</option><option value="missing">待补释义</option></select><label class="priority-toggle"><input v-model="priority" type="checkbox"> 多源核心优先</label></div><div v-if="audioSupported" class="row word-audio-settings"><label>单词朗读 <select v-model="locale" :disabled="playing" aria-label="单词朗读口音"><option value="en-US">美式英语</option><option value="en-GB">英式英语</option></select></label><span class="sub">{{voiceLabel}} · 合成语音</span></div><p v-if="audioError" class="notice error" role="alert">{{audioError}}</p><p class="sub">当前筛选范围 {{matching.length}} 词 · 已有释义 {{readyCount}} · 待补释义 {{matching.length-readyCount}}。释义状态与掌握度独立。</p><p class="sub">{{visible.length}} 词 · 第 {{page}} / {{pageCount}} 页</p><section class="panel"><p v-if="!visible.length" class="empty">没有找到匹配的词汇</p><div v-for="word in paged" :key="word.id" class="word"><div class="word-main"><strong>{{word.text}}</strong> <button v-if="audioSupported" type="button" class="quiet word-audio-button" :aria-label="(playing&&spokenText===word.text?'停止朗读 ':'朗读 ')+word.text" @click="speakWord(word.text)">{{playing&&spokenText===word.text?'停止':'朗读'}}</button> <span class="sub">{{word.phonetic}}</span><VocabularyTags :tags="tagIndex.get(word.id)"/><p class="sub"><b>{{word.part}}</b> {{word.meaning||'待补释义'}}</p><MasteryRating :word="word.text" :model-value="word.mastery" :disabled="busy" @update:model-value="change(word,$event)" /></div><button class="quiet" @click="editing={...word};adding=false">编辑</button><button class="quiet" :disabled="!hasMeaning(word)" :title="hasMeaning(word)?'':'先补充释义再复习'" @click="emit('review',word.id)">复习</button></div><div class="row" v-if="pageCount>1"><button class="quiet" :disabled="page===1" @click="page--">上一页</button><button class="quiet" :disabled="page===pageCount" @click="page++">下一页</button></div></section><section v-if="editing||adding" class="panel"><h2>{{editing?'编辑 '+editing.text:'添加一个词汇'}}</h2><form @submit.prevent="save"><label v-if="adding">单词或短语 <input v-model="form.text" maxlength="200" required></label><label>释义 <input v-model="(editing||form).meaning" maxlength="2000"></label><label>词性 <input v-model="(editing||form).part" maxlength="100" placeholder="n.、v. 等"></label><label>音标 <input v-model="(editing||form).phonetic" maxlength="200"></label><label>例句 <textarea v-model="(editing||form).example" maxlength="4000" rows="3"></textarea></label><div class="row"><button :disabled="busy">保存</button><button type="button" class="quiet" @click="editing=null;adding=false">取消</button></div></form><WordFamilyPanel ref="familyPanel" v-if="editing" :key="editing.id+'-family'" :word="editing.text" @saved="familySaved"/><MediaCaptureHistory v-if="editing" :key="editing.id" :word-id="editing.id"/></section></template></main></template>
<style scoped>.breadth-panel:focus-visible{outline:2px solid #5268d8;outline-offset:3px}.breadth-compact.breadth-word{padding:8px 0;gap:8px}.breadth-compact .breadth-text{font-size:1rem}.breadth-compact p{margin:4px 0}.breadth-details{margin-top:6px}.breadth-details>button{font-size:.8rem;padding:4px 8px}.breadth-finish{display:grid;gap:6px;justify-items:start;padding:12px 0}.breadth-finish p{margin:0}.breadth-panel{display:grid;gap:14px}.breadth-controls{flex-wrap:wrap;align-items:center}.breadth-progress{display:grid;gap:6px}.breadth-progress progress{width:100%;accent-color:#5268d8}.breadth-word{display:flex;align-items:center;justify-content:space-between;gap:14px;flex-wrap:wrap;border-top:1px solid #e5e8ef;padding:14px 0}.breadth-word>div:first-child{flex:1;min-width:200px}.breadth-text{font-size:1.35rem}.words-page{align-self:flex-start}.word-audio-settings{flex-wrap:wrap}.word-audio-settings label{display:flex!important;align-items:center;gap:8px}.word-audio-button{padding:3px 8px;font-size:.8rem;vertical-align:middle}.search{margin:20px 0;flex-wrap:wrap}.search .priority-toggle{display:flex;align-items:center;gap:6px;margin:0;font-size:13px}.search .priority-toggle input{width:auto;margin:0}.word-main{flex:1}.words-page label{display:block;margin:12px 0}.words-page label input{display:block;width:100%;margin-top:5px}</style>
