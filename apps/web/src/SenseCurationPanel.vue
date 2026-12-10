<script setup lang="ts">
import LoadingSkeleton from './LoadingSkeleton.vue';
import { computed, ref, watch, nextTick, onMounted, onBeforeUnmount } from 'vue';
import { draftCacheChanged, updateCurrentDraft, draftCacheKey, decodeDraftCache, upsertDraft, restoreDraft, remainingAfterSave, selectedBankDrafts, countInvalidSelection, selectedDraftRows, deselectDraftAt, type DraftEntry } from './curation-drafts';
import SenseExampleQueue from './SenseExampleQueue.vue';
import CurationHistory from './CurationHistory.vue';
const historyRevision=ref(0);
import { splitGloss, stageSplitDrafts } from './curation-split';
import { filterQualityRows, qualityFilters, type QualityFilter } from './curation-quality-filter';
import { planBatchSelection, batchPreviewCounts, stageDictionaryDrafts, reviewDrafts, curationReviewShortcut, denseDraftRows, filterDenseDraftRows, type DenseDraftFilter } from './curation-batch';
type Bank={id:string;name:string;words:unknown[]};
type Profile={headword:string;pos:string;cefr:string;sourceId:string;source:{title:string;version:string;sourceUrl:string;attribution:string}};
type ReferenceSense={id:string;meaning:string;cefr:string|null;source:string|null;evidence:string|null;reviewedAt:string|null;reviewed:boolean};
type ExistingSense={id:string;part:string;meaning:string;example:string;archivedAt:string|null};
type DictionaryCandidate={part:string;meaning:string;snapshotId:string;sourceLine:string};
type Candidate={dictionaryCandidates?:DictionaryCandidate[];word:{id:string;text:string;part:string;meaning:string;phonetic:string;example:string;mastery:string};profiles:Profile[];senses:ReferenceSense[];existingSenses:ExistingSense[]};
type CurationFilter='all'|'unbuilt'|'built'|'part'|'meaning'|'phonetic'|'example';
type Result={bankId:string;offset:number;limit:number;filter:CurationFilter;total:number;matchedTotal:number;wordsWithSenses:number;wordsWithoutSenses:number;activeSenses:number;missingSenseExamples:number;missing:{part:number;meaning:number;phonetic:number;example:number};items:Candidate[]};
const props=defineProps<{banks:Bank[];currentBankId:string|null;standalone?:boolean;initialBankId?:string|null}>();
type Draft={part:string;meaning:string;example:string;selected:boolean;splitParent?:boolean};
const emit=defineEmits<{saved:[]}>();
const historyPanel=ref<InstanceType<typeof CurationHistory>|null>(null);
const expanded=ref(!!props.standalone),bankId=ref(props.banks.some(b=>b.id===props.initialBankId)?props.initialBankId!:props.currentBankId||props.banks[0]?.id||''),userPickedBank=ref(!!props.initialBankId&&props.banks.some(b=>b.id===props.initialBankId));
const result=ref<Result|null>(null),drafts=ref<Record<string,Draft[]>>({});
const offset=ref(0),limit=50,query=ref(''),appliedQuery=ref('');
const loading=ref(false),saving=ref(false),error=ref(''),notice=ref('');
const filter=ref<CurationFilter>(props.standalone?'unbuilt':'all');
const filterOptions:{value:CurationFilter;label:string}[]=[{value:'all',label:'全部词条'},{value:'unbuilt',label:'待建卡（无有效个人义项）'},{value:'built',label:'已有有效个人义项'},{value:'part',label:'原词条缺词性'},{value:'meaning',label:'原词条缺释义'},{value:'phonetic',label:'原词条缺音标'},{value:'example',label:'原词条缺例句'}];
const batchLimit=100;
const denseMode=ref(false),denseFilter=ref<DenseDraftFilter>('all'),focusedWord=ref(''),detailEditor=ref<HTMLElement|null>(null);
const denseFilters=[{value:'all',label:'全部'},{value:'ready',label:'待核对'},{value:'selected',label:'已选'},{value:'attention',label:'待修正'}] as const;
const reviewOpen=ref(false),reviewPanel=ref<HTMLElement|null>(null),skipped=ref<string[]>([]),exampleQueueOpen=ref(false);
const reviewKey=(row:{wordId:string;index:number;draft:Draft})=>JSON.stringify([row.wordId,row.index,row.draft.part,row.draft.meaning,row.draft.example]);
const previewOpen=ref(false),previewHeading=ref<HTMLElement|null>(null),savedBank=ref('');
type QualityReport={rows:{index:number;wordId:string;issues:{code:string;message:string}[]}[];summary:{checked:number;flagged:number;existing:number;nearDuplicate:number;glossGroup:number;missingExample:number;exampleFormat:number}};
const quality=ref<QualityReport|null>(null),qualityBusy=ref(false),qualityError=ref(''),qualityAccepted=ref(false);
const qualityFilter=ref<QualityFilter>('all');
let qualityVersion=0;
function resetQuality(){qualityFilter.value='all';qualityVersion++;quality.value=null;qualityBusy.value=false;qualityError.value='';qualityAccepted.value=false}
const cachedDrafts=ref<DraftEntry[]>([]),storageWarning=ref(''),renameWarning=ref('');
const bankDrafts=computed(()=>cachedDrafts.value.filter(entry=>entry.bankId===bankId.value));
const baseline=new Map<string,string>();
let loadVersion=0,hydrating=false,storageReadable=true,unsynced=false;
try{cachedDrafts.value=decodeDraftCache(window.localStorage.getItem(draftCacheKey))}catch{storageReadable=false;storageWarning.value='无法读取本机草稿缓存，当前修改仅保留在此工作台内存中。'}
function persistDraft(entry:DraftEntry){
  const previous=cachedDrafts.value;
  if(!storageReadable||unsynced){cachedDrafts.value=upsertDraft(previous,entry);unsynced=true;return}
  try{
    // Merge the changed entry with the current browser cache to preserve unrelated changes.
    const latest=decodeDraftCache(window.localStorage.getItem(draftCacheKey));
    const next=updateCurrentDraft(latest,previous,entry);
    if(!next){cachedDrafts.value=upsertDraft(previous,entry);unsynced=true;storageWarning.value='其他页面已更新这个词的草稿。为保留两边内容，本轮编辑仅留在内存，请先复制未保存的修改，再刷新此页。';return}
    window.localStorage.setItem(draftCacheKey,JSON.stringify(next));
    cachedDrafts.value=next;storageWarning.value='';unsynced=false;
  }catch{cachedDrafts.value=upsertDraft(previous,entry);unsynced=true;storageWarning.value='本机草稿写入失败，当前修改仅保留在工作台内存中，请先保存正式义项或避免关闭页面。';storageReadable=false}
}
function guardUnload(event:BeforeUnloadEvent){if(unsynced||saving.value||qualityBusy.value||historyPanel.value?.isUndoPending()){event.preventDefault();event.returnValue=''}}
function syncDraftCache(){
  if(unsynced||saving.value)return;
  try{
    const latest=decodeDraftCache(window.localStorage.getItem(draftCacheKey));
    if(JSON.stringify(latest)===JSON.stringify(cachedDrafts.value))return;
    cachedDrafts.value=latest;storageReadable=true;storageWarning.value='';
    if(result.value){previewOpen.value=false;initDrafts(result.value.items)}
  }catch{storageReadable=false;storageWarning.value='无法重新读取草稿；当前编辑仍保留在此页面。'}
}
function syncExternalStorage(event:StorageEvent){if(event.key===draftCacheKey)syncDraftCache()}
watch(saving,value=>{if(!value)syncDraftCache()});
onMounted(()=>{window.addEventListener('beforeunload',guardUnload);window.addEventListener(draftCacheChanged,syncDraftCache);window.addEventListener('storage',syncExternalStorage);if(props.standalone)void load()});
onBeforeUnmount(()=>{window.removeEventListener('beforeunload',guardUnload);window.removeEventListener(draftCacheChanged,syncDraftCache);window.removeEventListener('storage',syncExternalStorage)});
function clearPage(){focusedWord.value='';denseFilter.value='all';resetQuality();hydrating=true;reviewOpen.value=false;skipped.value=[];previewOpen.value=false;result.value=null;drafts.value={};baseline.clear();renameWarning.value='';hydrating=false}
function canLeavePage(){return !loading.value&&!saving.value&&!exampleQueueOpen.value&&!historyPanel.value?.isUndoPending()}
function isStudioLocked(){return !canLeavePage()||qualityBusy.value}
function allowStudioLeave(){return !isStudioLocked()&&(!unsynced||window.confirm('部分建卡草稿仅保存在内存中，离开将丢失这些修改。继续？'))}
function hasUnsavedWork(){return unsynced||isStudioLocked()}
defineExpose({isStudioLocked,allowStudioLeave,allowLeave:allowStudioLeave,hasUnsavedWork});
function storeChangedDrafts(){
  if(hydrating||!result.value)return;
  for(const item of result.value.items){
    const rows=drafts.value[item.word.id]||[],serialized=JSON.stringify(rows);
    if(serialized===baseline.get(item.word.id))continue;
    baseline.set(item.word.id,serialized);
    persistDraft({bankId:result.value.bankId,wordId:item.word.id,text:item.word.text,drafts:rows});
  }
}
watch(drafts,storeChangedDrafts,{deep:true,flush:'sync'});
clearPage();
const pageCount=computed(()=>Math.max(1,Math.ceil((result.value?.matchedTotal||0)/limit)));
const page=computed(()=>Math.floor(offset.value/limit)+1);
const selectedItems=computed(()=>selectedBankDrafts(cachedDrafts.value,bankId.value));
const selectedRows=computed(()=>selectedDraftRows(cachedDrafts.value,bankId.value));
const pageSelected=computed(()=>Object.values(drafts.value).reduce((n,rows)=>n+rows.filter(d=>d.selected).length,0));
const invalidCount=computed(()=>countInvalidSelection(selectedItems.value)+(result.value?.items.reduce((count,item)=>(drafts.value[item.word.id]||[]).reduce((n,d,index)=>n+(d.selected&&item.existingSenses.some(s=>s.part.trim()===d.part.trim()&&s.meaning.trim()===d.meaning.trim())?1:0),count),0)||0));
const selectable=computed(()=>planBatchSelection((result.value?.items||[]).map(item=>({wordId:item.word.id,drafts:drafts.value[item.word.id]||[],existing:item.existingSenses})),Math.max(0,batchLimit-selectedItems.value.length+pageSelected.value)));
const reviewRows=computed(()=>reviewDrafts((result.value?.items||[]).map(item=>({wordId:item.word.id,drafts:drafts.value[item.word.id]||[],existing:item.existingSenses}))));
const denseRows=computed(()=>denseDraftRows((result.value?.items||[]).map(item=>({wordId:item.word.id,drafts:drafts.value[item.word.id]||[],existing:item.existingSenses}))));
const denseCounts=computed(()=>denseFilters.map(option=>({...option,count:filterDenseDraftRows(denseRows.value,option.value).length})));
const visibleDenseRows=computed(()=>filterDenseDraftRows(denseRows.value,denseFilter.value));
const pageWords=computed(()=>new Map((result.value?.items||[]).map(item=>[item.word.id,item])));
const editorItems=computed(()=>denseMode.value?(result.value?.items||[]).filter(item=>item.word.id===focusedWord.value):result.value?.items||[]);
async function focusDenseWord(wordId:string){
 if(!canLeavePage()||!pageWords.value.has(wordId))return;
 focusedWord.value=wordId;
 await nextTick();
 detailEditor.value?.scrollIntoView({block:'nearest'});
 detailEditor.value?.focus({preventScroll:true});
}
function toggleDenseSelection(wordId:string,index:number){
 if(!canLeavePage())return;
 const row=denseRows.value.find(r=>r.wordId===wordId&&r.index===index);
 if(!row)return;
 const draft=drafts.value[wordId]?.[index];
 if(!draft)return;
 if(draft.selected){draft.selected=false;return}
 if(!row.reason&&selectedItems.value.length<batchLimit)draft.selected=true;
}
const reviewRemaining=computed(()=>reviewRows.value.filter(row=>!skipped.value.includes(reviewKey(row))));
const activeReview=computed(()=>reviewRemaining.value[0]??null);
const reviewWord=computed(()=>result.value?.items.find(item=>item.word.id===activeReview.value?.wordId));
const previewCounts=computed(()=>batchPreviewCounts(selectedItems.value));
const qualityOptions=computed(()=>qualityFilters.map(option=>({...option,count:filterQualityRows(quality.value?.rows||[],option.value).length})));
const visiblePreviewRows=computed(()=>{
 const indices=quality.value?filterQualityRows(quality.value.rows,qualityFilter.value).map(row=>row.index):selectedItems.value.map((_,index)=>index);
 return indices.flatMap(index=>{const item=selectedItems.value[index],row=selectedRows.value[index];return item&&row?[{index,item,row,issues:quality.value?.rows[index]?.issues||[]}]:[]});
});
async function startReview(){if(!canLeavePage())return;skipped.value=[];reviewOpen.value=true;await nextTick();reviewPanel.value?.focus()}
function reviewAction(action:'approve'|'skip'){
 if(!canLeavePage()||!activeReview.value)return;
 const row=activeReview.value;
 if(action==='approve'){
  if(selectedItems.value.length>=batchLimit)return;
  drafts.value[row.wordId][row.index].selected=true;
 }else skipped.value=[...skipped.value,reviewKey(row)];
 void nextTick(()=>reviewPanel.value?.focus({preventScroll:true}));
}
function reviewKeydown(event:KeyboardEvent){
 const target=event.target;
 const blocked=target instanceof Element&&!!target.closest('input,textarea,select,button,a,[contenteditable],[role="textbox"]');
 const action=curationReviewShortcut({key:event.key,repeat:event.repeat,modified:event.altKey||event.ctrlKey||event.metaKey||event.shiftKey,composing:event.isComposing,blocked});
 if(action&&activeReview.value){event.preventDefault();reviewAction(action)}
}
const canSave=computed(()=>!!selectedItems.value.length&&selectedItems.value.length<=batchLimit&&!invalidCount.value&&!loading.value&&!saving.value&&!exampleQueueOpen.value&&result.value?.bankId===bankId.value);
watch(()=>JSON.stringify(selectedItems.value),()=>{resetQuality();previewOpen.value=false},{flush:'sync'});
function selectComplete(){if(!canLeavePage())return;for(const pick of selectable.value){drafts.value[pick.wordId][pick.index].selected=true}}
function clearSelection(){if(!canLeavePage())return;for(const rows of Object.values(drafts.value))for(const draft of rows)draft.selected=false;previewOpen.value=false}
function deselectRow(row:ReturnType<typeof selectedDraftRows>[number]){
  if(!canLeavePage()||row.entry.bankId!==bankId.value)return;
  const entry=bankDrafts.value.find(e=>e.wordId===row.entry.wordId);
  if(!entry||entry.text!==row.entry.text)return;
  const onPage=result.value?.items.some(item=>item.word.id===entry.wordId);
  const current=onPage?drafts.value[entry.wordId]:entry.drafts;
  const next=current?deselectDraftAt(current,row.index,row.draft):null;
  if(!next){error.value='草稿已变化，请重新核对待提交清单。';return}
  if(onPage)drafts.value[entry.wordId]=next;
  else persistDraft({...entry,drafts:next});
}
async function excludePreviewRows(indices:readonly number[]){
  if(!canLeavePage()||!previewOpen.value||!quality.value||qualityBusy.value||!indices.length)return;
  const snapshot=selectedRows.value;
  const targets=[...new Set(indices)].map(index=>snapshot[index]);
  if(targets.some(row=>!row))return;
  if(targets.length>1&&!window.confirm('取消这 '+targets.length+' 条草稿的勾选？内容保留，剩余草稿将重新预检。'))return;
  for(const row of targets)deselectRow(row);
  if(canSave.value)await openPreview();
}
function clearBankSelection(){if(!canLeavePage()||!window.confirm('取消当前词库所有跨页选择？草稿内容保留。'))return;clearSelection();for(const entry of [...bankDrafts.value])if(entry.drafts.some(d=>d.selected))persistDraft({...entry,drafts:entry.drafts.map(d=>({...d,selected:false}))});}
async function runQuality(){
 if(!previewOpen.value||!canSave.value||qualityBusy.value)return;
 const version=++qualityVersion,submittedBank=bankId.value,submitted=selectedItems.value;
 quality.value=null;qualityError.value='';qualityAccepted.value=false;qualityBusy.value=true;
 try{
  const report=await request<QualityReport>('/banks/'+encodeURIComponent(submittedBank)+'/sense-curation/preview',{method:'POST',body:JSON.stringify({items:submitted})});
  if(version!==qualityVersion||!previewOpen.value||submittedBank!==bankId.value)return;
  if(report.rows.length!==submitted.length||report.rows.some((r,i)=>r.index!==i||r.wordId!==submitted[i].wordId))throw Error('预检结果与本批草稿不匹配，请重试');
  quality.value=report;
 }catch(e){if(version===qualityVersion)qualityError.value=e instanceof Error?e.message:'质量预检失败'}finally{if(version===qualityVersion)qualityBusy.value=false}
}
const canConfirm=computed(()=>canSave.value&&!!quality.value&&!qualityBusy.value&&(!quality.value.summary.flagged||qualityAccepted.value));
async function openPreview(){if(!canSave.value)return;resetQuality();previewOpen.value=true;await nextTick();previewHeading.value?.focus();void runQuality()}
function closePreview(){resetQuality();previewOpen.value=false}
watch(()=>[props.currentBankId,props.banks[0]?.id] as const,([current,first])=>{
  const value=current||first;
  if(userPickedBank.value||!value||value===bankId.value)return;
  if(saving.value||exampleQueueOpen.value){userPickedBank.value=true;return}
  bankId.value=value;offset.value=0;clearPage();if(expanded.value)void load();
});

async function request<T>(path:string,init?:RequestInit):Promise<T>{
  const response=await fetch('/api'+path,{...init,headers:{'Content-Type':'application/json',...init?.headers}});
  if(!response.ok){const body=await response.json().catch(()=>null);throw new Error(Array.isArray(body?.message)?body.message.join('；'):body?.message||'请求失败')}
  return response.json();
}
function profileChoices(item:Candidate){
  const map=new Map<string,{pos:string;details:string[]}>();
  for(const p of item.profiles){const entry=map.get(p.pos)||{pos:p.pos,details:[]};const detail=p.cefr+' · '+p.source.title+' '+p.source.version;if(!entry.details.includes(detail))entry.details.push(detail);map.set(p.pos,entry)}
  return [...map.values()].sort((a,b)=>a.pos.localeCompare(b.pos));
}
function sourceUrl(value:string|null){if(!value)return '';try{const url=new URL(value);return url.protocol==='https:'&&!url.username&&!url.password?url.href:''}catch{return ''}}
function isDuplicate(item:Candidate,draft:Draft,index:number){const part=draft.part.trim(),meaning=draft.meaning.trim();if(!part||!meaning)return false;return item.existingSenses.some(s=>s.part.trim()===part&&s.meaning.trim()===meaning)||(drafts.value[item.word.id]||[]).some((other,i)=>i!==index&&other.selected&&other.part.trim()===part&&other.meaning.trim()===meaning)}
function initDrafts(items:Candidate[]){
  const next:Record<string,Draft[]>={};
  for(const item of items){
    const parts=[...new Set(profileChoices(item).map(p=>p.pos))];
    const summaryParts=item.word.part.split(/[;；,，、\n]+/u).map(x=>x.trim()).filter(Boolean);
    const part=parts.length===1?parts[0]:summaryParts.length===1?summaryParts[0]:'';
    const meanings=[...new Set(item.senses.map(s=>s.meaning.trim()).filter(Boolean))];
    const meaning=meanings.length===1?meanings[0]:'';
    const cached=cachedDrafts.value.find(entry=>entry.bankId===bankId.value&&entry.wordId===item.word.id);
    if(cached&&cached.text!==item.word.text)renameWarning.value='部分词条名称已变更，原草稿内容已保留，相关选择已取消，请重新核对。';
    next[item.word.id]=cached?restoreDraft(cached,item.word.text):[{part,meaning,example:'',selected:false}];
    if(cached&&cached.text!==item.word.text)persistDraft({...cached,text:item.word.text,drafts:next[item.word.id]});
    baseline.set(item.word.id,JSON.stringify(next[item.word.id]));
  }
  hydrating=true;drafts.value=next;hydrating=false;
}
async function load(preserveNotice=false):Promise<void>{
  const version=++loadVersion;
  if(!bankId.value){clearPage();loading.value=false;return}
  const requestedBank=bankId.value,requestedFilter=filter.value;
  loading.value=true;error.value='';if(!preserveNotice)notice.value='';
  clearPage();
  try{
    const params=new URLSearchParams({offset:String(offset.value),limit:String(limit),filter:requestedFilter});
    if(appliedQuery.value)params.set('q',appliedQuery.value);
    const next=await request<Result>('/banks/'+encodeURIComponent(requestedBank)+'/sense-curation?'+params.toString());
    if(version!==loadVersion||requestedBank!==bankId.value)return;
    if(next.bankId!==requestedBank||next.filter!==requestedFilter)throw new Error('词库筛选响应不匹配，请重新加载');
    if(offset.value>0&&offset.value>=next.matchedTotal){offset.value=Math.max(0,Math.floor((next.matchedTotal-1)/limit)*limit);await load(preserveNotice);return}
    result.value=next;initDrafts(next.items);
  }catch(e){if(version===loadVersion)error.value=e instanceof Error?e.message:'加载失败'}finally{if(version===loadVersion)loading.value=false}
}
async function toggle(){
  if(exampleQueueOpen.value||saving.value||loading.value)return;
  expanded.value=!expanded.value;
  if(expanded.value&&!result.value)await load();
}
function changeBank(event:Event){
  const select=event.target as HTMLSelectElement,value=select.value;
  if(value===bankId.value)return;
  if(!canLeavePage()){select.value=bankId.value;return}
  bankId.value=value;userPickedBank.value=true;offset.value=0;if(expanded.value)void load();
}
function changeFilter(event:Event){
  const select=event.target as HTMLSelectElement,value=select.value as CurationFilter;
  if(value===filter.value)return;
  if(!canLeavePage()){select.value=filter.value;return}
  filter.value=value;offset.value=0;void load();
}
function search(){if(!canLeavePage())return;appliedQuery.value=query.value.trim();offset.value=0;void load()}
function changePage(value:number){if(value<1||value>pageCount.value||!canLeavePage())return;offset.value=(value-1)*limit;void load()}
async function openCachedDraft(entry:DraftEntry){if(!canLeavePage())return;filter.value='all';query.value=entry.text;appliedQuery.value=entry.text;offset.value=0;await load();if(denseMode.value&&bankId.value===entry.bankId)await focusDenseWord(entry.wordId)}
function discardCachedDraft(entry:DraftEntry){
  if(!canLeavePage()||!window.confirm('清除 '+entry.text+' 的本机建卡草稿？已写入数据库的义项会保留。'))return;
  persistDraft({...entry,drafts:[]});
  if(result.value?.items.some(item=>item.word.id===entry.wordId))void load();
}
function stageDictionary(item:Candidate,candidates=item.dictionaryCandidates||[]){if(!canLeavePage())return 0;const next=stageDictionaryDrafts(drafts.value[item.word.id]||[],item.existingSenses,candidates);if(next.added)drafts.value[item.word.id]=next.drafts;return next.added}
function stagePageDictionary(){if(!canLeavePage())return;const added=(result.value?.items||[]).reduce((n,item)=>n+stageDictionary(item),0);notice.value='已加入 '+added+' 条待审核词典草稿（未勾选、未写入数据库）。';savedBank.value=''}
function splitDraft(item:Candidate,index:number){
 if(!canLeavePage())return;
 const next=stageSplitDrafts(drafts.value[item.word.id]||[],index,item.existingSenses);
 if(!next.added){notice.value='无新的可拆分义项，请核对词性、分隔符及已有草稿。';savedBank.value='';return}
 drafts.value[item.word.id]=next.drafts;
 notice.value='已生成 '+next.added+' 条未勾选的拆分草稿，原文与原例句保留。';savedBank.value='';
}
function restoreSplitParent(item:Candidate,index:number){
 if(!canLeavePage())return;
 const draft=drafts.value[item.word.id]?.[index];
 if(draft?.splitParent){draft.splitParent=false;draft.selected=false}
}
function addDraft(item:Candidate){drafts.value[item.word.id].push({part:'',meaning:'',example:'',selected:false})}
function removeDraft(item:Candidate,index:number){if(drafts.value[item.word.id].length>1)drafts.value[item.word.id].splice(index,1)}
async function save(){
  if(!previewOpen.value||!canConfirm.value)return;
  saving.value=true;error.value='';notice.value='';
  try{
    const submittedBank=bankId.value,submitted=selectedItems.value,entries=bankDrafts.value.filter(e=>e.drafts.some(d=>d.selected));
    const saved=await request<{created:number;duplicates:number;updatedWords:number}>('/banks/'+encodeURIComponent(submittedBank)+'/sense-curation',{method:'POST',body:JSON.stringify({items:submitted})});
    historyRevision.value++;
    notice.value='已保存 '+saved.created+' 条义项；重复跳过 '+saved.duplicates+' 条；同步词条词性摘要 '+saved.updatedWords+' 个。';
    savedBank.value=submittedBank;
    for(const entry of entries)persistDraft({...entry,drafts:remainingAfterSave(entry.drafts)});
    if(filter.value!=='all')offset.value=0;
    clearPage();emit('saved');await load(true);
  }catch(e){error.value=e instanceof Error?e.message:'保存失败'}finally{saving.value=false}
}
</script>

<template>
  <section class="panel curation-panel" aria-label="批量义项建卡">
    <div class="section-title">
      <div><h2>批量义项建卡</h2><p class="sub">从已入库词典提取精确词头的词性与义项参考，逐条核对后批量保存个人义项。</p></div>
      <button v-if="!standalone" type="button" class="quiet" :aria-expanded="expanded" :disabled="loading||saving||exampleQueueOpen" @click="toggle">{{expanded?'收起工作台':'打开工作台'}}</button>
    </div>
    <template v-if="expanded">
      <div class="curation-controls">
        <label>目标词库
          <select :value="bankId" :disabled="loading||saving||exampleQueueOpen" @change="changeBank">
            <option v-for="bank in banks" :key="bank.id" :value="bank.id">{{bank.name}}</option>
          </select>
        </label>
        <label>整理队列
          <select :value="filter" :disabled="loading||saving||exampleQueueOpen" @change="changeFilter">
            <option v-for="option in filterOptions" :key="option.value" :value="option.value">{{option.label}}</option>
          </select>
        </label>
        <form class="curation-search" @submit.prevent="search"><input v-model="query" maxlength="100" placeholder="搜索单词或释义"><button type="submit" :disabled="loading||saving">搜索</button></form>
      </div>
      <div v-if="result" class="curation-metrics">
        <div><span>词库单词</span><strong>{{result.total}}</strong></div>
        <div><span>已有个人义项</span><strong>{{result.wordsWithSenses}}</strong></div>
        <div><span>待建卡词条</span><strong>{{result.wordsWithoutSenses}}</strong></div>
        <div><span>个人义项总数</span><strong>{{result.activeSenses}}</strong></div><div><span>缺语境例句的义项</span><strong>{{result.missingSenseExamples}}</strong></div>
      </div>
      <div v-if="result" class="curation-gaps">
        <span>词条资料待补：词性 {{result.missing.part}} · 释义 {{result.missing.meaning}} · 音标 {{result.missing.phonetic}} · 例句 {{result.missing.example}}</span>
      </div>
      <CurationHistory ref="historyPanel" :bank-id="bankId" :revision="historyRevision" @archived="emit('saved');load(true)"/>
      <SenseExampleQueue v-if="bankId" :key="bankId" :bank-id="bankId" @saved="load(true)" @open-change="exampleQueueOpen=$event"/>
      <p v-if="exampleQueueOpen" class="sub">请完成或收起例句维护队列后继续建卡。</p>
      <p class="sub">每条义项单独选择词性和释义。来源词表的词性与共享词典的释义各自展示，系统保留它们的来源关系；你确认组合后才写入个人义项。审核状态和来源资料不会自动继承为个人审核结论。</p>
      <p v-if="storageWarning" class="error" role="alert">{{storageWarning}}</p>
      <p v-if="renameWarning" class="sub" role="status">{{renameWarning}}</p>
      <details class="curation-cache"><summary>本机未保存草稿（{{bankDrafts.length}} 个词条）</summary><p class="sub">当前词库的编辑和勾选自动保存在此浏览器。可跨页、搜索和刷新恢复；正式义项仍需确认写入数据库。</p><div v-if="!bankDrafts.length" class="sub">暂无缓存草稿。</div><div v-for="entry in bankDrafts" :key="entry.wordId" class="row curation-cache-row"><span><strong>{{entry.text}}</strong> · {{entry.drafts.length}} 条草稿</span><button type="button" class="quiet" :disabled="loading||saving" @click="openCachedDraft(entry)">搜索定位</button><button type="button" class="quiet" :disabled="loading||saving" @click="discardCachedDraft(entry)">清除草稿</button></div></details>
      <p v-if="error" class="error" role="alert">{{error}}</p>
      <p v-if="notice" class="success" role="status">{{notice}}</p><div v-if="notice&&savedBank===bankId" class="row"><RouterLink :to="{name:'practice',query:{kind:'quiz',limit:'10',bank:savedBank,mode:'meaning'}}">进入该词库义项练习</RouterLink><RouterLink :to="{name:'practice',query:{kind:'review',limit:'10',bank:savedBank}}">进入该词库义项复习</RouterLink></div>
      <details v-if="selectedRows.length" class="curation-cache">
        <summary>跨页待提交清单（{{selectedRows.length}} / {{batchLimit}} 条）</summary>
        <p class="sub">可直接取消任意草稿的勾选，保留编辑内容。搜索定位可返回对应词条。修改选择后须重新质量预检。</p>
        <div class="curation-preview-list">
          <article v-for="row in selectedRows" :key="row.entry.wordId+':'+row.index" class="curation-preview-row">
            <strong>{{row.entry.text}} · {{row.draft.part||'待补词性'}}</strong>
            <span>{{row.draft.meaning||'待补释义'}}</span><span class="sub">{{row.draft.example||'待补例句'}}</span>
            <div class="row">
              <button type="button" class="quiet" :disabled="loading||saving||exampleQueueOpen" @click="openCachedDraft(row.entry)">搜索定位</button>
              <button type="button" class="quiet" :disabled="loading||saving||exampleQueueOpen" @click="deselectRow(row)">取消此条选择</button>
            </div>
          </article>
        </div>
      </details>
      <LoadingSkeleton v-if="loading&&!result" layout="list" :rows="5" label="正在读取词库资料" />
      <p v-if="result" class="sub" aria-live="polite">当前队列：{{filterOptions.find(option=>option.value===filter)?.label}} · 匹配 {{result.matchedTotal}} / {{result.total}} 词。原词条资料与个人义项分别维护，原词条释义、音标和例句可在全量词汇列表中编辑。</p>
      <div v-if="result&&!loading&&!result.items.length" class="empty">当前筛选范围没有待整理词条。</div>
      <div v-if="result?.items.length" class="row curation-batch-actions"><button type="button" class="quiet" :aria-pressed="denseMode" :disabled="loading||saving||exampleQueueOpen" @click="denseMode=!denseMode">{{denseMode?'切换详细编辑':'切换密集审核'}}</button><button type="button" class="quiet" :disabled="loading||saving||exampleQueueOpen||!reviewRows.length" @click="startReview">逐条快捷审核（{{reviewRows.length}}）</button><button type="button" class="quiet" :disabled="loading||saving||!result.items.some(i=>i.dictionaryCandidates?.length)" @click="stagePageDictionary">本页词典候选加入草稿</button><button type="button" class="quiet" :disabled="loading||saving||!selectable.length" @click="selectComplete">选中本页可用草稿（{{selectable.length}}）</button><button type="button" class="quiet" :disabled="loading||saving||!pageSelected" @click="clearSelection">取消本页选择</button><span class="sub">仅检查字段和重复记录；词性与释义是否对应仍需核对。</span></div>
      <section v-if="reviewOpen" ref="reviewPanel" tabindex="-1" class="curation-preview quick-review" aria-label="逐条审核" @keydown="reviewKeydown">
        <div class="row"><strong>逐条审核</strong><span class="sub">本页剩余 {{reviewRemaining.length}} · 暂跳 {{skipped.length}} · 全词库已选 {{selectedItems.length}} / {{batchLimit}}</span><button type="button" class="quiet" @click="reviewOpen=false">关闭</button></div>
        <template v-if="activeReview&&reviewWord">
          <h3>{{reviewWord.word.text}} · {{activeReview.draft.part}}</h3><p>{{activeReview.draft.meaning}}</p><p class="sub">{{activeReview.draft.example||'待补语境例句'}}</p>
          <p class="sub">词条原资料：{{reviewWord.word.part||'—'}} · {{reviewWord.word.meaning||'—'}}</p>
          <p class="sub">1 加入待提交清单 · 2 跳过。跳过保留原草稿；选择后仍需统一预览确认。</p>
          <div class="row"><button type="button" :disabled="loading||saving||exampleQueueOpen||selectedItems.length>=batchLimit" @click="reviewAction('approve')">核对通过 · 1</button><button type="button" class="quiet" :disabled="loading||saving||exampleQueueOpen" @click="reviewAction('skip')">暂时跳过 · 2</button><button type="button" class="quiet" @click="reviewOpen=false">返回编辑</button></div>
        </template>
        <p v-else class="sub">本页待审核草稿已处理，可重审暂跳项或继续下一页。</p>
        <button v-if="skipped.length" type="button" class="quiet" :disabled="loading||saving||exampleQueueOpen" @click="startReview">重新审核暂跳项</button>
      </section>
      <section v-if="denseMode&&result?.items.length" class="dense-curation" aria-label="密集审核">
        <div class="row dense-filters"><button v-for="option in denseCounts" :key="option.value" type="button" class="quiet" :aria-pressed="denseFilter===option.value" @click="denseFilter=option.value">{{option.label}} {{option.count}}</button></div>
        <p class="sub">本页显示 {{visibleDenseRows.length}} 条草稿。勾选后进入跨页待提交清单；Tab 移动焦点，空格切换勾选。完整来源与释义编辑可按词条展开。</p>
        <div class="dense-scroll">
          <table class="dense-table"><thead><tr><th scope="col">选择</th><th scope="col">词条 / 词性</th><th scope="col">具体释义</th><th scope="col">状态</th><th scope="col">编辑</th></tr></thead>
            <tbody><tr v-for="row in visibleDenseRows" :key="row.wordId+':'+row.index">
              <td><input type="checkbox" :checked="row.draft.selected" :aria-label="'选择 '+(pageWords.get(row.wordId)?.word.text||'')+' '+row.draft.meaning" :disabled="loading||saving||exampleQueueOpen||(!row.draft.selected&&(!!row.reason||selectedItems.length>=batchLimit))" @change="toggleDenseSelection(row.wordId,row.index)"></td>
              <td><strong>{{pageWords.get(row.wordId)?.word.text}}</strong><small>{{row.draft.part||'待补词性'}}</small></td>
              <td>{{row.draft.meaning||'待补释义'}}<small v-if="row.draft.example">{{row.draft.example}}</small></td>
              <td>{{row.reason||(row.draft.selected?'已选':'待核对')}}<small v-if="!row.draft.example">缺例句</small></td>
              <td><button type="button" class="quiet" :disabled="loading||saving||exampleQueueOpen" @click="focusDenseWord(row.wordId)">编辑</button></td>
            </tr></tbody>
          </table>
          <p v-if="!visibleDenseRows.length" class="sub">当前分类暂无草稿。</p>
        </div>
      </section>
      <div v-if="denseMode&&focusedWord" class="row dense-filters"><strong>词条详细编辑</strong><button type="button" class="quiet" @click="focusedWord=''">收起编辑</button></div>
      <fieldset ref="detailEditor" tabindex="-1" class="curation-fields" :disabled="loading||saving||exampleQueueOpen">
      <article v-for="item in editorItems" :key="item.word.id" class="curation-word">
        <div class="curation-word-heading">
          <div><strong>{{item.word.text}}</strong><span class="sub"> · {{item.existingSenses.filter(s=>!s.archivedAt).length}} 条有效个人义项</span><p class="sub">{{item.word.part||'待补词性'}} · {{item.word.meaning||'待补释义'}} · {{item.word.phonetic||'待补音标'}}</p></div>
          <button type="button" class="quiet" :disabled="saving" @click="addDraft(item)">＋ 增加一个义项</button>
        </div>
        <div v-if="item.existingSenses.length" class="existing-senses">
          <span v-for="sense in item.existingSenses" :key="sense.id">{{sense.part}} {{sense.meaning}}{{sense.archivedAt?'（已归档）':''}}</span>
        </div>
        <details v-if="item.dictionaryCandidates?.length" class="curation-cache"><summary>ECDICT 词性释义候选（{{item.dictionaryCandidates.length}}）</summary><p class="sub">按词典原始行的明确词性标注提取，保留该行释义组合。请审核后再勾选保存。</p><div v-for="(candidate,i) in item.dictionaryCandidates" :key="i" class="row curation-cache-row"><span><strong>{{candidate.part}}</strong> {{candidate.meaning}}<small class="sub"> · 快照 {{candidate.snapshotId.slice(-12)}}</small></span><button type="button" class="quiet" @click="stageDictionary(item,[candidate])">加入草稿</button></div><a href="https://github.com/skywind3000/ECDICT" target="_blank" rel="noopener noreferrer">ECDICT 来源</a><button type="button" class="quiet" @click="stageDictionary(item)">加入本词全部候选</button></details>
        <div v-for="(draft,index) in drafts[item.word.id]" :key="index" class="curation-draft">
          <div class="curation-draft-heading"><strong>个人义项 {{index+1}}</strong><div class="row"><label class="curation-check"><input v-model="draft.selected" type="checkbox" :disabled="!draft.selected&&(draft.splitParent||selectedItems.length>=batchLimit||isDuplicate(item,draft,index))">加入本次批量保存</label><button v-if="drafts[item.word.id].length>1" type="button" class="quiet" :disabled="saving" @click="removeDraft(item,index)">移除此草稿</button></div></div>
          <div class="curation-grid">
            <label>个人义项词性
              <select v-model="draft.part">
                <option value="">选择参考词性或手动输入</option>
                <option v-for="p in profileChoices(item)" :key="p.pos" :value="p.pos">{{p.pos}} · {{p.details.join(' / ')}}</option>
              </select>
              <input v-model="draft.part" maxlength="100" placeholder="手动输入词性，例如 n. / v.">
            </label>
            <label>具体释义
              <select v-model="draft.meaning">
                <option value="">选择共享词典义项或手动输入</option>
                <option v-for="sense in item.senses" :key="sense.id" :value="sense.meaning">{{sense.meaning}} · {{sense.reviewed?'已审核':'待核实'}}{{sense.cefr?' · '+sense.cefr:''}}</option>
              </select>
              <textarea v-model="draft.meaning" rows="2" maxlength="2000" placeholder="填写一个具体释义"></textarea>
            </label>
            <label class="curation-example">语境例句（可稍后补充）
              <textarea v-model="draft.example" rows="2" maxlength="4000" placeholder="输入能体现该义项的真实语境例句"></textarea>
            </label>
          </div>
          <div v-if="draft.splitParent" class="curation-cache"><p class="sub">拆分原稿已保留，暂停自动审核与勾选。恢复后可重新选择原稿；拆分草稿仍保留。</p><button type="button" class="quiet" @click="restoreSplitParent(item,index)">恢复原稿参与审核</button></div>
          <details v-else-if="draft.part.trim()&&splitGloss(draft.meaning).length" class="curation-cache">
            <summary>辅助拆分释义（{{splitGloss(draft.meaning).length}} 组）</summary>
            <p class="sub">仅按括号及引号外的分号、换行拆分。词性暂沿用原稿，例句不自动复制。请确认每组是独立义项。</p>
            <ol><li v-for="segment in splitGloss(draft.meaning)" :key="segment">{{segment}}</li></ol>
            <button type="button" class="quiet" @click="splitDraft(item,index)">生成未勾选的独立草稿</button>
          </details>
          <p v-if="isDuplicate(item,draft,index)" class="sub">该词性与释义已存在，重复记录会跳过。</p>
        </div>
        <div v-if="item.profiles.length" class="reference-line">
          <strong>词性来源：</strong><span v-for="p in item.profiles" :key="p.sourceId+p.pos+p.cefr">{{p.pos}} · {{p.cefr}} · {{p.source.title}} {{p.source.version}}；<a v-if="sourceUrl(p.source.sourceUrl)" :href="sourceUrl(p.source.sourceUrl)" target="_blank" rel="noopener noreferrer">来源</a></span>
        </div>
        <div v-if="item.senses.length" class="reference-line">
          <strong>义项来源：</strong><span v-for="sense in item.senses" :key="sense.id">{{sense.meaning}}（{{sense.reviewed?'已审核':'待核实'}}<template v-if="sense.cefr"> · {{sense.cefr}}</template>）<template v-if="sense.evidence"> · {{sense.evidence}}</template></span>
          <a v-for="sense in item.senses.filter(s=>sourceUrl(s.source))" :key="sense.id+'-source'" :href="sourceUrl(sense.source)" target="_blank" rel="noopener noreferrer">查看出处</a>
        </div>
      </article>
      </fieldset>
      <div v-if="result" class="curation-footer">
        <div class="row"><button class="quiet" type="button" :disabled="loading||saving||page===1" @click="changePage(page-1)">上一页</button><span class="sub">第 {{page}} / {{pageCount}} 页 · 当前匹配 {{result.matchedTotal}} 词 · 每页 {{limit}} 词</span><button class="quiet" type="button" :disabled="loading||saving||page===pageCount" @click="changePage(page+1)">下一页</button></div>
        <div class="row"><span class="sub">全词库已选择 {{selectedItems.length}} / {{batchLimit}} 条 · 本页 {{pageSelected}} 条 · 已检测无效或重复 {{invalidCount}} 条</span><button type="button" class="quiet" :disabled="loading||saving||!selectedItems.length" @click="clearBankSelection">取消跨页选择</button><button type="button" :disabled="!canSave" @click="openPreview">预览跨页批量保存</button></div>
      </div>
      <section v-if="previewOpen" class="curation-preview" aria-labelledby="curation-preview-title">
        <div class="section-title"><div><h3 id="curation-preview-title" ref="previewHeading" tabindex="-1">核对本次保存内容</h3><p class="sub">{{previewCounts.words}} 个单词 · {{previewCounts.senses}} 条个人义项 · {{previewCounts.missingExample}} 条待补例句</p></div></div>
        <p class="sub">本批包含当前词库各页已勾选的草稿，请核对每组词性与具体释义。后台会再次校验词库成员与词条名称，已存在的重复义项跳过。缺例句的义项可保存，补齐后才可进入回忆练习。保存成功后仅移除本次选中的草稿，其余草稿继续保留，可在本机未保存草稿列表找到。</p>
        <p v-if="qualityBusy" class="sub" role="status">正在检查跨页草稿和数据库现有义项…</p>
        <div v-if="qualityError" role="alert" class="error">{{qualityError}} <button type="button" class="quiet" @click="runQuality">重新预检</button></div>
        <section v-if="quality" class="quality-report" aria-label="建卡质量预检">
          <strong>质量预检 · 已检查 {{quality.summary.checked}} 条，{{quality.summary.flagged}} 条有提示</strong>
          <p class="sub">已有/归档重复 {{quality.summary.existing}} · 疑似重复 {{quality.summary.nearDuplicate}} · 多组释义 {{quality.summary.glossGroup}} · 待补例句 {{quality.summary.missingExample}} · 例句格式 {{quality.summary.exampleFormat}}</p>
          <p class="sub">规则仅提供核对线索；词义是否独立、例句是否符合具体释义与难度仍由你判断。</p>
          <div class="row quality-filters" aria-label="按质量提示筛选">
            <button v-for="option in qualityOptions" :key="option.value" type="button" class="quiet" :aria-pressed="qualityFilter===option.value" :disabled="saving||!option.count" @click="qualityFilter=option.value">{{option.label}} {{option.count}}</button>
          </div>
          <div class="row quality-filters"><span class="sub">当前显示 {{visiblePreviewRows.length}} / {{selectedItems.length}} 条；筛选仅影响显示。</span>
            <button v-if="qualityFilter!=='all'&&qualityFilter!=='clean'&&visiblePreviewRows.length" type="button" class="quiet" :disabled="saving||exampleQueueOpen" @click="excludePreviewRows(visiblePreviewRows.map(row=>row.index))">取消当前筛选中的选择</button>
          </div>
        </section>
        <div class="curation-preview-list"><article v-for="entry in visiblePreviewRows" :key="entry.index" class="curation-preview-row"><strong>{{entry.item.expectedText}} · {{entry.item.part}}</strong><span>{{entry.item.meaning}}</span><span class="sub">{{entry.item.example||'待补例句'}}</span><span v-for="issue in entry.issues" :key="issue.code" class="sub">{{issue.message}}</span>
          <div class="row" v-if="quality"><button type="button" class="quiet" :disabled="saving||exampleQueueOpen" @click="openCachedDraft(entry.row.entry)">搜索定位并修改</button><button type="button" class="quiet" :disabled="saving||exampleQueueOpen" @click="excludePreviewRows([entry.index])">取消此条选择</button></div>
        </article></div>
        <p class="sub">需要排除个别草稿时，可返回上方跨页待提交清单取消选择，再次预检。</p>
        <label v-if="quality?.summary.flagged" class="curation-check"><input v-model="qualityAccepted" type="checkbox" :disabled="saving">已核对提示，确认按当前草稿提交</label>
        <div class="row"><button type="button" class="quiet" :disabled="saving" @click="closePreview">返回修改</button><button type="button" :disabled="!canConfirm" @click="save">{{saving?'正在保存…':'确认写入数据库'}}</button></div>
      </section>
    </template>
  </section>
</template>

<style scoped>
.curation-panel{min-width:0}
.dense-curation{margin:12px 0;min-width:0}.dense-filters{flex-wrap:wrap;align-items:center}.dense-filters button[aria-pressed="true"]{font-weight:700;outline:1px solid currentColor}.dense-scroll{overflow:auto;max-height:520px;border:1px solid #8884;border-radius:8px}.dense-table{width:100%;border-collapse:collapse;min-width:520px;font-size:.86rem}.dense-table th,.dense-table td{text-align:left;padding:7px 9px;border-bottom:1px solid #8883;vertical-align:top;overflow-wrap:anywhere}.dense-table th{position:sticky;top:0;background:var(--surface,#fff);z-index:1}.dense-table small{display:block;color:var(--muted,#777);margin-top:3px}.dense-table td:nth-child(3){width:50%}.dense-table button{white-space:nowrap}.curation-fields{border:0;padding:0;margin:0;min-width:0}
.curation-batch-actions{flex-wrap:wrap;margin:12px 0}
.curation-cache{margin:12px 0;padding:12px;border:1px solid #8884;border-radius:8px}
.curation-cache summary{cursor:pointer;font-weight:600}
.curation-cache-row{flex-wrap:wrap;align-items:center;margin:8px 0}
.curation-cache-row span{flex:1;min-width:100px;overflow-wrap:anywhere}
.curation-preview{border:1px solid #8884;border-radius:10px;padding:14px;margin-top:14px;min-width:0}
.quick-review:focus-visible{outline:2px solid #5268d8;outline-offset:3px}.quick-review .row{justify-content:flex-start;align-items:center}.quick-review h3{margin:12px 0 6px}.quality-report{padding:12px;border:1px solid #8884;border-radius:8px;margin-top:12px;overflow-wrap:anywhere}.curation-preview-list{max-height:340px;overflow:auto;margin:12px 0}
.quality-filters{margin-top:8px;justify-content:flex-start!important;align-items:center}.quality-filters button[aria-pressed="true"]{font-weight:700;outline:1px solid currentColor;outline-offset:1px}
.curation-preview-row{display:grid;gap:4px;padding:10px 0;border-bottom:1px solid #8883;overflow-wrap:anywhere}
.curation-preview .row{justify-content:flex-end;flex-wrap:wrap}
.curation-controls{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:12px;margin:14px 0}
.curation-controls label{display:grid;gap:6px;font-size:.88rem}
.curation-controls select,.curation-search input,.curation-word input,.curation-word select,.curation-word textarea{box-sizing:border-box;width:100%;min-width:0;font:inherit;padding:8px 10px;border:1px solid #cbd5e1;border-radius:8px;background:var(--surface,#fff);color:inherit}
.curation-search{display:flex;gap:8px;align-items:end;grid-column:1/-1}
.curation-search button{flex:none}
.curation-metrics{display:grid;grid-template-columns:repeat(4,minmax(0,1fr));gap:8px;margin:14px 0}
.curation-metrics>div{display:grid;gap:5px;padding:10px;border:1px solid #8884;border-radius:9px;min-width:0}
.curation-metrics span,.curation-gaps,.sub{font-size:.82rem;color:var(--muted,#777)}
.curation-metrics strong{font-size:1.3rem;font-variant-numeric:tabular-nums}
.curation-gaps{padding:10px 12px;background:var(--surface-secondary,#8881);border-radius:8px}
.curation-word{border-top:1px solid #8884;padding:16px 0}
.curation-draft{border:1px solid #8884;border-radius:9px;padding:12px;margin:10px 0}
.curation-draft-heading{display:flex;align-items:center;justify-content:space-between;gap:10px;flex-wrap:wrap}
.curation-word-heading{display:flex;justify-content:space-between;align-items:flex-start;gap:12px}
.curation-check{display:flex;align-items:center;gap:6px;white-space:nowrap;font-size:.84rem}
.existing-senses{display:flex;flex-wrap:wrap;gap:6px;margin:8px 0}
.existing-senses span{font-size:.78rem;padding:4px 7px;border-radius:6px;background:var(--surface-secondary,#8881)}
.curation-grid{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:10px;margin:12px 0}
.curation-grid label{display:grid;gap:6px;min-width:0;font-size:.85rem}
.curation-grid textarea{resize:vertical}
.curation-example{grid-column:1/-1}
.reference-line{font-size:.78rem;color:var(--muted,#777);overflow-wrap:anywhere;margin-top:6px}
.reference-line a{margin-left:8px}
.curation-footer{position:sticky;bottom:0;background:var(--surface,#fff);border-top:1px solid #8885;padding:12px 0;display:grid;gap:10px}
.curation-footer .row{justify-content:space-between;align-items:center;flex-wrap:wrap}
.error{color:#b42318}.success{color:#16804a}
@media(max-width:680px){.curation-controls,.curation-grid{grid-template-columns:1fr}.curation-example{grid-column:auto}.curation-metrics{grid-template-columns:repeat(2,minmax(0,1fr))}.curation-word-heading{flex-direction:column}}
</style>
