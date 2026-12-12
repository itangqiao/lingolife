<script setup lang="ts">
import LoadingSkeleton from './LoadingSkeleton.vue';
import MasteryRating from './MasteryRating.vue';
import { useRoute } from 'vue-router';
import { readFrequencyTarget } from './frequency-route';
import { readVocabularyBankSource, type Page } from './route-state';
import VocabularyTabs from './VocabularyTabs.vue';
import WordSensesPanel from './WordSensesPanel.vue';
import PronunciationReference from './PronunciationReference.vue';
import { classifyPart, posFacets, filterQuality, qualityFields, type QualityFilter, type PosFacet } from './bank-overview';
import { focusQueue, focusShortcut, masteryDistribution } from './vocabulary-focus';
import { computed, nextTick, onBeforeUnmount, onMounted, ref, watch } from 'vue';
import { breadthShortcut } from './breadth-shortcuts';
import { BREADTH_CHECKPOINT_KEY, parseCheckpoint, restoreRows, appendUnique, type Checkpoint } from './breadth-checkpoint';
import { useWordSpeech } from './use-word-speech';
import MediaCaptureHistory from './MediaCaptureHistory.vue';
import WordFamilyPanel from './WordFamilyPanel.vue';
import WordGraphExplorer from './WordGraphExplorer.vue';
import WordLearningProfile from './WordLearningProfile.vue';
import {useBreadthTiming} from './use-breadth-timing';
import {readTiming,type TimingSample} from './breadth-timing';
import {TIME_CHOICES,strategyInventory,strategyEvidence,selectStrategyEvidence,recommendBatch,type StrategyEvidence} from './breadth-strategy';
import {parseHomeMinutes} from './home-learning';
import VocabularyTags from './VocabularyTags.vue';
import CorpusCollocationReference from './CorpusCollocationReference.vue';
import DictionaryReference from './DictionaryReference.vue';
import KnownWordImport from './KnownWordImport.vue';
import BreadthExpansion from './BreadthExpansion.vue';
import BreadthGaps from './BreadthGaps.vue';
import BreadthPool from './BreadthPool.vue';
import BreadthSchedule from './BreadthSchedule.vue';
import BreadthNextStep from './BreadthNextStep.vue';
import BreadthFill from './BreadthFill.vue';
import { buildVocabularyTags, examBankInfo, collectionPriority, hasMeaning, type VocabularyBank } from './vocabulary-tags';
const props=defineProps<{banks:VocabularyBank[]}>();
const {supported:audioSupported,locale,voiceLabel,playing,error:audioError,spokenText,play,stop}=useWordSpeech();
function speakWord(text:string){if(playing.value&&spokenText.value===text)stop();else play(text)}
const tagIndex=computed(()=>buildVocabularyTags(props.banks));
const tagFilter=ref('all'),readiness=ref('all'),priority=ref(true),page=ref(1);
const posFilter=ref<PosFacet|'all'>('all');
const qualityFilter=ref<QualityFilter>('all'), rawPartFilter=ref(''), missingPart=ref(false);
const qualityLabels:Record<QualityFilter,string>={all:'全部资料',complete:'四项齐全',incomplete:'任一资料待补',part:'待补词性',meaning:'待补释义',phonetic:'待补音标',example:'待补例句'};
const route=useRoute();
const reportSearch=computed(()=>route.query.reportSearch==='1');
const alphabetic=ref(false),detailId=ref<string|null>(null),selection=ref<string[]>([]),bulkNotice=ref('');
type Mastery='NEW'|'PASSIVE'|'LEARNING'|'ACTIVE';type Word={id:string;text:string;meaning:string;part:string;phonetic:string;example:string;mastery:Mastery};
const emit=defineEmits<{review:[id:string];refresh:[]}>();
const words=ref<Word[]>([]),query=ref(''),filter=ref('all'),editing=ref<Word|null>(null),adding=ref(false),busy=ref(false),error=ref('');const form=ref({text:'',meaning:'',part:'',phonetic:'',example:'',mastery:'NEW' as Mastery});
const matching=computed(()=>words.value.filter(w=>(tagFilter.value==='all'||(tagFilter.value==='exam:both'?['exam:雅思','exam:考研'].every(key=>tagIndex.value.get(w.id)?.some(t=>t.key===key)):tagIndex.value.get(w.id)?.some(t=>t.key===tagFilter.value)))&&(filter.value==='all'||w.mastery===filter.value)&&(posFilter.value==='all'||classifyPart(w.part).includes(posFilter.value))&&(reportSearch.value?`${w.text} ${w.meaning}`:`${w.text} ${w.meaning} ${w.part} ${w.phonetic}`).toLowerCase().includes(query.value.trim().toLowerCase())));
const readyCount=computed(()=>matching.value.filter(hasMeaning).length);
const visible=computed(()=>{
 const rows=filterQuality(matching.value.filter(w=>(readiness.value==='all'||(readiness.value==='ready'?hasMeaning(w):!hasMeaning(w)))&&(!missingPart.value||!w.part.trim())&&w.part.toLowerCase().includes(rawPartFilter.value.trim().toLowerCase())),qualityFilter.value);
 return priority.value?rows.sort((a,b)=>collectionPriority(tagIndex.value.get(b.id))-collectionPriority(tagIndex.value.get(a.id))||a.text.localeCompare(b.text)||a.id.localeCompare(b.id)):alphabetic.value?rows.sort((a,b)=>a.text.localeCompare(b.text)||a.id.localeCompare(b.id)):rows;
});
const pageSize=ref(50), wordsLoading=ref(false), editorPanel=ref<HTMLElement|null>(null);
const masteryFilters=[{value:'all',label:'全部词汇',stars:''},{value:'NEW',label:'生词',stars:'☆☆☆'},{value:'PASSIVE',label:'能理解',stars:'★☆☆'},{value:'LEARNING',label:'正在运用',stars:'★★☆'},{value:'ACTIVE',label:'主动使用',stars:'★★★'}] as const;
const masteryCounts=computed(()=>({all:words.value.length,...masteryDistribution(words.value)}));
const hasFilters=computed(()=>!!query.value||filter.value!=='all'||tagFilter.value!=='all'||readiness.value!=='all'||posFilter.value!=='all'||qualityFilter.value!=='all'||!!rawPartFilter.value||missingPart.value);
const moreFilters=ref(false),showListPhonetic=ref(true),showListSources=ref(true);
const extraFilterLabels=computed(()=>[readiness.value==='ready'?'已有释义':readiness.value==='missing'?'待补释义':'',posFilter.value==='all'?'':posFacets.find(f=>f.id===posFilter.value)?.label??'',qualityFilter.value==='all'?'':qualityLabels[qualityFilter.value],rawPartFilter.value?'词性：'+rawPartFilter.value:'',missingPart.value?'缺失词性':''].filter(Boolean));
const paged=computed(()=>visible.value.slice((page.value-1)*pageSize.value,page.value*pageSize.value));
const detailWord=computed(()=>paged.value.find(w=>w.id===detailId.value));
const detailLayout=ref<HTMLElement|null>(null),detailHost=ref<HTMLElement|null>(null),wideDetail=ref(false);
watch(detailLayout,(element,_,onCleanup)=>{
 wideDetail.value=false;
 if(!element||typeof ResizeObserver==='undefined')return;
 const measure=()=>{wideDetail.value=element.clientWidth>=1050};
 measure();const observer=new ResizeObserver(measure);observer.observe(element);onCleanup(()=>observer.disconnect());
},{flush:'post'});
function closeWordDetail(){const id=detailId.value;detailId.value=null;if(id)void nextTick(()=>document.getElementById('word-detail-button-'+id)?.focus({preventScroll:true}))}
const pageCount=computed(()=>Math.max(1,Math.ceil(visible.value.length/pageSize.value)));
const pageStart=computed(()=>visible.value.length?(page.value-1)*pageSize.value+1:0);
const pageEnd=computed(()=>Math.min(page.value*pageSize.value,visible.value.length));
const focusIds=ref<string[]>([]),focusIndex=ref(0),focusHidden=ref(false),focusRevealed=ref(false),focusPromoted=ref<string[]>([]);
const focusRegion=ref<HTMLElement|null>(null),focusStartButton=ref<HTMLButtonElement|null>(null),focusSearchInput=ref<HTMLInputElement|null>(null);
const focusActive=computed(()=>focusIds.value.length>0);
const focusWordMap=computed(()=>new Map(words.value.map(w=>[w.id,w])));
const focusWord=computed(()=>focusWordMap.value.get(focusIds.value[focusIndex.value]));
const focusFinished=computed(()=>focusActive.value&&focusIndex.value>=focusIds.value.length);
const focusMeaningVisible=computed(()=>!focusHidden.value||focusRevealed.value);
const focusCanRecognize=computed(()=>!!focusWord.value&&focusWord.value.mastery==='NEW'&&hasMeaning(focusWord.value));
const focusMasteryLabel=computed(()=>masteryFilters.find(item=>item.value===focusWord.value?.mastery)?.label??'—');
function focusRegionNow(scroll=false){void nextTick(()=>{if(scroll)focusRegion.value?.scrollIntoView({block:'start'});focusRegion.value?.focus({preventScroll:true})})}
function startFocus(){
 if(busy.value||wordsLoading.value||editing.value||adding.value||!paged.value.length)return;
 focusIds.value=focusQueue(paged.value);focusIndex.value=0;focusRevealed.value=false;focusPromoted.value=[];error.value='';stop();focusRegionNow(true);
}
function closeFocus(restoreFocus=true){
 if(busy.value)return;
 stop();focusIds.value=[];focusIndex.value=0;focusRevealed.value=false;focusPromoted.value=[];
 if(restoreFocus)void nextTick(()=>{const start=focusStartButton.value;const target=start&&!start.disabled?start:focusSearchInput.value;target?.scrollIntoView({block:'nearest'});target?.focus({preventScroll:true})});
}
function moveFocus(delta:number){
 if(busy.value||!focusActive.value)return;
 const next=Math.min(focusIds.value.length,Math.max(0,focusIndex.value+delta));
 if(next===focusIndex.value)return;
 stop();focusIndex.value=next;focusRevealed.value=false;error.value='';focusRegionNow();
}
function revealFocus(){focusRevealed.value=true;focusRegionNow()}
async function recognizeFocus(){
 const word=focusWord.value;
 if(busy.value||!word||!focusCanRecognize.value||!focusMeaningVisible.value)return;
 if(await change(word,'PASSIVE')){
  focusPromoted.value=[...new Set([...focusPromoted.value,word.id])];moveFocus(1);
 }else focusRegionNow();
}
function onFocusKey(event:KeyboardEvent){
 const target=event.target;
 const blocked=target instanceof Element&&!!target.closest('input,textarea,select,button,a,summary,[contenteditable]:not([contenteditable="false"]),[role="textbox"],[role="combobox"],[data-focus-reference]');
 const action=focusShortcut({key:event.key,repeat:event.repeat,modified:event.altKey||event.ctrlKey||event.metaKey||event.shiftKey,composing:event.isComposing,blocked,visible:focusMeaningVisible.value,audio:!!focusWord.value&&audioSupported,canRecognize:focusCanRecognize.value,busy:busy.value});
 if(!action)return;event.preventDefault();
 if(action==='close')closeFocus();
 else if(action==='previous')moveFocus(-1);
 else if(action==='next')moveFocus(1);
 else if(action==='reveal'&&focusWord.value)revealFocus();
 else if(action==='audio'&&focusWord.value)speakWord(focusWord.value.text);
 else if(action==='recognize')void recognizeFocus();
}
watch([query,filter,tagFilter,readiness,posFilter,qualityFilter,rawPartFilter,missingPart,priority,alphabetic,pageSize],()=>page.value=1);
watch([query,filter,tagFilter,readiness,posFilter,qualityFilter,rawPartFilter,missingPart,priority,alphabetic,pageSize,page],()=>{detailId.value=null;selection.value=[]});
function applyLinkFilters(){
 if(route.name!=='words')return;
 const {mastery,source,readiness:state,q,pos,quality,part,missing}=route.query;
 posFilter.value=typeof pos==='string'&&posFacets.some(f=>f.id===pos)?pos as PosFacet:'all';
 filter.value=typeof mastery==='string'&&masteryFilters.some(item=>item.value===mastery)?mastery:'all';
 tagFilter.value=typeof source==='string'&&(['exam:雅思','exam:考研','exam:both'].includes(source)||source.startsWith('bank:'))?source:'all';
 readiness.value=state==='ready'||state==='missing'?state:'all';
 query.value=typeof q==='string'?q.slice(0,200):'';
 qualityFilter.value=typeof quality==='string'&&['complete','incomplete',...qualityFields].includes(quality)?quality as QualityFilter:'all';
 rawPartFilter.value=typeof part==='string'?part.slice(0,100):'';missingPart.value=missing==='1';
}
async function openLinkedProfile(){
 const id=route.query.profile;
 if(route.name!=='words'||typeof id!=='string'||wordsLoading.value||!id)return;
 await nextTick();
 const index=visible.value.findIndex(w=>w.id===id);if(index<0)return;
 page.value=Math.floor(index/pageSize.value)+1;await nextTick();
 if(route.name==='words'&&route.query.profile===id&&paged.value.some(w=>w.id===id))detailId.value=id;
}
watch(()=>route.query,()=>{if(focusActive.value)closeFocus(false);applyLinkFilters();void openLinkedProfile()});
watch(wordsLoading,loading=>{if(!loading)void openLinkedProfile()});
const selectable=computed(()=>paged.value.filter(w=>w.mastery==='NEW'));
const selectedWords=computed(()=>selectable.value.filter(w=>selection.value.includes(w.id)));
const allSelected=computed(()=>selectable.value.length>0&&selectedWords.value.length===selectable.value.length);
function toggleSelection(id:string,checked:boolean){if(busy.value)return;bulkNotice.value='';selection.value=checked?[...new Set([...selection.value,id])]:selection.value.filter(x=>x!==id)}
function togglePageSelection(){if(busy.value)return;bulkNotice.value='';selection.value=allSelected.value?[]:selectable.value.map(w=>w.id)}
function toggleWordDetail(id:string){
 if(detailId.value===id){closeWordDetail();return}
 detailId.value=id;
 if(wideDetail.value)void nextTick(()=>{if(detailId.value===id&&wideDetail.value)document.getElementById('word-inspector-heading-'+id)?.focus()});
}
function compactTags(id:string){const tags=tagIndex.value.get(id)??[];return tags.slice(0,3)}
function jumpPage(event:Event){const input=event.target as HTMLInputElement;const requested=Number(input.value);if(Number.isFinite(requested))page.value=Math.max(1,Math.min(pageCount.value,Math.trunc(requested)));input.value=String(page.value)}
async function bulkRecognize(){
 const targets=selectedWords.value.slice();
 if(busy.value||!targets.length||!window.confirm('将 '+targets.length+' 个已选生词标记为 1 星（能理解）？请确认你确实认识这些词。'))return;
 busy.value=true;error.value='';bulkNotice.value='';
 let saved=0,failed=0;
 const unsuccessful:string[]=[];
 try{
  for(const word of targets){
   try{await api('/words/'+encodeURIComponent(word.id)+'/mastery',{method:'PATCH',body:JSON.stringify({mastery:'PASSIVE'})});applyWordMastery(word.id,'PASSIVE');saved++}
   catch{failed++;unsuccessful.push(word.id)}
  }
  selection.value=unsuccessful;
  if(saved)emit('refresh');
  bulkNotice.value='已标记 '+saved+' 词为能理解'+(failed?'；'+failed+' 词提交失败，请重新选择后重试。':'。');
 }finally{busy.value=false}
}
function resetFilters(){query.value='';filter.value='all';tagFilter.value='all';readiness.value='all';posFilter.value='all';qualityFilter.value='all';rawPartFilter.value='';missingPart.value=false}
const addBankId=ref(''),memberBankId=ref('');
const editorViews=[{id:'basic',label:'基础资料'},{id:'senses',label:'个人义项'},{id:'banks',label:'词库关联'},{id:'context',label:'语境与词族'}] as const;
const editorView=ref<typeof editorViews[number]['id']>('basic');
const editorReturnFocus=ref<HTMLElement|null>(null);
function switchEditorView(view:typeof editorViews[number]['id']){editorView.value=view;void nextTick(()=>{const body=editorPanel.value?.querySelector('.vocabulary-editor-body');if(body)body.scrollTop=0})}
function restoreEditorFocus(){const target=editorReturnFocus.value;editorReturnFocus.value=null;void nextTick(()=>{if(target?.isConnected)target.focus({preventScroll:true})})}

const snapshotBank=(bank:VocabularyBank)=>/ \[(?:[a-f0-9]{40}|[a-f0-9]{64})\]$/.test(bank.name);
const customBanks=computed(()=>props.banks.filter(bank=>!snapshotBank(bank)));
const editingBanks=computed(()=>props.banks.filter(bank=>editing.value&&bank.words.some(word=>word.id===editing.value?.id)));
function openEditor(word?:Word){
 if(busy.value)return;
 if((editing.value||adding.value)&&(!allowEditorLeave()||!window.confirm('放弃当前未保存的词汇表单？')))return;
 if(!editing.value&&!adding.value)editorReturnFocus.value=document.activeElement instanceof HTMLElement?document.activeElement:null;
 editing.value=word?{...word}:null;adding.value=!word;memberBankId.value='';editorView.value='basic';
 if(!word)form.value={text:'',meaning:'',part:'',phonetic:'',example:'',mastery:'NEW'};
 addBankId.value=customBanks.value.find(bank=>'bank:'+bank.id===tagFilter.value)?.id??'';
 void nextTick(()=>{editorPanel.value?.querySelector('input')?.focus({preventScroll:true})});
}
function closeEditor(){if(busy.value||!allowEditorLeave())return;if((editing.value||adding.value)&&!window.confirm('关闭当前词汇表单？未保存的修改将丢失。'))return;editing.value=null;adding.value=false;form.value={text:'',meaning:'',part:'',phonetic:'',example:'',mastery:'NEW'};restoreEditorFocus();}
async function refreshEditorMembership(action:()=>Promise<unknown>){
 if(busy.value)return;busy.value=true;error.value='';
 try{await action();await refresh();graphRevision.value++;emit('refresh')}catch(e){error.value=e instanceof Error?e.message:'词汇操作失败'}finally{busy.value=false}
}
function addMembership(){
 const id=editing.value?.id,bank=memberBankId.value;if(!id||!customBanks.value.some(b=>b.id===bank))return;
 void refreshEditorMembership(async()=>{await api('/banks/'+encodeURIComponent(bank)+'/members',{method:'POST',body:JSON.stringify({wordId:id})});memberBankId.value='';});
}
function removeMembership(bank:VocabularyBank,word:Word){
 if(snapshotBank(bank)||!window.confirm('从「'+examBankInfo(bank.name).label+'」移出 '+word.text+'？词条及学习历史将保留。'))return;
 void refreshEditorMembership(()=>api('/banks/'+encodeURIComponent(bank.id)+'/members/'+encodeURIComponent(word.id),{method:'DELETE'}));
}
function deletePersonalWord(word:Word){
 if(editingBanks.value.length||word.mastery!=='NEW'||!allowEditorLeave()||!window.confirm('永久删除个人词条 '+word.text+'？仅允许没有词库关联和学习记录的生词。'))return;
 void refreshEditorMembership(async()=>{await api('/words/'+encodeURIComponent(word.id),{method:'DELETE'});editing.value=null;detailId.value=null;});
}
async function loadWords(){wordsLoading.value=true;error.value='';try{await refresh()}catch(e){error.value=e instanceof Error?e.message:'无法读取词汇，请检查本地服务。'}finally{wordsLoading.value=false}}
watch(pageCount,n=>page.value=Math.min(page.value,n));
async function api<T>(url:string,init?:RequestInit):Promise<T>{const r=await fetch('/api'+url,{...init,headers:{'Content-Type':'application/json'}});const body=await r.json();if(!r.ok)throw Error(Array.isArray(body.message)?body.message.join('；'):body.message||'请求失败');return body}
let wordsRequest=0;
async function refresh(){const request=++wordsRequest;const result=await api<Word[]>('/words');if(request===wordsRequest)words.value=result}
const graphRevision=ref(0);
function applyWordMastery(id:string,mastery:Mastery){wordsRequest++;graphRevision.value++;const activeWord=words.value.find(w=>w.id===id);if(activeWord)activeWord.mastery=mastery}
function familySaved(){emit('refresh');void refresh().catch(e=>error.value=e.message)}
async function change(w:Word,mastery:Mastery){if(busy.value)return false;busy.value=true;error.value='';try{await api('/words/'+encodeURIComponent(w.id)+'/mastery',{method:'PATCH',body:JSON.stringify({mastery})});applyWordMastery(w.id,mastery);emit('refresh');return true}catch(e){error.value=e instanceof Error?e.message:'掌握度保存失败';return false}finally{busy.value=false}}
async function save(){if(busy.value||!allowEditorLeave())return;busy.value=true;error.value='';try{if(editing.value){const {id,text,meaning,part,phonetic,example}=editing.value;await api('/words/'+encodeURIComponent(id),{method:'PATCH',body:JSON.stringify({...(!editingBanks.value.some(snapshotBank)&&text!==words.value.find(word=>word.id===id)?.text?{spelling:text}:{}),meaning,part,phonetic,example})});editing.value=null}else{if(addBankId.value){if(!customBanks.value.some(bank=>bank.id===addBankId.value))throw Error('所选词库不可编辑');const {text,meaning,part,phonetic,example}=form.value;await api('/banks/'+encodeURIComponent(addBankId.value)+'/words',{method:'POST',body:JSON.stringify({words:[{text,meaning,part,phonetic,example}]})})}else await api('/words',{method:'POST',body:JSON.stringify(form.value)});form.value={text:'',meaning:'',part:'',phonetic:'',example:'',mastery:'NEW'};adding.value=false}await refresh();graphRevision.value++;emit('refresh');restoreEditorFocus()}catch(e){error.value=(e as Error).message}finally{busy.value=false}}
const breadth=computed(()=>route.name==='sprint'), size=ref(50), scope=ref('all'), mode=ref('continuous');
const initializingBreadth=ref(false),crossBand=ref(false),initFailed=ref(false),checkpointError=ref(''),resumed=ref(false),skipped=ref<string[]>([]),batchIds=ref<string[]>([]);
const revealMode=ref<'visible'|'recall'>('visible'), revealed=ref<Record<string,boolean>>({}), expanded=ref<Record<string,boolean>>({});
const breadthPanel=ref<HTMLElement|null>(null);
const gapsRef=ref<InstanceType<typeof BreadthGaps>|null>(null);
const fillRef=ref<InstanceType<typeof BreadthFill>|null>(null);
const expansionRef=ref<InstanceType<typeof BreadthExpansion>|null>(null);
let initialized=false;
const expansionActive=computed(()=>expansionRef.value?.isActive()??false);
type AuxView='plan'|'pool'|'specialty'|'maintenance';
const auxView=ref<AuxView>(route.query.pool==='reading'||route.hash==='#reading-vocabulary-pool'?'pool':route.hash==='#breadth-specialty'?'specialty':route.query.pool==='maintenance'?'maintenance':'plan');
const lockedAuxView=computed<AuxView|null>(()=>expansionActive.value?'specialty':fillRef.value?.hasUnsavedWork()||gapsRef.value?.hasUnsavedWork()?'maintenance':null);
const effectiveAuxView=computed(()=>lockedAuxView.value??auxView.value);
watch(()=>[route.query.pool,route.hash],([pool,hash])=>{if(pool==='reading'||hash==='#reading-vocabulary-pool')auxView.value='pool';else if(hash==='#breadth-specialty')auxView.value='specialty';else if(pool==='maintenance')auxView.value='maintenance';else if(hash==='#breadth-reinforcement')auxView.value='plan'});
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
type BreadthStatus={pace?:StrategyEvidence;date:string;asOf:string;today:{actions:number;words:number;known:number;later:number;promoted:number};recommended:{budget:number;left:number;handledIds:string[]};deferred:number;due:number;states:{wordId:string;dueAt:string|null;deferCount:number}[]};
const status=ref<BreadthStatus|null>(null),statusError=ref('');
const strategyMinutes=ref(parseHomeMinutes(route.query.minutes)??10),strategySamples=ref<TimingSample[]>([]),strategyStorageError=ref(false);
function refreshStrategySamples(){try{strategySamples.value=readTiming(localStorage);strategyStorageError.value=false}catch{strategySamples.value=[];strategyStorageError.value=true}}
const strategyAvailable=computed(()=>status.value?strategyInventory(words.value,status.value):null);
const strategyStats=computed(()=>selectStrategyEvidence(status.value?.pace,strategyEvidence(strategySamples.value,status.value?Date.parse(status.value.asOf):Date.now())));
const strategy=computed(()=>status.value&&strategyAvailable.value?recommendBatch(strategyMinutes.value,status.value.recommended.left,strategyAvailable.value,strategyStats.value):null);
const schedule=computed(()=>new Map((status.value?.states??[]).map(s=>[s.wordId,s.dueAt])));
function priorityOf(id:string){const due=schedule.value.get(id);return !due?1:Date.parse(due)<=Date.now()?0:2}
async function loadStatus(){try{status.value=await api<BreadthStatus>('/vocabulary/breadth/status');statusError.value=''}catch(e){statusError.value=e instanceof Error?e.message:'学习统计读取失败'}}
const pendingRequests=ref<Record<string,{id:string;action:'known'|'later'}>>({});
const batch=ref<Word[]>([]), decisions=ref<Record<string,'known'|'later'>>({}), batchBusy=ref(false), batchError=ref(''), dirty=ref(false);
const candidates=computed(()=>words.value.filter(w=>w.mastery==='NEW'&&(scope.value==='all'||tagIndex.value.get(w.id)?.some(t=>t.key===scope.value))));
const ready=computed(()=>candidates.value.filter(w=>hasMeaning(w)&&priorityOf(w.id)!==2).sort((a,b)=>priorityOf(a.id)-priorityOf(b.id)||collectionPriority(tagIndex.value.get(b.id))-collectionPriority(tagIndex.value.get(a.id))||a.text.localeCompare(b.text)||a.id.localeCompare(b.id)));
const remaining=computed(()=>batch.value.filter(w=>!Object.hasOwn(decisions.value,w.id)));
const timingEligible=computed(()=>breadth.value&&!initializingBreadth.value&&!batchBusy.value&&!expansionActive.value&&remaining.value.length>0);
const timing=useBreadthTiming(timingEligible,breadthPanel);
watch(batchIds,()=>timing.reset());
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
 delete pendingRequests.value[word.id];timing.reset();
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
async function refreshNextStep(){
 if(batchBusy.value||initializingBreadth.value||hasPending.value||remaining.value.length||expansionActive.value)return;
 batchBusy.value=true;batchError.value='';
 try{await refresh();await loadStatus();refreshStrategySamples()}catch(e){statusError.value=e instanceof Error?e.message:'学习状态读取失败';batchError.value=statusError.value}finally{batchBusy.value=false}
}
async function startNextSpecialty(kind:'sense'|'collocation'){
 if(batchBusy.value||initializingBreadth.value||initFailed.value||hasPending.value||remaining.value.length||expansionActive.value||!expansionRef.value)return;
 auxView.value='specialty';await nextTick();
 await expansionRef.value.startPlanned(kind);
 await nextTick();document.getElementById('breadth-specialty')?.scrollIntoView({block:'start'});
}
async function startBatch(recommended=false,personalPool=false,timeBudget?:number,poolScope:'all'|'reading'='all'){
 if(batchBusy.value||initializingBreadth.value||initFailed.value||hasPending.value||remaining.value.length||expansionActive.value)return;
 syncBatch();batchError.value='';batchBusy.value=true;
 try{
  await loadStatus();if(statusError.value)throw Error(statusError.value);
  const limit=[30,50,75,100].includes(size.value)?size.value:50;
  let next:Word[],ranks:typeof rankMap.value={};
  if(recommended){
   let target=Math.min(100,status.value?.recommended.left??0);
   if(target<1){batchError.value='今日建议预算已完成，可继续手动组批。';return}
   await refresh();
   if(timeBudget!==undefined&&status.value){refreshStrategySamples();const plan=recommendBatch(timeBudget,status.value.recommended.left,strategyInventory(words.value,status.value),selectStrategyEvidence(status.value.pace,strategyEvidence(strategySamples.value,Date.parse(status.value.asOf))));target=plan.target;if(target<1){batchError.value=plan.reason==='time'?'本次时间预算较短，可增加可用时间后重试。':'暂无符合条件的可学词条，请补全释义或等待复现。';return}}
   const handled=new Set(status.value?.recommended.handledIds??[]);
   if(personalPool){const pool=await api<{recommendedIds:string[];readingRecommendation:{ids:string[]}}>('/vocabulary/breadth/pool');const available=new Map(words.value.filter(w=>w.mastery==='NEW'&&hasMeaning(w)&&priorityOf(w.id)!==2&&!handled.has(w.id)).map(w=>[w.id,w]));next=(poolScope==='reading'?pool.readingRecommendation.ids:pool.recommendedIds).flatMap(id=>{const row=available.get(id);return row?[row]:[]}).slice(0,target)}else {const asOf=timeBudget!==undefined&&status.value?Date.parse(status.value.asOf):Date.now();const atPriority=(id:string)=>{const due=schedule.value.get(id);return !due?1:Date.parse(due)<=asOf?0:2};next=words.value.filter(w=>w.mastery==='NEW'&&hasMeaning(w)&&atPriority(w.id)!==2&&!handled.has(w.id)).sort((a,b)=>atPriority(a.id)-atPriority(b.id)||collectionPriority(tagIndex.value.get(b.id))-collectionPriority(tagIndex.value.get(a.id))||a.text.localeCompare(b.text)||a.id.localeCompare(b.id)).slice(0,target);}
   snapshotId.value='';scope.value='all';await nextTick();
   if(!next.length){batchError.value=personalPool?(poolScope==='reading'?'阅读补缺暂无符合预算和复现条件的词条，请先收藏或补释义。':'高价值词汇池暂无剩余可学词条，请刷新词汇池或使用普通批次。'):'全词库暂无剩余可学词条，请补充释义或等待复现。';return}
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
 const bankSource=readVocabularyBankSource(route.query.source,props.banks);
 if(bankSource){
  if(remaining.value.length||hasPending.value||batchBusy.value){if(scope.value!==bankSource||snapshotId.value)batchError.value='已保留当前批次。完成或结束后可按新词库组批。';return;}
  snapshotId.value='';scope.value=bankSource;return;
 }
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
const frequencyError=ref(''),retryingFrequency=ref(false);
async function loadFrequencySources(){
 try{
  snapshots.value=await api<FrequencySnapshot[]>('/vocabulary/frequency/snapshots');
  frequencyError.value='';
  return true;
 }catch(e){
  snapshots.value=[];
  frequencyError.value=e instanceof Error&&e.message?e.message:'词频来源读取失败';
  return false;
 }
}
async function retryFrequencySources(){
 if(retryingFrequency.value||initializingBreadth.value)return;
 retryingFrequency.value=true;
 try{if(await loadFrequencySources())await applyFrequencyTarget()}
 finally{retryingFrequency.value=false}
}
async function initializeBreadth(){
 if(initializingBreadth.value)return;
 initializingBreadth.value=true;initFailed.value=false;batchError.value='';
 try{
  await refresh();
  await loadStatus();if(statusError.value)throw Error(statusError.value);
  refreshStrategySamples();
  // An ordinary checkpoint only needs current words and learning status.
  // Never silently change a ranked checkpoint into a personal batch.
  const sourcesReady=await loadFrequencySources();
  const rows=snapshots.value;
  let saved:Checkpoint|null=null;
  try{const raw=localStorage.getItem(BREADTH_CHECKPOINT_KEY);saved=parseCheckpoint(raw);if(raw&&!saved)checkpointError.value='旧断点格式无效，请开始新批次。'}catch{checkpointError.value='浏览器断点不可读取。'}
  if(!sourcesReady&&(!saved||saved.snapshotId))throw Error(frequencyError.value);
  if(!saved&&rows.length)snapshotId.value=rows.find(r=>r.unit==='lemma')?.id??rows[0].id;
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
  await applyFrequencyTarget();
 }catch(e){initFailed.value=true;batchError.value=e instanceof Error?e.message:'学习状态读取失败，请重试'}finally{initializingBreadth.value=false;if(resumed.value)persistCheckpoint()}
 if(!initFailed.value&&!remaining.value.length&&route.hash==='#breadth-time'){await nextTick();document.getElementById('breadth-time')?.scrollIntoView({block:'start'})}
}
const familyPanel=ref<InstanceType<typeof WordFamilyPanel>|null>(null);
const sensesPanel=ref<InstanceType<typeof WordSensesPanel>|null>(null);
function allowEditorLeave(){
 return (familyPanel.value?.allowLeave()??true)&&(sensesPanel.value?.allowLeave()??true);
}
function allowLeave(next:Page|'not-found'){
 if(batchBusy.value||busy.value||initializingBreadth.value)return false;
 if(next!=='words'&&!allowEditorLeave())return false;
 const withinVocabulary=next==='words'||next==='sprint';
 if(next==='sprint'&&(editing.value||adding.value)&&!window.confirm('切换到万词速览？未保存的词汇表单将暂时隐藏。'))return false;
 if(!withinVocabulary&&(editing.value||adding.value)&&!window.confirm('离开词汇模块？尚未保存的词汇表单将丢失。'))return false;
 if((breadth.value&&next!=='sprint'||!withinVocabulary)&&(remaining.value.length||hasPending.value)){
  persistCheckpoint();
  if(checkpointError.value&&!withinVocabulary&&!window.confirm('浏览器断点保存失败，仍要离开？'))return false;
 }
 if(breadth.value&&next!=='sprint'){
  if(expansionRef.value&&!expansionRef.value.allowLeave())return false;
  if(gapsRef.value&&!gapsRef.value.allowLeave())return false;
  if(fillRef.value&&!fillRef.value.allowLeave())return false;
 }
 return true;
}
function hasUnsavedWork(){
 return !!familyPanel.value?.hasUnsavedWork()||!!sensesPanel.value?.hasUnsavedWork()||busy.value||batchBusy.value||initializingBreadth.value||!!editing.value||adding.value||
  !!expansionRef.value?.hasUnsavedWork()||!!gapsRef.value?.hasUnsavedWork()||!!fillRef.value?.hasUnsavedWork()||((remaining.value.length>0||hasPending.value)&&!!checkpointError.value);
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
 const milliseconds=timing.take();
 batchBusy.value=true;
 try{
  const result=await api<{mastery:Mastery;replayed:boolean;decision:{id:string;wordId:string;createdAt:string;before:Mastery;after:Mastery;dueAt:string|null}}>('/words/'+encodeURIComponent(w.id)+'/breadth-decision',{method:'POST',body:JSON.stringify(request)});
  if(!existing&&!result.replayed&&result.decision.id===request.id&&result.decision.wordId===w.id)timing.save({id:request.id,wordId:w.id,createdAt:result.decision.createdAt,milliseconds,promoted:result.decision.before==='NEW'&&result.decision.after==='PASSIVE'});
  delete pendingRequests.value[w.id];
  stop();
  w.mastery=result.mastery;applyWordMastery(w.id,result.mastery);
  if(known)dirty.value=true;
  decisions.value={...decisions.value,[w.id]:action};persistCheckpoint();
  await loadStatus();refreshStrategySamples();
  if(!remaining.value.length){syncBatch();try{await api('/vocabulary/milestones/snapshot',{method:'POST'})}catch{checkpointError.value='本批学习记录已保存，词汇量快照未能保存；成长看板可重试。'}}
  if(mode.value==='continuous'&&(document.activeElement===document.body||breadthPanel.value?.contains(document.activeElement)))focusPanel();
 }catch(e){batchError.value=e instanceof Error?e.message:'保存失败，请重试'}finally{batchBusy.value=false;if(!breadth.value)syncBatch()}
}
async function resumeBreadth(){
 if(initializingBreadth.value)return;
 initializingBreadth.value=true;initFailed.value=false;batchError.value='';
 try{
  await refresh();await loadStatus();if(statusError.value)throw Error(statusError.value);
  if(batchIds.value.length){
   const cooling=new Set((status.value?.states??[]).filter(s=>s.dueAt&&Date.parse(s.dueAt)>Date.now()).map(s=>s.wordId));
   const checkpoint:Checkpoint={version:1,ids:batchIds.value,skipped:skipped.value,decisions:decisions.value,pending:pendingRequests.value,ranks:rankMap.value,size:size.value,scope:scope.value,snapshotId:snapshotId.value,band:band.value,crossBand:crossBand.value,mode:mode.value==='list'?'list':'continuous',revealMode:revealMode.value};
   const restored=restoreRows(checkpoint,words.value,cooling);
   batch.value=restored.rows;skipped.value=restored.skipped;
   pendingRequests.value=Object.fromEntries(Object.entries(pendingRequests.value).filter(([key])=>restored.rows.some(w=>w.id===key)));
  }
  await applyFrequencyTarget();if(remaining.value.length)focusPanel();
 }catch(e){initialized=false;initFailed.value=true;batchError.value=e instanceof Error?e.message:'学习状态读取失败，请重试'}finally{initializingBreadth.value=false;if(!initFailed.value)persistCheckpoint()}
}
watch(breadth,active=>{
 if(active){if(!initialized)void initializeBreadth();else void resumeBreadth()}
 else{syncBatch();stop();applyLinkFilters();void loadWords()}
});
watch(()=>[route.query.snapshot,route.query.band,route.query.source],()=>{if(breadth.value&&initialized&&!initializingBreadth.value)void applyFrequencyTarget()});
onBeforeUnmount(()=>{syncBatch();stop()});
onMounted(()=>{if(breadth.value)void initializeBreadth();else{applyLinkFilters();void loadWords()}});
</script>
<template><main class="words-page" :class="{'vocabulary-workspace':!breadth}"><header><h1>词汇中心</h1><div class="row vocabulary-header-actions"><button v-if="!breadth&&!focusActive" :disabled="busy" @click="openEditor()">＋ 添加词汇</button></div></header><VocabularyTabs/>
<template v-if="!breadth&&focusActive">
 <section ref="focusRegion" class="panel vocabulary-focus" tabindex="-1" aria-label="词汇专注浏览" @keydown="onFocusKey">
  <div class="focus-top"><div><p class="sub">本页筛选快照 · {{focusIds.length}} 词</p><h2>专注浏览</h2></div><button class="quiet" type="button" :disabled="busy" @click="closeFocus()">退出专注 · Esc</button></div>
  <div class="focus-progress"><progress :value="Math.min(focusIndex+1,focusIds.length)" :max="focusIds.length" aria-label="当前浏览位置"></progress><span class="sub">{{focusFinished?'已到批次末尾':(focusIndex+1)+' / '+focusIds.length}} · 本轮升星 {{focusPromoted.length}} 词</span></div>
  <p v-if="error" class="notice error" role="alert">{{error}}。当前词条已保留，可重试。</p>
  <p v-if="audioError" class="notice error" role="alert">{{audioError}}</p>
  <template v-if="focusFinished">
   <div class="focus-completion"><h3>已到达本页末尾</h3><p>本轮实际保存了 {{focusPromoted.length}} 个一星词汇。</p><p class="sub">浏览位置与掌握度自评分别计算。返回词汇库可切换下一页或调整筛选。</p><button type="button" @click="closeFocus()">返回词汇列表</button><button type="button" class="quiet" @click="moveFocus(-1)">返回最后一词</button></div>
  </template>
  <template v-else>
   <div class="focus-preferences"><label><input v-model="focusHidden" type="checkbox" :disabled="busy" @change="focusRevealed=false"> 先看单词，再揭晓释义</label><span class="sub">默认为直接浏览</span></div>
   <article v-if="focusWord" :key="focusWord.id" class="focus-card">
    <div class="focus-word-meta"><span>{{focusMasteryLabel}}</span><span v-if="focusWord.phonetic" lang="en">{{focusWord.phonetic}}</span></div>
    <h3 lang="en">{{focusWord.text}}</h3>
    <button v-if="audioSupported" type="button" class="quiet focus-audio" @click="speakWord(focusWord.text)">{{playing&&spokenText===focusWord.text?'停止朗读':'朗读 · 4'}}</button>
    <VocabularyTags :tags="tagIndex.get(focusWord.id)"/>
    <div v-if="focusMeaningVisible" class="focus-answer">
     <span v-if="focusWord.part" class="sub">{{focusWord.part}}</span><p class="focus-meaning">{{focusWord.meaning||'待补释义'}}</p>
     <p v-if="focusWord.example" class="focus-example" lang="en">{{focusWord.example}}</p>
     <details data-focus-reference><summary>词典与搭配参考</summary><DictionaryReference :key="'focus-dictionary:'+focusWord.id" :word-id="focusWord.id"/><CorpusCollocationReference :key="'focus-corpus:'+focusWord.id" :word-id="focusWord.id" :word-text="focusWord.text"/></details>
     <div data-focus-reference><WordGraphExplorer :key="focusWord.id" :word="focusWord.text" :disabled="busy" :revision="graphRevision"/></div>
    </div>
    <button v-else type="button" class="quiet" @click="revealFocus">揭晓释义 · 3</button>
   </article>
   <p v-else class="empty">此词条已不在当前词库中，可继续浏览下一词。</p>
   <div class="focus-controls"><button type="button" class="quiet" :disabled="busy||focusIndex===0" @click="moveFocus(-1)">← 上一词</button><button type="button" class="quiet" :disabled="busy" @click="moveFocus(1)">下一词 · 2 / →</button><button type="button" :disabled="busy||!focusCanRecognize||!focusMeaningVisible" @click="recognizeFocus">{{busy?'保存中…':'认识 · 1 星 · 下一词（1）'}}</button></div>
   <p class="sub focus-hint">快捷键在浏览区获得焦点时生效。直接跳转仅移动浏览位置；升星只用于有释义的生词，成功保存后才前进。</p>
  </template>
 </section>
</template><template v-else-if="breadth"><section ref="breadthPanel" tabindex="-1" class="panel breadth-panel" aria-label="万词速览" @keydown="onBreadthKey">
<h2>{{remaining.length?'当前学习批次':'接受性词汇积累'}}</h2><LoadingSkeleton v-if="initializingBreadth&&!remaining.length" layout="word" label="正在读取学习状态与语料来源"/><LoadingSkeleton v-else-if="initializingBreadth" layout="lines" :rows="1" label="正在核对当前批次"/>
<p v-if="error" class="notice error" role="alert">{{error}}</p>
<div v-if="status" v-show="!remaining.length" class="breadth-daily-summary" aria-live="polite"><strong>今日学习</strong><span>已处理 <b>{{status.today.words}}</b> / {{status.recommended.budget}} 词</span><span>到期复现 <b>{{status.due}}</b></span></div>
<section v-if="strategy&&strategyAvailable&&!statusError" v-show="!remaining.length" id="breadth-time" class="strategy-card" data-breadth-detail aria-label="时间预算学习策略"><div class="strategy-heading"><div><h3>推荐学习</h3></div><label>可用时间 <select aria-label="可用时间" v-model.number="strategyMinutes" :disabled="batchBusy||initializingBreadth||!!remaining.length"><option v-for="minutes in TIME_CHOICES" :key="minutes" :value="minutes">{{minutes}} 分钟</option></select></label></div><div class="strategy-stats"><div><span>建议本批</span><strong>{{strategy.target}} 词</strong></div><div><span>优先复现</span><strong>{{strategy.due}} 词</strong></div><div><span>新词候选</span><strong>{{strategy.fresh}} 词</strong></div><div><span>估计用时</span><strong>{{strategy.estimatedMinutes===null?'待积累样本':strategy.estimatedMinutes+' 分钟'}}</strong></div></div><p v-if="strategy.reason==='budget'" class="sub">今日建议预算已完成，可手动继续学习。</p><p v-else-if="strategy.reason==='inventory'" class="sub">全词库暂无符合条件的可学词条，可补全释义或等待到期。</p><p v-else-if="strategy.reason==='time'" class="sub">可用时间不足以按近期平均速度安排一词，请增大时间预算。</p><div class="row"><button type="button" :disabled="!strategy.target||batchBusy||initializingBreadth||initFailed||expansionActive||!!remaining.length||hasPending" @click="startBatch(true,false,strategyMinutes)">开始推荐的 {{strategy.target}} 词批次</button></div><details class="breadth-secondary-detail"><summary>推荐依据与预计用时</summary><p class="sub">可学 {{strategyAvailable.due+strategyAvailable.fresh}} 词（到期 {{strategyAvailable.due}}）；暂缓中 {{strategyAvailable.cooling}} · 缺释义 {{strategyAvailable.missing}}<template v-if="strategy.remainingDue"> · 本批后预计另有 {{strategy.remainingDue}} 个到期词</template>。</p><p v-if="strategyStorageError&&strategyStats.source==='pilot'" class="sub">本浏览器计时不可读取，采用小批试学。</p><p v-else-if="strategyStats.secondsPerAction===null" class="sub">近 7 天{{status?.pace?'服务器':'本机'}}有效计时 {{strategyStats.samples}} 次 / {{strategyStats.minutes}} 分钟，至少 10 次且累计 2 分钟后使用实际速度；当前小批试学，时长待测。</p><p v-else class="sub">近 7 天{{strategyStats.source==='server'?'跨设备服务器':'本机'}} {{strategyStats.samples}} 次有效计时，平均每次 {{strategyStats.secondsPerAction.toFixed(1)}} 秒，预留 20% 时间余量（基于有效计时，实际总耗时可能更长）。<template v-if="strategyStats.recognition!==null"> 样本升星事件占比 {{strategyStats.recognition}}%，属于自评观察，未用来推断长期记忆。</template></p><p class="sub">启动时重新校验预算、词条和样本；估计时长仅供参考。</p></details></section>
<p v-if="remaining.length" class="sub">本次操作计时 {{timing.seconds.value}} 秒 · {{timing.active.value?'计时中':'暂停'}}（后台、失焦与 60 秒无操作自动暂停）</p><p v-if="timing.storageError.value" class="sub" role="status">{{timing.storageError.value}}</p><p v-if="statusError" class="notice error" role="alert">{{statusError}} <button class="quiet" :disabled="batchBusy" @click="loadStatus">重试</button></p>
<p v-if="frequencyError&&!initFailed&&!initializingBreadth" class="notice error" role="alert">词频来源暂不可用：{{frequencyError}}。个人词库批次不受影响。<button type="button" class="quiet" :disabled="retryingFrequency||batchBusy" @click="retryFrequencySources">重新读取词频来源</button></p>
<p v-if="checkpointError" class="notice error" role="alert">{{checkpointError}}</p><p v-if="resumed" class="sub" role="status">已从本浏览器恢复批次；已重新核对数据库词条，状态变化跳过 {{skipped.length}} 词。<span v-if="hasPending"> 上次未确认的提交需按原操作重试。</span></p><details v-if="status" v-show="!remaining.length" class="breadth-secondary-detail breadth-daily-detail"><summary>今日统计与按预算组批</summary><div class="row breadth-daily-metrics"><span>确认理解 {{status.today.known}}</span><span>实际升星 {{status.today.promoted}}</span><span>暂缓 {{status.today.later}}</span></div><p class="sub">{{status.date}}（UTC+8） · 到期复现 {{status.due}} · 暂缓中 {{status.deferred}} · {{status.today.actions}} 次操作（含复现）</p><div class="row"><span>今日剩余建议 {{status.recommended.left}} 词</span><button type="button" :disabled="!status.recommended.left||batchBusy||initializingBreadth||initFailed||expansionActive||!!remaining.length||hasPending" @click="startBatch(true)">按今日预算组批（最多 100）</button></div><p class="sub">自动组批使用全个人词库，优先到期、排除今日已处理与冷却词条。</p></details><details v-show="!remaining.length" :open="!!readVocabularyBankSource(route.query.source,banks)||!!readFrequencyTarget(route.query,snapshots)||(!initializingBreadth&&(!strategy||!strategy.target||!!statusError))" class="breadth-manual"><summary>手动组批设置</summary><div class="row breadth-controls">
<label>每批 <select v-model.number="size" :disabled="batchBusy||initializingBreadth||!!remaining.length"><option v-for="n in [30,50,75,100]" :key="n" :value="n">{{n}} 词</option></select></label>
<label>推荐来源 <select v-model="snapshotId" :disabled="batchBusy||initializingBreadth||!!remaining.length"><option value="">个人词库 / 考试收录</option><option v-for="s in snapshots" :key="s.id" :value="s.id">{{s.unit==='lemma'?'OANC 书面词头':'OANC 口语词形'}} · {{s._count.entries}} · {{s.id.slice(-8)}}</option></select></label>
<label v-if="snapshotId">频率梯度 <select v-model.number="band" :disabled="batchBusy||initializingBreadth||!!remaining.length"><option v-for="n in bandsCount" :key="n" :value="n">{{(n-1)*1000+1}}–{{Math.min(n*1000,currentSnapshot?._count.entries||10000)}}</option></select></label>
<label v-if="snapshotId"><input type="checkbox" v-model="crossBand" :disabled="batchBusy||initializingBreadth||!!remaining.length"> 跨梯度补满批次</label><label v-else>范围 <select aria-label="范围" v-model="scope" :disabled="batchBusy||initializingBreadth||!!remaining.length"><option value="all">全部个人词汇</option><option value="exam:雅思">雅思</option><option value="exam:考研">考研</option><option v-for="bank in banks" :key="bank.id" :value="'bank:'+bank.id">{{examBankInfo(bank.name).label}}</option></select></label>
<button :disabled="initializingBreadth||initFailed||batchBusy||expansionActive||!!remaining.length||hasPending||(!snapshotId&&!ready.length)" @click="startBatch()">{{batchIds.length?'开始新批次':'开始学习'}}</button></div>
<p v-if="snapshotId" class="sub">按所选语料真实排名推荐具备释义的待学词。{{frequencyStats?'批次开始时的梯度 '+frequencyStats.bandTotal+' 词 · 待学 '+frequencyStats.pending+' · 可学 '+frequencyStats.ready+' · 暂缓中 '+frequencyStats.cooling+' · 到期 '+frequencyStats.due+' · 待补 '+frequencyStats.missingMeaning:'开始批次后读取统计。'}} 书面词头和口语词形分开计算。{{crossBand?' 从所选梯度向更低频梯度补足；每个梯度到期词优先。':''}}</p>
<p v-else class="sub">当前范围 {{candidates.length}} 个生词 · {{ready.length}} 个可学 · {{candidates.filter(w=>hasMeaning(w)&&priorityOf(w.id)===2).length}} 个暂缓中 · {{candidates.filter(w=>!hasMeaning(w)).length}} 个待补释义。按考研/雅思多源收录排序。</p>
</details><details v-show="!remaining.length" class="breadth-secondary-detail"><summary>学习规则</summary><p class="sub">连续浏览单词、释义和例句。确认能理解后保存为一星；暂缓保持原星级，并在 1、3、7 天后自动复现。</p></details><div class="row breadth-controls breadth-session-controls"><label>模式 <select v-model="mode" :disabled="batchBusy"><option value="continuous">连续卡片</option><option value="list">密集列表</option></select></label><label v-if="mode==='continuous'">释义 <select v-model="revealMode" :disabled="batchBusy"><option value="visible">直接浏览</option><option value="recall">先看词，再揭晓</option></select></label>
<button v-if="remaining.length" class="quiet" :disabled="batchBusy||hasPending" @click="discardBatch">结束本批</button></div><p v-if="batchError" class="notice error" role="alert">{{batchError}} <button v-if="initFailed" :disabled="initializingBreadth" class="quiet" @click="initializeBreadth">重新读取学习状态</button></p>
<div v-if="batchIds.length" class="breadth-progress"><progress :value="processed" :max="batchIds.length" aria-label="本批进度"></progress><span aria-live="polite">已处理 {{knownCount+laterCount}} / {{batchIds.length}} · 确认理解 {{knownCount}} · 暂缓 {{laterCount}}<template v-if="skipped.length"> · 状态变化跳过 {{skipped.length}}</template><template v-if="batchRange"> · 批次词频范围 {{batchRange}}</template></span></div>
<details v-if="mode==='continuous'&&remaining.length" class="breadth-secondary-detail"><summary>键盘快捷键</summary><p class="sub">焦点在速览区：1 确认理解 · 2 暂缓 · 3 揭晓释义 · 4 朗读。输入框和扩展资料内暂停快捷键。</p></details><div v-if="batchIds.length&&!remaining.length" class="breadth-finish"><strong>本批结束</strong><p>确认理解 {{knownCount}} · 暂缓 {{laterCount}}<template v-if="skipped.length"> · 跳过 {{skipped.length}}</template>。已确认的学习记录已保存。</p><BreadthNextStep :blocked="initializingBreadth||initFailed||batchBusy||expansionActive||hasPending" :status-error="!!statusError" :word-target="strategy?.target??null" :revision="status?.asOf??''" :minutes="strategyMinutes" :estimated-minutes="strategy?.estimatedMinutes??null" @words="startBatch(true,false,strategyMinutes)" @specialty="startNextSpecialty" @retry="refreshNextStep"/><button class="quiet" :disabled="initializingBreadth||initFailed||batchBusy||expansionActive||hasPending||(!snapshotId&&!ready.length)" @click="startBatch()">按当前筛选手动继续</button></div>
<p v-if="!batchIds.length&&(snapshotId?frequencyStats?.ready===0:!ready.length)" class="sub">当前范围暂无可学词。可切换频率梯度、补全释义或等待暂缓词到期。</p>
<article v-for="word in batchVisible" :key="word.id" class="breadth-word" :class="{'breadth-compact':mode==='list'}">
<div><strong class="breadth-text">{{word.text}}</strong> <span class="sub">{{word.phonetic}}</span> <button v-if="audioSupported" type="button" class="quiet word-audio-button" @click="speakWord(word.text)" :aria-label="'朗读 '+word.text">{{playing&&spokenText===word.text?'停止':'朗读'}}</button><VocabularyTags :tags="tagIndex.get(word.id)"/><template v-if="meaningVisible(word.id)"><p><b>{{word.part||'词性待补充'}}</b> {{word.meaning}}</p><p v-if="word.example" class="sub">{{word.example}}</p></template><button v-else type="button" class="quiet" @click="revealWord(word.id)">揭晓释义 · 3</button><p v-if="priorityOf(word.id)===0" class="sub">到期复现</p><p v-if="rankMap[word.id]" class="sub">词频排名 #{{rankMap[word.id].rank}} · 每百万词 {{rankMap[word.id].perMillion.toFixed(2)}}</p>
<div v-if="meaningVisible(word.id)" class="breadth-details" data-breadth-detail><button type="button" class="quiet" :aria-expanded="!!expanded[word.id]" @click="toggleDetails(word.id)">{{expanded[word.id]?'收起词典与搭配':'查看词典与搭配'}}</button><div v-if="expanded[word.id]"><DictionaryReference :key="'dictionary:'+word.id" :word-id="word.id"/><CorpusCollocationReference :key="'corpus:'+word.id" :word-id="word.id" :word-text="word.text"/></div></div></div>
<div class="row"><template v-if="pendingRequests[word.id]"><button :disabled="batchBusy" @click="assess(word,pendingRequests[word.id].action==='known')">重试{{pendingRequests[word.id].action==='known'?'确认理解':'暂缓'}}</button><button class="quiet" :disabled="batchBusy" @click="abandonPending(word)">跳过未确认提交</button></template><template v-else><button class="quiet" :disabled="batchBusy" @click="assess(word,false)">暂缓</button><button :disabled="batchBusy||!meaningVisible(word.id)" @click="assess(word,true)">确认理解 · 1 星</button></template></div></article>
<p v-if="audioError" class="notice error" role="alert">{{audioError}}</p>
</section><section class="breadth-auxiliary" aria-label="词汇积累辅助工作区"><div class="breadth-aux-switch" role="group" aria-label="辅助视图"><button v-for="item in ([{id:'plan',label:'学习计划'},{id:'pool',label:'高价值词池'},{id:'specialty',label:'专项积累'},{id:'maintenance',label:'资料维护'}] as const)" :key="item.id" type="button" :aria-pressed="effectiveAuxView===item.id" :disabled="!!lockedAuxView&&lockedAuxView!==item.id" @click="auxView=item.id">{{item.label}}</button></div><div v-show="effectiveAuxView==='plan'"><BreadthSchedule :reinforcement-entry="route.hash==='#breadth-reinforcement'&&effectiveAuxView==='plan'" :revision="status?.asOf??''" :blocked="batchBusy||initializingBreadth||initFailed||expansionActive||!!remaining.length||hasPending" @word="startBatch(true,true)" @specialty="startNextSpecialty"/></div><div v-show="effectiveAuxView==='pool'"><BreadthPool :reading-entry="route.query.pool==='reading'" :blocked="batchBusy||initializingBreadth||initFailed||expansionActive||!!remaining.length||hasPending" :revision="status?.asOf??''" @start="scope=>startBatch(true,true,undefined,scope)"/></div><div v-show="effectiveAuxView==='maintenance'"><BreadthFill ref="fillRef" @refresh="refresh().then(()=>{void loadStatus();emit('refresh')}).catch(e=>error=String(e))"/></div><div v-show="effectiveAuxView==='specialty'"><BreadthExpansion id="breadth-specialty" ref="expansionRef" :blocked="batchBusy||initializingBreadth||!!remaining.length" :snapshots="snapshots" @refresh="refresh().then(()=>{void loadStatus();emit('refresh')}).catch(e=>error=String(e))"/></div><div v-show="effectiveAuxView==='maintenance'"><BreadthGaps ref="gapsRef" :snapshots="snapshots" @refresh="refresh().then(()=>{void loadStatus();emit('refresh')}).catch(e=>error=String(e))"/></div></section></template>
<template v-else>
  <section class="vocabulary-mastery" aria-label="词汇掌握程度">
    <button v-for="item in masteryFilters" :key="item.value" type="button" :disabled="busy" :class="{'selected':filter===item.value}" :aria-pressed="filter===item.value" @click="filter=item.value">
      <span class="mastery-filter-label">{{item.label}} <span v-if="item.stars" class="mastery-filter-stars" aria-hidden="true">{{item.stars}}</span></span>
      <strong v-if="!wordsLoading&&!error&&(masteryCounts[item.value]>0||item.value==='all')">{{masteryCounts[item.value].toLocaleString()}}</strong><span v-else-if="wordsLoading||error" class="sub">—</span>
    </button>
  </section>
  <section class="panel vocabulary-tools" aria-label="词汇筛选">
    <div class="vocabulary-search-row">
      <input ref="focusSearchInput" v-model="query" type="search" aria-label="搜索词汇"  :placeholder="reportSearch?'搜索单词、释义':'搜索单词、释义、词性、音标…'" :disabled="busy">
      <select v-model="tagFilter" aria-label="筛选词库来源" :disabled="busy"><option value="all">全部来源</option><option value="exam:雅思">雅思</option><option value="exam:考研">考研</option><option value="exam:both">雅思 + 考研</option><option v-for="bank in banks" :key="bank.id" :value="'bank:'+bank.id">{{examBankInfo(bank.name).label}}</option></select>
      <button type="button" class="quiet filter-toggle" :aria-expanded="moreFilters" @click="moreFilters=!moreFilters">筛选与显示<span v-if="extraFilterLabels.length">（{{extraFilterLabels.length}}）</span> {{moreFilters?'⌃':'⌄'}}</button>
      <button v-if="hasFilters" type="button" class="quiet" :disabled="busy" @click="resetFilters">重置筛选</button>
    </div>
    <div class="vocabulary-tools-footer">
      <div v-show="moreFilters" class="vocabulary-options"><label>释义 <select v-model="readiness" aria-label="筛选释义状态" :disabled="busy"><option value="all">全部释义状态</option><option value="ready">已有释义</option><option value="missing">待补释义</option></select></label><label>词性 <select v-model="posFilter" aria-label="词性分类" :disabled="busy"><option value="all">全部词性</option><option v-for="facet in posFacets" :key="facet.id" :value="facet.id">{{facet.label}}</option></select></label><label>资料 <select v-model="qualityFilter" aria-label="筛选资料完整度" :disabled="busy"><option v-for="(label,key) in qualityLabels" :key="key" :value="key">{{label}}</option></select></label><label>原始词性 <input v-model="rawPartFilter" maxlength="100" :disabled="busy"></label><label><input v-model="missingPart" type="checkbox" :disabled="busy">仅缺失词性</label><label>排序 <select :value="priority?'core':alphabetic?'az':'original'" :disabled="busy" aria-label="词汇排序" @change="priority=($event.target as HTMLSelectElement).value==='core';alphabetic=($event.target as HTMLSelectElement).value==='az'"><option value="core">多源核心优先</option><option value="az">字母 A–Z</option><option value="original">原始顺序</option></select></label><label v-if="audioSupported">朗读 <select v-model="locale" :disabled="playing" aria-label="单词朗读口音"><option value="en-US">美式</option><option value="en-GB">英式</option></select></label><label><input v-model="showListPhonetic" type="checkbox">列表音标</label><label><input v-model="showListSources" type="checkbox">列表来源</label></div>
      <p v-if="!moreFilters&&extraFilterLabels.length" class="sub active-extra-filters">当前筛选：{{extraFilterLabels.join(' · ')}}</p>
      <KnownWordImport @imported="refresh().then(()=>emit('refresh')).catch(e=>error=String(e))"/>
    </div>
    <p v-if="audioError" class="notice error" role="alert">{{audioError}}</p>
    <p v-if="audioSupported&&moreFilters" class="sub audio-voice">{{voiceLabel}} · 合成语音</p>
  </section>
  <p v-if="error" class="notice error" role="alert">{{error}} <button type="button" class="quiet" :disabled="wordsLoading||busy" @click="loadWords">重新读取</button></p>
  <Teleport to="body"><section v-if="editing||adding" ref="editorPanel" class="vocabulary-editor vocabulary-drawer" role="dialog" aria-labelledby="vocabulary-editor-title" @keydown.esc.stop="closeEditor">
    <header class="vocabulary-drawer-header"><h2 id="vocabulary-editor-title">{{editing?'编辑 '+editing.text:'添加词汇'}}</h2><button type="button" class="quiet" :disabled="busy" @click="closeEditor">关闭</button></header>
    <div v-if="editing" class="editor-view-switch" role="group" aria-label="编辑分类"><button v-for="view in editorViews" :key="view.id" type="button" :aria-pressed="editorView===view.id" :disabled="busy" @click="switchEditorView(view.id)">{{view.label}}</button></div>
    <div class="vocabulary-editor-body">
    <p v-if="error" class="notice error" role="alert">{{error}}</p>
    <form v-show="adding||editorView==='basic'" @submit.prevent="save">
      <div class="vocabulary-editor-grid"><label>单词或短语 <input v-model="(editing||form).text" maxlength="200" required :disabled="busy" :readonly="editingBanks.some(snapshotBank)"></label><label>释义 <input v-model="(editing||form).meaning" maxlength="2000" :disabled="busy"></label><label>词性 <input v-model="(editing||form).part" maxlength="100" placeholder="n.、v. 等" :disabled="busy"></label><label>音标 <input v-model="(editing||form).phonetic" maxlength="200" :disabled="busy"></label></div>
      <PronunciationReference v-if="editing" :key="editing.id+'-pronunciation'" :word-id="editing.id" :word-text="editing.text" :current-value="editing.phonetic" @fill="value=>{if(editing)editing.phonetic=value}"/><label>例句 <textarea v-model="(editing||form).example" maxlength="4000" rows="3" :disabled="busy"></textarea></label><label v-if="adding">加入词库 <select v-model="addBankId" :disabled="busy"><option value="">个人词汇（暂不加入词库）</option><option v-for="bank in customBanks" :key="bank.id" :value="bank.id">{{examBankInfo(bank.name).label}}</option></select></label>
      <div class="row"><button :disabled="busy">{{busy?'保存中…':'保存'}}</button><button type="button" class="quiet" :disabled="busy" @click="closeEditor">取消</button></div>
    </form>
    <template v-if="editing&&editing.id">
      <div v-show="editorView==='senses'"><WordSensesPanel ref="sensesPanel" :key="editing.id+'-senses'" :word-id="editing.id" :word-text="editing.text"/></div>
      <section v-show="editorView==='banks'" class="panel"><h3>词库关联</h3><p v-if="!editingBanks.length" class="sub">尚未加入词库</p>
        <div v-for="bank in editingBanks" :key="bank.id" class="row"><span>{{examBankInfo(bank.name).label}}</span><button v-if="!snapshotBank(bank)" type="button" class="quiet" :disabled="busy" @click="removeMembership(bank,editing)">移出</button><span v-else class="sub">来源快照</span></div>
        <div class="row"><select v-model="memberBankId" aria-label="选择自定义词库" :disabled="busy"><option value="">选择自定义词库</option><option v-for="bank in customBanks.filter(b=>!editingBanks.some(e=>e.id===b.id))" :key="bank.id" :value="bank.id">{{examBankInfo(bank.name).label}}</option></select><button type="button" :disabled="busy||!memberBankId" @click="addMembership">加入词库</button></div>
        <button v-if="!editingBanks.length&&editing.mastery==='NEW'" type="button" class="quiet" :disabled="busy" @click="deletePersonalWord(editing)">删除个人词条</button>
      </section>
      <div v-show="editorView==='context'"><WordFamilyPanel ref="familyPanel" :key="editing.id+'-family'" :word="editing.text" @saved="familySaved"/><MediaCaptureHistory :key="editing.id" :word-id="editing.id"/></div>
    </template>
    </div>
  </section></Teleport>
  <div ref="detailLayout" class="vocabulary-detail-layout" :class="{'with-inspector':wideDetail&&!!detailWord&&!wordsLoading}">
  <section class="panel vocabulary-list" :aria-busy="wordsLoading" aria-label="词汇列表">
    <div class="vocabulary-list-heading"><div><h2>词汇列表 <span v-if="!wordsLoading" class="sub">{{visible.length.toLocaleString()}} 词</span></h2><p v-if="!wordsLoading" class="sub">筛选范围 {{matching.length}} · 已有释义 {{readyCount}} · 待补释义 {{matching.length-readyCount}}</p></div><div class="row list-view-actions"><label>每页 <select v-model.number="pageSize" aria-label="每页词汇数量" :disabled="busy"><option :value="25">25</option><option :value="50">50</option><option :value="100">100</option></select></label><button ref="focusStartButton" type="button" :disabled="busy||wordsLoading||!paged.length||!!editing||adding" @click="startFocus">专注浏览本页 →</button></div></div>
    <p v-if="bulkNotice" class="notice" role="status">{{bulkNotice}}</p>
    <LoadingSkeleton v-if="wordsLoading&&!words.length" layout="list" :rows="6" label="正在读取个人词汇"/><LoadingSkeleton v-else-if="wordsLoading" layout="lines" :rows="1" label="正在刷新个人词汇"/>
    <template v-else-if="!visible.length"><p class="empty">{{error?'词汇暂时不可用':hasFilters?'没有匹配的词汇':'词汇库暂无词汇'}}</p><div class="vocabulary-empty-actions"><button v-if="hasFilters" class="quiet" @click="resetFilters">清除筛选</button><button v-else-if="!error" @click="openEditor()">添加词汇</button></div></template>
    <template v-else>
      <div class="vocabulary-batch-bar">
        <label><input type="checkbox" :checked="allSelected" :indeterminate="selectedWords.length>0&&!allSelected" :disabled="busy||!selectable.length" @change="togglePageSelection"> 本页生词 {{selectable.length}}<template v-if="selectedWords.length"> · 已选 {{selectedWords.length}}</template></label>
        <button v-if="selectedWords.length" type="button" class="quiet" :disabled="busy" @click="bulkRecognize">{{busy?'处理中…':'标记所选为认识（1 星）'}}</button>
      </div>
      <div class="vocabulary-list-columns" aria-hidden="true"><span></span><span>{{showListSources?'词汇 / 来源':'词汇'}}</span><span>词性与释义</span><span>掌握度</span><span>操作</span></div>
      <article v-for="word in paged" :key="word.id" class="vocabulary-word" :class="{'editing-word':editing?.id===word.id,'selected-word':detailId===word.id}">
        <div class="vocabulary-check"><input type="checkbox" :checked="selection.includes(word.id)" :disabled="busy||word.mastery!=='NEW'" :aria-label="'选择生词 '+word.text" @change="toggleSelection(word.id,($event.target as HTMLInputElement).checked)"></div>
        <div class="vocabulary-word-main"><div class="vocabulary-word-title"><button type="button" class="word-detail-toggle" :id="'word-detail-button-'+word.id" :aria-controls="detailId===word.id?'word-inspector-'+word.id:undefined" :aria-expanded="detailId===word.id" :aria-label="'查看 '+word.text+' 详情'" @click="toggleWordDetail(word.id)">{{word.text}} <span aria-hidden="true">{{detailId===word.id?'⌃':'⌄'}}</span></button><button v-if="audioSupported" type="button" class="quiet word-audio-button" :aria-label="(playing&&spokenText===word.text?'停止朗读 ':'朗读 ')+word.text" @click="speakWord(word.text)">{{playing&&spokenText===word.text?'停止':'朗读'}}</button></div><span v-if="showListPhonetic&&word.phonetic" class="sub">{{word.phonetic}}</span><div v-if="showListSources" class="compact-tags"><VocabularyTags :tags="compactTags(word.id)"/><span v-if="(tagIndex.get(word.id)?.length??0)>3" class="sub">+{{(tagIndex.get(word.id)?.length??0)-3}} 来源</span></div></div>
        <div class="vocabulary-meaning"><span v-if="word.part" class="sub vocabulary-part">{{word.part}}</span><span>{{word.meaning||'待补释义'}}</span></div>
        <div class="vocabulary-rating"><MasteryRating :word="word.text" :model-value="word.mastery" :disabled="busy" @update:model-value="change(word,$event)"/></div>
        <div class="vocabulary-row-actions"><button type="button" class="quiet" :disabled="busy" @click="openEditor(word)">编辑</button><button type="button" class="quiet" :disabled="!hasMeaning(word)||busy" :title="hasMeaning(word)?'':'先补充释义再复习'" @click="emit('review',word.id)">复习</button></div>
        <Teleport v-if="detailHost&&detailId===word.id" :to="detailHost" :disabled="!wideDetail">
        <div :id="'word-inspector-'+word.id" class="vocabulary-inline-detail" role="region" :aria-label="word.text+' 详情'">
          <header class="inspector-heading"><h3 :id="'word-inspector-heading-'+word.id" tabindex="-1" lang="en">{{word.text}}</h3><button type="button" class="quiet" @click="closeWordDetail">关闭详情</button></header>
          <div><h3>个人词条</h3><p class="sub">{{word.part||'词性待补'}} · {{word.phonetic||'音标待补'}}</p><p>{{word.meaning||'释义待补'}}</p><p v-if="word.example" class="word-example">{{word.example}}</p><p v-else class="sub">尚未添加个人例句</p><VocabularyTags :tags="tagIndex.get(word.id)"/></div>
          <div><h3>扩展资料</h3><DictionaryReference :key="'inline-dictionary:'+word.id" :word-id="word.id"/><CorpusCollocationReference :key="'inline-corpus:'+word.id" :word-id="word.id" :word-text="word.text"/></div>
          <div class="inline-graph"><WordLearningProfile :key="word.id" :word-id="word.id" :revision="graphRevision" :disabled="busy" @edit="openEditor(word)"/></div>
          <div class="inline-graph"><WordGraphExplorer :key="word.id" :word="word.text" :disabled="busy" :revision="graphRevision"/></div>
        </div>
        </Teleport>
      </article>
      <footer class="vocabulary-pagination"><span>显示 {{pageStart}}–{{pageEnd}} / {{visible.length}} 词</span><div class="row"><button class="quiet" :disabled="busy||page===1" @click="page--">上一页</button><label class="page-jump">第 <input type="number" min="1" :max="pageCount" :value="page" :disabled="busy" aria-label="跳转页码" @change="jumpPage"> / {{pageCount}} 页</label><button class="quiet" :disabled="busy||page===pageCount" @click="page++">下一页</button></div></footer>
    </template>
  </section>
  <aside v-show="wideDetail&&!!detailWord&&!wordsLoading" class="vocabulary-inspector" aria-label="词汇详情工作区"><div ref="detailHost"></div></aside>
  </div>
</template></main></template>
<style scoped>.strategy-card{scroll-margin:16px;display:grid;gap:10px;border:1px solid #dfe4ef;border-radius:10px;padding:12px;background:#f8f9fd}.strategy-heading{display:flex;justify-content:space-between;gap:8px;align-items:center;flex-wrap:wrap}.strategy-heading h3,.strategy-card p{margin:0}.strategy-heading label{display:flex;align-items:center;gap:6px;margin:0}.strategy-stats{display:grid;grid-template-columns:repeat(4,minmax(0,1fr));gap:8px}.strategy-stats>div{display:grid;gap:5px;padding:9px;border:1px solid #e3e7ee;border-radius:8px;background:white;min-width:0;overflow-wrap:anywhere}.strategy-stats span{font-size:12px;color:#59677a}.strategy-stats strong{font-size:18px;color:#27344a}.strategy-card>.row{flex-wrap:wrap;gap:8px}@media(max-width:640px){.strategy-stats{grid-template-columns:repeat(2,minmax(0,1fr))}}.inline-graph{grid-column:1/-1;min-width:0}.breadth-panel:focus-visible{outline:2px solid #5268d8;outline-offset:3px}.breadth-compact.breadth-word{padding:8px 0;gap:8px}.breadth-compact .breadth-text{font-size:1rem}.breadth-compact p{margin:4px 0}.breadth-details{margin-top:6px}.breadth-details>button{font-size:.8rem;padding:4px 8px}.breadth-finish{display:grid;gap:6px;justify-items:start;padding:12px 0}.breadth-finish p{margin:0}.breadth-panel{display:grid;gap:14px}.breadth-controls{flex-wrap:wrap;align-items:center}.breadth-progress{display:grid;gap:6px}.breadth-progress progress{width:100%;accent-color:#5268d8}.breadth-word{display:flex;align-items:center;justify-content:space-between;gap:14px;flex-wrap:wrap;border-top:1px solid #e5e8ef;padding:14px 0}.breadth-word>div:first-child{flex:1;min-width:200px}.breadth-text{font-size:1.35rem}.words-page{align-self:flex-start}.word-audio-settings{flex-wrap:wrap}.word-audio-settings label{display:flex!important;align-items:center;gap:8px}.word-audio-button{padding:3px 8px;font-size:.8rem;vertical-align:middle}.search{margin:20px 0;flex-wrap:wrap}.search .priority-toggle{display:flex;align-items:center;gap:6px;margin:0;font-size:13px}.search .priority-toggle input{width:auto;margin:0}.word-main{flex:1}.words-page label{display:block;margin:12px 0}.words-page label input{display:block;width:100%;margin-top:5px}
.vocabulary-workspace{container-type:inline-size;min-width:0}.vocabulary-header-actions a{text-decoration:none;white-space:nowrap}.vocabulary-mastery{display:grid;grid-template-columns:repeat(5,minmax(0,1fr));gap:8px;margin-bottom:12px}.vocabulary-mastery button{display:grid;gap:6px;text-align:left;background:white;color:#27344a;border:1px solid #e3e7ee;padding:12px 14px;min-width:0;border-radius:10px}.vocabulary-mastery button.selected{border-color:#788ae0;background:#edf0ff;color:#344dbb}.mastery-filter-label{font-size:12px;display:flex;flex-wrap:wrap;gap:4px;align-items:center}.mastery-filter-stars{color:#a86c16;white-space:nowrap;letter-spacing:1px}.vocabulary-mastery strong{font-size:21px;font-variant-numeric:tabular-nums}.vocabulary-tools{padding:14px;margin-bottom:12px}.vocabulary-search-row{display:grid;grid-template-columns:minmax(150px,1fr) minmax(120px,auto) minmax(120px,auto) auto;gap:8px;align-items:center}.vocabulary-tools-footer{display:flex;gap:8px;align-items:center;justify-content:space-between;flex-wrap:wrap}.vocabulary-options{display:flex;gap:12px;align-items:center;flex-wrap:wrap}.vocabulary-options label,.vocabulary-list-heading label{display:flex;align-items:center;gap:6px;font-size:12px;margin:0}.vocabulary-options label input{display:inline-block;width:auto;margin:0}.vocabulary-options select,.vocabulary-list-heading select{padding:5px 8px}.vocabulary-tools-footer :deep(.known-import){padding:8px 0;max-width:100%}.vocabulary-tools-footer :deep(.known-import:has([aria-expanded="true"])){flex-basis:100%}.audio-voice{font-size:12px}.vocabulary-editor{scroll-margin:12px}.vocabulary-drawer{position:fixed;inset:0 0 0 auto;width:min(620px,100%);height:100dvh;box-sizing:border-box;z-index:100;background:#fff;border-left:1px solid #e3e7ee;box-shadow:-12px 0 36px #27344a20;display:flex;flex-direction:column;min-width:0}.vocabulary-drawer-header{display:flex;align-items:center;justify-content:space-between;gap:12px;margin:0;padding:18px 20px;border-bottom:1px solid #e3e7ee}.vocabulary-drawer-header h2{font-size:19px;margin:0;overflow-wrap:anywhere}.editor-view-switch{display:flex;gap:4px;padding:8px 16px;border-bottom:1px solid #e3e7ee;overflow:auto;flex-shrink:0}.editor-view-switch button{flex:1;white-space:nowrap;background:transparent;color:#59677a;border-radius:6px;font-size:13px;padding:9px 8px}.editor-view-switch button[aria-pressed="true"]{color:#344dbb;background:#edf0ff}.vocabulary-editor-body{overflow:auto;flex:1;min-height:0;min-width:0;padding:20px;overscroll-behavior:contain}.vocabulary-editor-body label{display:block;margin:10px 0}.vocabulary-editor-body label input:not([type=checkbox]):not([type=radio]),.vocabulary-editor-body label textarea{display:block;width:100%;box-sizing:border-box;margin-top:5px}.vocabulary-drawer .panel{box-shadow:none}.vocabulary-drawer button:focus-visible{outline:2px solid #5268d8;outline-offset:2px}@media(max-width:620px){.vocabulary-drawer{border:0}.vocabulary-drawer-header{padding:14px 16px}.vocabulary-editor-body{padding:14px}.editor-view-switch{padding:6px 10px}.editor-view-switch button{padding:9px 5px;font-size:12px}.vocabulary-drawer .vocabulary-editor-grid{grid-template-columns:1fr}}.vocabulary-editor-grid{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:0 14px}.vocabulary-editor label{font-size:13px}.vocabulary-editor textarea{margin-top:5px}.vocabulary-list{padding:0 16px;overflow:hidden}.vocabulary-list-heading{display:flex;align-items:center;justify-content:space-between;gap:8px;padding:14px 0}.vocabulary-list-heading h2 .sub{font-weight:400;margin-left:6px}.vocabulary-list-columns,.vocabulary-word{display:grid;grid-template-columns:minmax(140px,1.1fr) minmax(150px,1.5fr) 92px 112px;gap:12px;align-items:center}.vocabulary-list-columns{background:#f5f6f9;color:#59677a;padding:8px 6px;font-size:12px;font-weight:600;border-radius:6px}.vocabulary-word{padding:10px 6px;border-bottom:1px solid #edf0f3;min-width:0}.vocabulary-word.editing-word{background:#f4f5ff}.vocabulary-word-main,.vocabulary-meaning{min-width:0;overflow-wrap:anywhere}.vocabulary-word-title{display:flex;gap:5px;align-items:center;flex-wrap:wrap}.vocabulary-word-title strong{font-size:15px}.vocabulary-word-main .sub{font-size:12px}.vocabulary-meaning{display:grid;gap:2px;font-size:13px;line-height:1.5}.vocabulary-part{margin:0}.vocabulary-row-actions{display:flex;gap:4px;justify-content:flex-end}.vocabulary-row-actions button{padding:6px 8px;font-size:12px;white-space:nowrap}.vocabulary-pagination{display:flex;gap:10px;align-items:center;justify-content:space-between;padding:12px 0;flex-wrap:wrap}.vocabulary-pagination button{padding:6px 10px}.vocabulary-empty-actions{display:flex;justify-content:center;padding-bottom:20px}@container(max-width:740px){.vocabulary-mastery{grid-template-columns:repeat(3,minmax(0,1fr))}.vocabulary-search-row{grid-template-columns:minmax(0,1fr) minmax(0,1fr)}.vocabulary-search-row input{grid-column:1/-1}.vocabulary-list-columns{display:none}.vocabulary-word{grid-template-columns:minmax(0,1fr) minmax(0,1fr);gap:8px 12px}.vocabulary-row-actions{justify-content:flex-end}.vocabulary-rating{grid-row:2;grid-column:1}.vocabulary-row-actions{grid-row:2;grid-column:2}}@container(max-width:420px){.vocabulary-mastery{grid-template-columns:repeat(2,minmax(0,1fr))}.vocabulary-editor-grid{grid-template-columns:1fr}.vocabulary-list{padding:0 10px}.vocabulary-word{grid-template-columns:minmax(0,1fr) auto}.vocabulary-meaning{grid-column:1/-1;grid-row:2}.vocabulary-rating{grid-column:1;grid-row:3}.vocabulary-row-actions{grid-column:2;grid-row:3}.vocabulary-list-heading{flex-wrap:wrap}.vocabulary-search-row{grid-template-columns:1fr}.vocabulary-search-row input{grid-column:auto}}

.vocabulary-batch-bar{display:flex;align-items:center;justify-content:space-between;gap:10px;flex-wrap:wrap;padding:6px 0 12px}.vocabulary-batch-bar label{display:flex;align-items:center;gap:7px;margin:0;font-size:12px;color:#59677a}.vocabulary-batch-bar label input{display:inline-block;width:auto;margin:0;accent-color:#5268d8}.vocabulary-batch-bar button{padding:6px 9px;font-size:12px}.vocabulary-word,.vocabulary-list-columns{grid-template-columns:20px minmax(120px,1.1fr) minmax(140px,1.5fr) 92px 112px;gap:10px}.vocabulary-check input{width:16px;height:16px;accent-color:#5268d8;margin:0;cursor:pointer}.word-detail-toggle{background:transparent;color:#27344a;padding:3px 0;text-align:left;font-size:15px;overflow-wrap:anywhere;min-width:0;max-width:100%}.word-detail-toggle:hover,.word-detail-toggle[aria-expanded="true"]{color:#344dbb}.word-detail-toggle span{font-size:12px;color:#59677a}.compact-tags{display:flex;flex-wrap:wrap;align-items:center;gap:4px}.vocabulary-inline-detail{grid-column:1/-1;display:grid;grid-template-columns:minmax(0,1fr) minmax(0,1fr);gap:14px;background:#f7f8fb;border:1px solid #e3e7ee;border-radius:9px;padding:14px;overflow-wrap:anywhere}.vocabulary-inline-detail h3{font-size:14px;margin:0 0 8px}.vocabulary-inline-detail p{margin:6px 0}.word-example{font-size:14px;line-height:1.6;white-space:pre-wrap}.page-jump{display:flex!important;gap:5px;align-items:center;margin:0!important;font-size:12px}.page-jump input{width:64px!important;min-width:0!important;margin:0!important;padding:5px 6px!important}
@container(max-width:740px){.vocabulary-word{grid-template-columns:20px minmax(0,1fr) minmax(0,1fr)}.vocabulary-check{grid-column:1;grid-row:1}.vocabulary-word-main{grid-column:2;grid-row:1}.vocabulary-meaning{grid-column:3;grid-row:1}.vocabulary-rating{grid-column:2;grid-row:2}.vocabulary-row-actions{grid-column:3;grid-row:2}.vocabulary-inline-detail{grid-row:3;grid-template-columns:1fr}}
@container(max-width:420px){.vocabulary-word{grid-template-columns:20px minmax(0,1fr) auto}.vocabulary-word-main{grid-column:2/-1}.vocabulary-meaning{grid-column:2/-1;grid-row:2}.vocabulary-rating{grid-column:2;grid-row:3}.vocabulary-row-actions{grid-column:3;grid-row:3}.vocabulary-inline-detail{grid-row:4}.vocabulary-batch-bar{align-items:flex-start;flex-direction:column}}

.list-view-actions{justify-content:flex-end;gap:8px}.list-view-actions>button{padding:7px 10px;font-size:13px;white-space:nowrap}.vocabulary-focus{display:grid;gap:16px;max-width:900px;margin:0 auto;padding:22px;outline:none}.vocabulary-focus:focus-visible{outline:2px solid #8593ef;outline-offset:3px}.focus-top,.focus-progress,.focus-preferences{display:flex;align-items:center;justify-content:space-between;gap:10px;flex-wrap:wrap}.focus-top h2{font-size:20px}.focus-progress progress{flex:1;min-width:120px;height:8px;accent-color:#5268d8}.focus-preferences label{display:flex!important;align-items:center;gap:7px;margin:0;font-size:13px}.focus-preferences input{width:auto!important;display:inline-block!important;margin:0!important;accent-color:#5268d8}.focus-card{background:#f7f8fc;border:1px solid #e3e7ee;padding:clamp(16px,4cqw,34px);border-radius:12px;min-width:0;overflow-wrap:anywhere}.focus-word-meta{display:flex;gap:12px;flex-wrap:wrap;font-size:13px;color:#59677a}.focus-card h3{font-size:clamp(28px,5cqw,48px);line-height:1.15;letter-spacing:-.025em;margin:9px 0 12px}.focus-audio{padding:6px 10px;font-size:13px}.focus-answer{margin-top:16px;padding-top:16px;border-top:1px solid #e3e7ee}.focus-meaning{font-size:19px;line-height:1.6;margin:4px 0 12px;white-space:pre-wrap}.focus-example{font-size:16px;line-height:1.7;margin:10px 0 14px;white-space:pre-wrap}.focus-answer details{margin-top:16px;font-size:13px}.focus-answer summary{cursor:pointer;color:#344dbb;font-weight:600}.focus-controls{display:flex;gap:8px;justify-content:space-between;flex-wrap:wrap}.focus-controls button{min-height:44px}.focus-controls button:last-child{margin-left:auto}.focus-hint{margin:0}.focus-completion{text-align:center;padding:24px 10px}.focus-completion h3{font-size:22px}.focus-completion button{margin:5px}
@container(max-width:480px){.vocabulary-focus{padding:14px;gap:12px}.focus-controls button{flex:1;font-size:13px;padding:9px}.focus-controls button:last-child{flex-basis:100%;margin:0}.focus-progress{align-items:flex-start;flex-direction:column}.focus-progress progress{width:100%}.list-view-actions{justify-content:flex-start}}
/* Compact vocabulary toolbar; keep data and detail actions intact. */
.vocabulary-mastery{display:flex;flex-wrap:wrap;gap:3px;background:#edf0f5;border:1px solid #e3e7ee;border-radius:9px;padding:3px;margin-bottom:10px}.vocabulary-mastery button{flex:1 1 auto;display:flex;align-items:center;justify-content:center;gap:7px;border:1px solid transparent;background:transparent;padding:8px 10px;border-radius:6px;white-space:nowrap}.vocabulary-mastery button.selected{border-color:transparent;background:white;color:#344dbb;box-shadow:0 1px 3px #27344a18}.vocabulary-mastery strong{font-size:13px}.vocabulary-mastery button:focus-visible,.filter-toggle:focus-visible{outline:2px solid #344dbb;outline-offset:1px}.vocabulary-tools{padding:10px 12px}.vocabulary-search-row{grid-template-columns:minmax(130px,1fr) minmax(100px,auto) auto auto;gap:6px}.vocabulary-tools-footer{gap:4px}.vocabulary-options{flex-basis:100%;padding-top:6px}.active-extra-filters{margin:4px 0;font-size:12px}.vocabulary-tools-footer :deep(.known-import){padding:4px 0}.vocabulary-list-heading{padding:10px 0}.vocabulary-batch-bar{min-height:30px;padding:4px 0 8px}.vocabulary-word{padding:8px 6px}.vocabulary-row-actions button{padding:5px 7px}.filter-toggle{white-space:nowrap;font-size:12px}.vocabulary-search-row select{min-width:0;max-width:100%}@container(max-width:740px){.vocabulary-search-row{grid-template-columns:minmax(0,1fr) auto}.vocabulary-search-row input{grid-column:1/-1}}@container(max-width:420px){.vocabulary-mastery button{flex:1 1 auto;padding:7px 6px}.vocabulary-search-row{grid-template-columns:minmax(0,1fr) auto}.vocabulary-search-row input{grid-column:1/-1}.vocabulary-options{gap:6px}.vocabulary-batch-bar{min-height:0}}
.vocabulary-detail-layout{min-width:0;display:grid;grid-template-columns:minmax(0,1fr);gap:12px;align-items:start}.vocabulary-detail-layout.with-inspector{grid-template-columns:minmax(0,1fr) minmax(320px,.48fr)}.vocabulary-detail-layout>.vocabulary-list{min-width:0;container-type:inline-size}.vocabulary-inspector{min-width:0;position:sticky;top:12px;max-height:calc(100vh - 24px);overflow:auto;overscroll-behavior:contain}.vocabulary-inspector .vocabulary-inline-detail{grid-template-columns:minmax(0,1fr);background:white;padding:14px}.vocabulary-inline-detail .inspector-heading{grid-column:1/-1;display:flex;align-items:center;justify-content:space-between;gap:8px;flex-wrap:wrap;border-bottom:1px solid #e3e7ee;padding-bottom:8px}.inspector-heading h3{margin:0;font-size:18px;overflow-wrap:anywhere}.inspector-heading button{font-size:12px;padding:5px 8px}.vocabulary-word.selected-word{background:#edf0ff}.word-detail-toggle:focus-visible,.inspector-heading button:focus-visible{outline:2px solid #344dbb;outline-offset:2px}
.breadth-daily-summary{display:flex;align-items:center;gap:12px 20px;flex-wrap:wrap;padding:0 0 12px;border-bottom:1px solid #e3e7ee;font-size:14px;color:#59677a}.breadth-daily-summary strong{color:#27344a}.breadth-daily-summary b{font-variant-numeric:tabular-nums;color:#27344a}.breadth-secondary-detail{border:1px solid #e3e7ee;border-radius:8px;padding:9px 12px;font-size:13px;min-width:0}.breadth-secondary-detail summary{cursor:pointer;color:#59677a;font-weight:550}.breadth-secondary-detail[open] summary{margin-bottom:10px}.breadth-secondary-detail p{margin:8px 0;line-height:1.5}.breadth-secondary-detail .row{flex-wrap:wrap;gap:8px}.breadth-secondary-detail summary:focus-visible{outline:2px solid #344dbb;outline-offset:2px}.strategy-card .breadth-secondary-detail{border:0;border-top:1px solid #e3e7ee;border-radius:0;padding:8px 0 0}.breadth-manual{border:1px solid #e3e7ee;border-radius:8px;padding:10px 12px;min-width:0}.breadth-manual>summary{cursor:pointer;font-size:13px;font-weight:600;color:#344dbb}.breadth-manual[open]>summary{margin-bottom:6px}.breadth-manual .breadth-controls,.breadth-session-controls{gap:8px}.breadth-session-controls label,.breadth-manual label{margin:3px 0}.breadth-session-controls{border-bottom:1px solid #e3e7ee;padding-bottom:8px}.breadth-manual>summary:focus-visible{outline:2px solid #344dbb;outline-offset:2px}
.breadth-auxiliary{display:grid;gap:10px;min-width:0}.breadth-aux-switch{display:flex;flex-wrap:wrap;gap:3px;background:#edf0f5;border:1px solid #e3e7ee;border-radius:9px;padding:3px}.breadth-aux-switch button{flex:1 1 auto;background:transparent;color:#59677a;padding:8px 10px;font-size:13px;border:0;border-radius:6px}.breadth-aux-switch button[aria-pressed="true"]{background:white;color:#344dbb;box-shadow:0 1px 3px #27344a18}.breadth-aux-switch button:focus-visible{outline:2px solid #344dbb;outline-offset:1px}.breadth-aux-switch button:disabled{opacity:.55}
</style>
