<script setup lang="ts">
import { computed, ref, watch, nextTick, onMounted, onBeforeUnmount } from 'vue';
import { draftCacheKey, decodeDraftCache, upsertDraft, restoreDraft, remainingAfterSave, selectedBankDrafts, countInvalidSelection, planDraftPaste, appendPastedDrafts, pasteHeadwords, mergePasteTargets, type LookupTarget, type DraftEntry } from './curation-drafts';
import { guessColumns, mapCurationFile, defaultMapping, type ColumnMapping } from './curation-file';
import { importQueueKey, importMaxRows, importBatchSize, createImportQueue, currentImportBatch, advanceImportQueue, decodeImportQueue, importReport, retryIssueRows, failedImportSheet, type ImportQueue } from './curation-import-queue';
import SenseExampleQueue from './SenseExampleQueue.vue';
import { planBatchSelection, batchPreviewCounts, stageDictionaryDrafts, reviewDrafts, curationReviewShortcut } from './curation-batch';
type Bank={id:string;name:string;words:unknown[]};
type Profile={headword:string;pos:string;cefr:string;sourceId:string;source:{title:string;version:string;sourceUrl:string;attribution:string}};
type ReferenceSense={id:string;meaning:string;cefr:string|null;source:string|null;evidence:string|null;reviewedAt:string|null;reviewed:boolean};
type ExistingSense={id:string;part:string;meaning:string;example:string;archivedAt:string|null};
type DictionaryCandidate={part:string;meaning:string;snapshotId:string;sourceLine:string};
type Candidate={dictionaryCandidates?:DictionaryCandidate[];word:{id:string;text:string;part:string;meaning:string;phonetic:string;example:string;mastery:string};profiles:Profile[];senses:ReferenceSense[];existingSenses:ExistingSense[]};
type CurationFilter='all'|'unbuilt'|'built'|'part'|'meaning'|'phonetic'|'example';
type Result={bankId:string;offset:number;limit:number;filter:CurationFilter;total:number;matchedTotal:number;wordsWithSenses:number;wordsWithoutSenses:number;activeSenses:number;missingSenseExamples:number;missing:{part:number;meaning:number;phonetic:number;example:number};items:Candidate[]};
type Draft={part:string;meaning:string;example:string;selected:boolean};
const props=defineProps<{banks:Bank[];currentBankId:string|null}>();
const emit=defineEmits<{saved:[]}>();
const expanded=ref(false),bankId=ref(props.currentBankId||props.banks[0]?.id||''),userPickedBank=ref(false);
const result=ref<Result|null>(null),drafts=ref<Record<string,Draft[]>>({});
const offset=ref(0),limit=50,query=ref(''),appliedQuery=ref('');
const loading=ref(false),saving=ref(false),error=ref(''),notice=ref('');
const filter=ref<CurationFilter>('all');
const filterOptions:{value:CurationFilter;label:string}[]=[{value:'all',label:'全部词条'},{value:'unbuilt',label:'待建卡（无有效个人义项）'},{value:'built',label:'已有有效个人义项'},{value:'part',label:'原词条缺词性'},{value:'meaning',label:'原词条缺释义'},{value:'phonetic',label:'原词条缺音标'},{value:'example',label:'原词条缺例句'}];
const batchLimit=100;
const pasteText=ref(''),pasteMessage=ref(''),pasteError=ref(''),pasteLoading=ref(false);
const pasteLookup=ref<{bankId:string;raw:string;items:LookupTarget[]}|null>(null);
let pasteVersion=0;
const fileBook=ref<{name:string;sheets:{name:string;rows:string[][]}[]}|null>(null),fileSheet=ref(0),fileHeader=ref(true),fileMapping=ref<ColumnMapping>({...defaultMapping}),fileError=ref(''),fileBusy=ref(false);
let fileVersion=0;
const importQueue=ref<ImportQueue|null>(null),queueLoaded=ref(false),queueError=ref(''),queueMessage=ref('');
let queueStorageRaw:string|null=null,queueStorageReadable=true;
try{queueStorageRaw=window.localStorage.getItem(importQueueKey);importQueue.value=decodeImportQueue(queueStorageRaw)}catch{queueStorageReadable=false;queueError.value='无法恢复本机导入队列，请保留原文件。'}
const queueForBank=computed(()=>importQueue.value?.bankId===bankId.value?importQueue.value:null);
const queueBatch=computed(()=>queueForBank.value?currentImportBatch(queueForBank.value):[]);
const queueReport=computed(()=>queueForBank.value?importReport(queueForBank.value):null);
const issueReason=ref(''),issuePage=ref(0),reportBusy=ref(false),reportError=ref('');
watch([bankId,importQueue],()=>{issueReason.value='';issuePage.value=0;reportError.value='';});
watch(issueReason,()=>{issuePage.value=0;});
const issueCount=computed(()=>queueForBank.value?.issues.filter(issue=>!issueReason.value||issue.reason===issueReason.value).length||0);
const visibleIssues=computed(()=>queueForBank.value?retryIssueRows(queueForBank.value,issueReason.value,issuePage.value*100):[]);
function downloadReport(){
 const report=queueReport.value;if(!report)return;
 const url=URL.createObjectURL(new Blob([JSON.stringify(report,null,2)],{type:'application/json'}));
 const link=document.createElement('a');link.href=url;link.download='lingolife-curation-report.json';document.body.appendChild(link);
 try{link.click()}finally{link.remove();window.setTimeout(()=>URL.revokeObjectURL(url),1000);}
}
async function downloadFailedRows(){
 const queue=queueForBank.value;if(!queue||!queue.issues.length||reportBusy.value)return;
 reportBusy.value=true;reportError.value='';
 try{
  const XLSX=await import('xlsx');
  const sheet=XLSX.utils.aoa_to_sheet(failedImportSheet(queue));
  const book=XLSX.utils.book_new();XLSX.utils.book_append_sheet(book,sheet,'待修正');
  XLSX.writeFile(book,'lingolife-curation-retry.xlsx');
 }catch(e){reportError.value=e instanceof Error?e.message:'导出失败'}finally{reportBusy.value=false}
}
function retryVisibleIssues(){
 if(!canLeavePage()||queueLoaded.value||pasteLoading.value||!visibleIssues.value.length)return;
 if(pasteText.value.trim()&&!window.confirm('替换当前未处理的粘贴内容？'))return;
 pasteText.value=visibleIssues.value.map(issue=>issue.raw).join('\n');
 pasteMessage.value='已载入 '+visibleIssues.value.length+' 条跳过数据，请修正后重新匹配。历史报告保持不变。';
}
const queueRaw=computed(()=>queueBatch.value.join('\n'));
const queueActive=computed(()=>queueLoaded.value&&!!queueBatch.value.length&&pasteText.value===queueRaw.value);
watch(bankId,()=>{if(queueLoaded.value){queueLoaded.value=false;pasteText.value='';}queueMessage.value='';},{flush:'sync'});
function checkpointQueue(next:ImportQueue|null){
 try{
  if(!queueStorageReadable||window.localStorage.getItem(importQueueKey)!==queueStorageRaw)throw Error('队列缓存不可用或已被其他页面更新，请刷新后重试');
  const raw=next?JSON.stringify(next):null;
  if(raw===null)window.localStorage.removeItem(importQueueKey);else window.localStorage.setItem(importQueueKey,raw);
  queueStorageRaw=raw;importQueue.value=next;queueError.value='';return true;
 }catch(e){queueError.value=e instanceof Error?e.message:'导入进度保存失败';return false}
}
function startFileQueue(){
 if(!canLeavePage()||fileBusy.value||!fileBook.value||pasteLoading.value||queueLoaded.value)return;
 try{
  if(importQueue.value&&(!window.confirm('替换已存在的导入队列？原队列处理记录将清除，已加入的草稿和正式义项保留。')))return;
  if(pasteText.value.trim()&&!window.confirm('创建新队列后清空当前未处理粘贴文本？'))return;
  const raw=mapCurationFile(fileRows.value,fileMapping.value,fileHeader.value,importMaxRows);
  const next=createImportQueue(bankId.value,fileBook.value.name+' · '+fileBook.value.sheets[fileSheet.value].name,raw);
  if(checkpointQueue(next)){pasteText.value='';queueMessage.value='已建立 '+Math.ceil(next.rows.length/importBatchSize)+' 个批次。';fileError.value='';}
 }catch(e){fileError.value=e instanceof Error?e.message:'建立导入队列失败'}
}
function loadQueueBatch(){
 if(!canLeavePage()||pasteLoading.value||!queueBatch.value.length)return;
 if(pasteText.value.trim()&&pasteText.value!==queueRaw.value&&!window.confirm('替换当前未处理的粘贴文本？'))return;
 queueLoaded.value=true;pasteText.value=queueRaw.value;queueMessage.value='';void lookupPaste();
}
function pauseQueue(){
 if(!canLeavePage()||!queueLoaded.value)return;
 queueLoaded.value=false;pasteText.value='';queueMessage.value='已暂停；可从当前批次继续。';
}
function clearQueue(){
 if(!canLeavePage()||pasteLoading.value||!window.confirm('清除导入队列及处理记录？已加入草稿和正式义项保留。'))return;
 if(checkpointQueue(null)){if(queueLoaded.value)pasteText.value='';queueLoaded.value=false;queueMessage.value='';}
}
function finishQueueBatch(plan:ReturnType<typeof planDraftPaste>){
 const current=queueForBank.value;
 if(!current||!queueActive.value)return;
 if(!storageReadable||unsynced){queueError.value='草稿未能持久化，队列未前进。请处理缓存问题后重新匹配本批。';invalidatePaste();return;}
 try{
  const next=advanceImportQueue(current,plan.rows.map(row=>row.line),plan.issues);
  if(!checkpointQueue(next)){invalidatePaste();return;}
  queueLoaded.value=false;pasteText.value='';
  queueMessage.value=next.cursor===next.rows.length?'全部批次已处理，可查看跳过记录；正式义项仍需确认保存。':'已处理 '+next.cursor+' / '+next.rows.length+' 行，可匹配下一批。';
 }catch(e){queueError.value=e instanceof Error?e.message:'更新队列失败';invalidatePaste();}
}
function finishRejectedBatch(){
 if(!canLeavePage()||pasteLoading.value||!queueActive.value||!pasteReady.value||pastePlan.value.rows.length||!pastePlan.value.issues.length)return;
 finishQueueBatch(pastePlan.value);
}
const fileRows=computed(()=>fileBook.value?.sheets[fileSheet.value]?.rows||[]);
const fileColumns=computed(()=>Array.from({length:Math.min(100,fileRows.value.reduce((n,row)=>Math.max(n,row.length),0))},(_,i)=>({index:i,label:'第 '+(i+1)+' 列'+(fileHeader.value&&fileRows.value[0]?.[i]?' · '+fileRows.value[0][i].slice(0,80):'')})));
const fileFields:{key:keyof ColumnMapping;label:string;optional?:boolean}[]=[{key:'word',label:'单词'},{key:'part',label:'词性'},{key:'meaning',label:'释义'},{key:'example',label:'例句',optional:true}];
watch([fileSheet,fileHeader],()=>{fileMapping.value=fileHeader.value?guessColumns(fileRows.value[0]||[]):{...defaultMapping,example:fileColumns.value.length>3?3:-1};fileError.value=''});
async function chooseFile(event:Event){
 const input=event.target as HTMLInputElement,file=input.files?.[0];input.value='';
 if(!file||!canLeavePage())return;
 const version=++fileVersion;fileBusy.value=true;fileError.value='';
 try{
  if(!/\.(csv|xlsx)$/i.test(file.name)||file.size>2*1024*1024)throw Error('请选择不超过 2 MiB 的 CSV / XLSX 文件');
  const XLSX=await import('xlsx');
  const isCsv=/\.csv$/i.test(file.name);
  const content=isCsv?new TextDecoder('utf-8',{fatal:true}).decode(await file.arrayBuffer()):await file.arrayBuffer();
  const book=XLSX.read(content,{type:isCsv?'string':'array',raw:true,cellFormula:false,sheetRows:0});
  if(!book.SheetNames.length||book.SheetNames.length>20)throw Error('工作表数量须在 1–20 之间');
  const sheets=book.SheetNames.map(name=>{
   const sheet=book.Sheets[name],range=sheet['!ref']?XLSX.utils.decode_range(sheet['!ref']):null;
   if(range&&(range.e.r-range.s.r+1>5000||range.e.c-range.s.c+1>100))throw Error('单工作表最多 5000 行、100 列');
   const data=XLSX.utils.sheet_to_json<string[]>(sheet,{header:1,raw:false,defval:'',blankrows:true});
   return {name,rows:data.map(row=>row.map(cell=>String(cell??'')))};
  });
  if(version!==fileVersion)return;
  fileBook.value={name:file.name,sheets};fileSheet.value=0;fileHeader.value=true;fileMapping.value=guessColumns(sheets[0].rows[0]||[]);
 }catch(e){if(version===fileVersion)fileError.value=e instanceof Error?e.message:'文件解析失败'}finally{if(version===fileVersion)fileBusy.value=false}
}
function transferFile(){
 if(!canLeavePage()||fileBusy.value||!fileBook.value||queueLoaded.value)return;
 try{
  const text=mapCurationFile(fileRows.value,fileMapping.value,fileHeader.value,batchLimit);
  if(pasteText.value.trim()&&!window.confirm('替换粘贴区尚未处理的文本？已加入草稿的数据保留。'))return;
  pasteText.value=text;fileError.value='';pasteMessage.value='已映射文件数据，请点击匹配整个词库。';
 }catch(e){fileError.value=e instanceof Error?e.message:'字段映射失败'}
}

function invalidatePaste(){pasteVersion++;pasteLookup.value=null;pasteLoading.value=false;pasteError.value='';}
watch([pasteText,bankId],invalidatePaste,{flush:'sync'});
const reviewOpen=ref(false),reviewPanel=ref<HTMLElement|null>(null),skipped=ref<string[]>([]),exampleQueueOpen=ref(false);
const reviewKey=(row:{wordId:string;index:number;draft:Draft})=>JSON.stringify([row.wordId,row.index,row.draft.part,row.draft.meaning,row.draft.example]);
const previewOpen=ref(false),previewHeading=ref<HTMLElement|null>(null),savedBank=ref('');
type QualityReport={rows:{index:number;wordId:string;issues:{code:string;message:string}[]}[];summary:{checked:number;flagged:number;existing:number;nearDuplicate:number;glossGroup:number;missingExample:number;exampleFormat:number}};
const quality=ref<QualityReport|null>(null),qualityBusy=ref(false),qualityError=ref(''),qualityAccepted=ref(false);
let qualityVersion=0;
function resetQuality(){qualityVersion++;quality.value=null;qualityBusy.value=false;qualityError.value='';qualityAccepted.value=false}
const cachedDrafts=ref<DraftEntry[]>([]),storageWarning=ref(''),renameWarning=ref('');
const bankDrafts=computed(()=>cachedDrafts.value.filter(entry=>entry.bankId===bankId.value));
const baseline=new Map<string,string>();
let loadVersion=0,hydrating=false,storageReadable=true,unsynced=false;
try{cachedDrafts.value=decodeDraftCache(window.localStorage.getItem(draftCacheKey))}catch{storageReadable=false;storageWarning.value='无法读取本机草稿缓存，当前修改仅保留在此工作台内存中。'}
function persistDraft(entry:DraftEntry){
  cachedDrafts.value=upsertDraft(cachedDrafts.value,entry);
  if(!storageReadable){unsynced=true;return}
  try{
    // Merge the changed entry with the current browser cache to preserve unrelated changes.
    const latest=decodeDraftCache(window.localStorage.getItem(draftCacheKey));
    const next=upsertDraft(latest,entry);
    window.localStorage.setItem(draftCacheKey,JSON.stringify(next));
    cachedDrafts.value=next;storageWarning.value='';unsynced=false;
  }catch{unsynced=true;storageWarning.value='本机草稿写入失败，当前修改仅保留在工作台内存中，请先保存正式义项或避免关闭页面。';storageReadable=false}
}
function guardUnload(event:BeforeUnloadEvent){if(unsynced){event.preventDefault();event.returnValue=''}}
onMounted(()=>window.addEventListener('beforeunload',guardUnload));
onBeforeUnmount(()=>window.removeEventListener('beforeunload',guardUnload));
function clearPage(){invalidatePaste();pasteMessage.value='';resetQuality();hydrating=true;reviewOpen.value=false;skipped.value=[];previewOpen.value=false;result.value=null;drafts.value={};baseline.clear();renameWarning.value='';hydrating=false}
function canLeavePage(){return !loading.value&&!saving.value&&!exampleQueueOpen.value}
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
const pasteHeads=computed(()=>pasteHeadwords(pasteText.value,batchLimit));
const pasteReady=computed(()=>pasteLookup.value?.bankId===bankId.value&&pasteLookup.value.raw===pasteText.value);
const pasteTargets=computed(()=>mergePasteTargets(pasteReady.value?(pasteLookup.value?.items||[]):[],cachedDrafts.value,bankId.value,(result.value?.items||[]).map(item=>({wordId:item.word.id,text:item.word.text,drafts:drafts.value[item.word.id]||[],existing:item.existingSenses}))));
const pastePlan=computed(()=>planDraftPaste(pasteText.value,pasteTargets.value,batchLimit));
async function lookupPaste(){
  if(loading.value||saving.value||exampleQueueOpen.value||pasteLoading.value||!bankId.value||pastePlan.value.overflow)return;
  invalidatePaste();
  const version=pasteVersion,requestedBank=bankId.value,raw=pasteText.value;
  pasteLoading.value=true;
  try{
    const words=pasteHeadwords(raw,batchLimit);
    const response=words.length?await request<{bankId:string;items:LookupTarget[]}>('/banks/'+encodeURIComponent(requestedBank)+'/sense-curation/lookup',{method:'POST',body:JSON.stringify({words})}):{bankId:requestedBank,items:[]};
    if(version!==pasteVersion||requestedBank!==bankId.value||raw!==pasteText.value)return;
    if(response.bankId!==requestedBank)throw new Error('词库匹配响应不一致');
    pasteLookup.value={bankId:requestedBank,raw,items:response.items};
  }catch(e){if(version===pasteVersion)pasteError.value=e instanceof Error?e.message:'匹配失败'}finally{if(version===pasteVersion)pasteLoading.value=false}
}
function applyPastedDrafts(selectImported=false){
  if(loading.value||saving.value||exampleQueueOpen.value||pasteLoading.value||!pasteReady.value||result.value?.bankId!==bankId.value)return;
  const plan=pastePlan.value;if(plan.overflow||!plan.rows.length)return;
  if(selectImported&&selectedItems.value.length+plan.rows.length>batchLimit)return;
  const grouped=new Map<string,Draft[]>();
  for(const row of plan.rows){const group=grouped.get(row.wordId)||[];group.push(row.draft);grouped.set(row.wordId,group)}
  const next={...drafts.value};
  const targets=new Map(pasteTargets.value.map(target=>[target.wordId,target]));
  // A page may have become stale after a rename. Reload before using its old word identity.
  if((result.value?.items||[]).some(item=>grouped.has(item.word.id)&&targets.get(item.word.id)?.text!==item.word.text)){
    pasteError.value='当前页词条已改名，请刷新页面并重新匹配。';return;
  }
  for(const [wordId,rows] of grouped){
    const target=targets.get(wordId)!;
    const merged=appendPastedDrafts(target.drafts,rows);
    if(selectImported)for(const draft of merged.slice(-rows.length))draft.selected=true;
    if(Object.prototype.hasOwnProperty.call(next,wordId))next[wordId]=merged;
    persistDraft({bankId:bankId.value,wordId,text:target.text,drafts:merged});
    if(Object.prototype.hasOwnProperty.call(next,wordId))baseline.set(wordId,JSON.stringify(merged));
  }
  hydrating=true;drafts.value=next;hydrating=false;closePreview();
  pasteMessage.value='已加入 '+plan.rows.length+' 条'+(selectImported?'已勾选':'未勾选')+'草稿，跳过 '+plan.issues.length+' 行。正式义项仍需保存预览确认。';
  if(queueActive.value){finishQueueBatch(plan);return;}
  const rejected=new Set(plan.issues.map(issue=>issue.line));
  pasteText.value=pasteText.value.split(/\r\n|\n|\r/u).filter((_,i)=>rejected.has(i+1)).join('\n');
}
const selectedItems=computed(()=>selectedBankDrafts(cachedDrafts.value,bankId.value));
const pageSelected=computed(()=>Object.values(drafts.value).reduce((n,rows)=>n+rows.filter(d=>d.selected).length,0));
const invalidCount=computed(()=>countInvalidSelection(selectedItems.value)+(result.value?.items.reduce((count,item)=>(drafts.value[item.word.id]||[]).reduce((n,d,index)=>n+(d.selected&&item.existingSenses.some(s=>s.part.trim()===d.part.trim()&&s.meaning.trim()===d.meaning.trim())?1:0),count),0)||0));
const selectable=computed(()=>planBatchSelection((result.value?.items||[]).map(item=>({wordId:item.word.id,drafts:drafts.value[item.word.id]||[],existing:item.existingSenses})),Math.max(0,batchLimit-selectedItems.value.length+pageSelected.value)));
const reviewRows=computed(()=>reviewDrafts((result.value?.items||[]).map(item=>({wordId:item.word.id,drafts:drafts.value[item.word.id]||[],existing:item.existingSenses}))));
const reviewRemaining=computed(()=>reviewRows.value.filter(row=>!skipped.value.includes(reviewKey(row))));
const activeReview=computed(()=>reviewRemaining.value[0]??null);
const reviewWord=computed(()=>result.value?.items.find(item=>item.word.id===activeReview.value?.wordId));
const previewCounts=computed(()=>batchPreviewCounts(selectedItems.value));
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
function openCachedDraft(entry:DraftEntry){if(!canLeavePage())return;filter.value='all';query.value=entry.text;appliedQuery.value=entry.text;offset.value=0;void load()}
function discardCachedDraft(entry:DraftEntry){
  if(!canLeavePage()||!window.confirm('清除 '+entry.text+' 的本机建卡草稿？已写入数据库的义项会保留。'))return;
  persistDraft({...entry,drafts:[]});
  if(result.value?.items.some(item=>item.word.id===entry.wordId))void load();
}
function stageDictionary(item:Candidate,candidates=item.dictionaryCandidates||[]){if(!canLeavePage())return 0;const next=stageDictionaryDrafts(drafts.value[item.word.id]||[],item.existingSenses,candidates);if(next.added)drafts.value[item.word.id]=next.drafts;return next.added}
function stagePageDictionary(){if(!canLeavePage())return;const added=(result.value?.items||[]).reduce((n,item)=>n+stageDictionary(item),0);notice.value='已加入 '+added+' 条待审核词典草稿（未勾选、未写入数据库）。';savedBank.value=''}
function addDraft(item:Candidate){drafts.value[item.word.id].push({part:'',meaning:'',example:'',selected:false})}
function removeDraft(item:Candidate,index:number){if(drafts.value[item.word.id].length>1)drafts.value[item.word.id].splice(index,1)}
async function save(){
  if(!previewOpen.value||!canConfirm.value)return;
  saving.value=true;error.value='';notice.value='';
  try{
    const submittedBank=bankId.value,submitted=selectedItems.value,entries=bankDrafts.value.filter(e=>e.drafts.some(d=>d.selected));
    const saved=await request<{created:number;duplicates:number;updatedWords:number}>('/banks/'+encodeURIComponent(submittedBank)+'/sense-curation',{method:'POST',body:JSON.stringify({items:submitted})});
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
      <button type="button" class="quiet" :aria-expanded="expanded" :disabled="loading||saving||exampleQueueOpen" @click="toggle">{{expanded?'收起工作台':'打开工作台'}}</button>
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
      <SenseExampleQueue v-if="bankId" :key="bankId" :bank-id="bankId" @saved="load(true)" @open-change="exampleQueueOpen=$event"/>
      <p v-if="exampleQueueOpen" class="sub">请完成或收起例句维护队列后继续建卡。</p>
      <p class="sub">每条义项单独选择词性和释义。来源词表的词性与共享词典的释义各自展示，系统保留它们的来源关系；你确认组合后才写入个人义项。审核状态和来源资料不会自动继承为个人审核结论。</p>
      <p v-if="storageWarning" class="error" role="alert">{{storageWarning}}</p>
      <p v-if="renameWarning" class="sub" role="status">{{renameWarning}}</p>
      <details class="curation-cache"><summary>本机未保存草稿（{{bankDrafts.length}} 个词条）</summary><p class="sub">当前词库的编辑和勾选自动保存在此浏览器。可跨页、搜索和刷新恢复；正式义项仍需确认写入数据库。</p><div v-if="!bankDrafts.length" class="sub">暂无缓存草稿。</div><div v-for="entry in bankDrafts" :key="entry.wordId" class="row curation-cache-row"><span><strong>{{entry.text}}</strong> · {{entry.drafts.length}} 条草稿</span><button type="button" class="quiet" :disabled="loading||saving" @click="openCachedDraft(entry)">搜索定位</button><button type="button" class="quiet" :disabled="loading||saving" @click="discardCachedDraft(entry)">清除草稿</button></div></details>
      <p v-if="error" class="error" role="alert">{{error}}</p>
      <p v-if="notice" class="success" role="status">{{notice}}</p><div v-if="notice&&savedBank===bankId" class="row"><RouterLink :to="{name:'practice',query:{kind:'quiz',limit:'10',bank:savedBank,mode:'meaning'}}">进入该词库义项练习</RouterLink><RouterLink :to="{name:'practice',query:{kind:'review',limit:'10',bank:savedBank}}">进入该词库义项复习</RouterLink></div>
      <p v-if="loading" class="sub" aria-live="polite">正在读取词库资料…</p>
      <p v-if="result" class="sub" aria-live="polite">当前队列：{{filterOptions.find(option=>option.value===filter)?.label}} · 匹配 {{result.matchedTotal}} / {{result.total}} 词。原词条资料与个人义项分别维护，原词条释义、音标和例句可在全量词汇列表中编辑。</p>
      <div v-if="result&&!loading&&!result.items.length" class="empty">当前筛选范围没有待整理词条。</div>
      <div v-if="result?.items.length" class="row curation-batch-actions"><button type="button" class="quiet" :disabled="loading||saving||exampleQueueOpen||!reviewRows.length" @click="startReview">逐条快捷审核（{{reviewRows.length}}）</button><button type="button" class="quiet" :disabled="loading||saving||!result.items.some(i=>i.dictionaryCandidates?.length)" @click="stagePageDictionary">本页词典候选加入草稿</button><button type="button" class="quiet" :disabled="loading||saving||!selectable.length" @click="selectComplete">选中本页可用草稿（{{selectable.length}}）</button><button type="button" class="quiet" :disabled="loading||saving||!selectedItems.length" @click="clearSelection">取消本页选择</button><span class="sub">仅检查字段和重复记录；词性与释义是否对应仍需核对。</span></div>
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
      <details v-if="result" class="curation-cache curation-paste">
        <summary>粘贴批量义项草稿</summary>
        <p class="sub">从表格复制最多 100 行，无表头；每行按 Tab 分隔：单词、词性、具体释义、可选例句。匹配当前整个词库的精确词头，无需逐页搜索；同词可提供多行。已有草稿保留，重复或无效行跳过。可先加入草稿，或在核对预览后加入并勾选。</p>
        <div class="curation-file">
          <label>导入 CSV / XLSX（本机解析）<input type="file" accept=".csv,.xlsx" :disabled="loading||saving||exampleQueueOpen||fileBusy" @change="chooseFile"></label>
          <p v-if="fileBusy" class="sub">读取文件…</p><p v-if="fileError" class="error" role="alert">{{fileError}}</p>
          <template v-if="fileBook">
            <p class="sub">{{fileBook.name}} · {{fileRows.length}} 行（含表头与空行）</p>
            <label>工作表<select v-model.number="fileSheet" :disabled="fileBusy||saving"><option v-for="(sheet,index) in fileBook.sheets" :key="index" :value="index">{{sheet.name}}</option></select></label>
            <label><span><input v-model="fileHeader" type="checkbox" :disabled="fileBusy||saving"> 第一行为表头</span></label>
            <div class="curation-grid"><label v-for="field in fileFields" :key="field.key">{{field.label}}<select v-model.number="fileMapping[field.key]" :disabled="fileBusy||saving"><option :value="-1">{{field.optional?'不导入':'请选择列'}}</option><option v-for="column in fileColumns" :key="column.index" :value="column.index">{{column.label}}</option></select></label></div>
            <button type="button" class="quiet" :disabled="loading||saving||exampleQueueOpen||fileBusy||queueLoaded" @click="transferFile">映射单批（≤100行）</button><button type="button" class="quiet" :disabled="loading||saving||exampleQueueOpen||fileBusy||pasteLoading||queueLoaded" @click="startFileQueue">建立分批导入队列</button>
          </template>
          <p class="sub">支持 UTF-8 CSV、XLSX；最多 2 MiB，单工作表最多 5000 行。队列自动按每批 100 条拆分，原文件留在浏览器。</p>
        </div>
        <section v-if="importQueue||queueError" class="curation-preview" aria-label="分批导入队列">
          <h3>分批导入队列</h3>
          <p v-if="queueError" class="error" role="alert">{{queueError}}</p>
          <template v-if="queueForBank">
            <p><strong>{{queueForBank.name}}</strong> · 已处理 {{queueForBank.cursor}} / {{queueForBank.rows.length}} 行</p>
            <progress :value="queueForBank.cursor" :max="queueForBank.rows.length"></progress>
            <p class="sub">已加入草稿 {{queueForBank.staged}} 条 · 跳过 {{queueForBank.issues.length}} 行 · 剩余 {{queueForBank.rows.length-queueForBank.cursor}} 行。加入草稿不代表已入库或已掌握。</p>
            <div class="row">
              <button type="button" :disabled="loading||saving||exampleQueueOpen||pasteLoading||!queueBatch.length" @click="loadQueueBatch">{{queueLoaded?'重新匹配当前批':'匹配下一批（'+queueBatch.length+' 行）'}}</button>
              <button type="button" class="quiet" :disabled="loading||saving||exampleQueueOpen||!queueLoaded" @click="pauseQueue">暂停队列</button>
              <button type="button" class="quiet" :disabled="loading||saving||exampleQueueOpen||pasteLoading" @click="clearQueue">清除队列</button>
            </div>
            <div class="row"><button type="button" class="quiet" @click="downloadReport">导出完整处理报告 JSON</button><button type="button" class="quiet" :disabled="reportBusy||!queueForBank.issues.length" @click="downloadFailedRows">{{reportBusy?'导出中…':'导出跳过行 XLSX'}}</button></div>
            <p v-if="reportError" class="error" role="alert">{{reportError}}</p>
            <details v-if="queueForBank.issues.length">
              <summary>跳过记录（{{queueForBank.issues.length}}）</summary>
              <div class="curation-grid">
                <label>跳过原因<select v-model="issueReason"><option value="">全部原因（{{queueForBank.issues.length}}）</option><option v-for="group in queueReport?.reasons||[]" :key="group.reason" :value="group.reason">{{group.reason}}（{{group.count}}）</option></select></label>
                <div class="row"><button type="button" class="quiet" :disabled="issuePage===0" @click="issuePage--">上一组</button><span class="sub">{{issuePage+1}} / {{Math.max(1,Math.ceil(issueCount/100))}}</span><button type="button" class="quiet" :disabled="(issuePage+1)*100>=issueCount" @click="issuePage++">下一组</button></div>
              </div>
              <div class="curation-preview-list"><div v-for="issue in visibleIssues" :key="issue.row" class="curation-preview-row"><strong>数据行 {{issue.row}} · {{issue.reason}}</strong><span>{{issue.raw}}</span></div></div>
              <button type="button" class="quiet" :disabled="loading||saving||exampleQueueOpen||queueLoaded||pasteLoading||!visibleIssues.length" @click="retryVisibleIssues">载入本组跳过行进行修正</button>
              <p class="sub">每组最多 100 行，可在粘贴区修正后重新匹配。原队列报告保留历史结果；也可在 Excel 中修改导出的表格后建立新队列。</p>
            </details>
            <p v-if="queueMessage" class="success" role="status">{{queueMessage}}</p>
          </template>
          <p v-else-if="importQueue" class="sub">已有其他词库的导入队列，请切换至对应词库继续，或明确创建新队列替换。</p>
        </section>
        <label>粘贴内容<textarea v-model="pasteText" :disabled="loading||saving||exampleQueueOpen||queueLoaded" rows="5" maxlength="650000" placeholder="book&#9;n.&#9;书&#9;I borrowed a book."></textarea></label>
        <p v-if="pastePlan.overflow" class="error" role="alert">最多 100 个非空数据行，请拆分后重试。</p>
        <p v-if="pasteError" class="error" role="alert">{{pasteError}}</p>
        <div class="row"><button type="button" class="quiet" :disabled="loading||saving||exampleQueueOpen||pasteLoading||!pasteText.trim()||pastePlan.overflow" @click="lookupPaste">{{pasteLoading?'正在匹配…':'匹配整个词库'}}</button><span v-if="pasteReady" class="sub">匹配 {{pasteHeads.length}} 个不同输入词头</span></div>
        <template v-if="pasteReady&&!pastePlan.overflow&&pasteText.trim()">
          <p class="sub" aria-live="polite">可加入 {{pastePlan.rows.length}} 条 · 待修正或重复 {{pastePlan.issues.length}} 行</p>
          <div v-if="pastePlan.rows.length||pastePlan.issues.length" class="curation-preview-list">
            <div v-for="row in pastePlan.rows" :key="'ok-'+row.line" class="curation-preview-row"><strong>第 {{row.line}} 行 · {{row.word}} · {{row.draft.part}}</strong><span>{{row.draft.meaning}}</span><span class="sub">{{row.draft.example||'待补例句'}}</span></div>
            <div v-for="issue in pastePlan.issues" :key="'issue-'+issue.line" class="curation-preview-row"><strong>第 {{issue.line}} 行 · {{issue.word||'空词头'}}</strong><span class="sub">{{issue.reason}}</span></div>
          </div>
        </template>
        <div class="row"><button type="button" :disabled="loading||saving||exampleQueueOpen||pasteLoading||!pasteReady||pastePlan.overflow||!pastePlan.rows.length" @click="applyPastedDrafts(false)">加入可用草稿</button><button type="button" class="quiet" :disabled="loading||saving||exampleQueueOpen||pasteLoading||!pasteReady||pastePlan.overflow||!pastePlan.rows.length||selectedItems.length+pastePlan.rows.length>batchLimit" @click="applyPastedDrafts(true)">加入并勾选（待保存）</button><button v-if="queueActive&&pasteReady&&!pastePlan.rows.length&&pastePlan.issues.length" type="button" class="quiet" :disabled="loading||saving||exampleQueueOpen||pasteLoading" @click="finishRejectedBatch">记录跳过项并继续</button><button type="button" class="quiet"  :disabled="loading||saving||exampleQueueOpen||queueLoaded||!pasteText" @click="pasteText='';pasteMessage=''">清空粘贴区</button></div>
        <p v-if="pasteMessage" class="success" role="status">{{pasteMessage}}</p>
      </details>
      <fieldset class="curation-fields" :disabled="loading||saving||exampleQueueOpen">
      <article v-for="item in result?.items||[]" :key="item.word.id" class="curation-word">
        <div class="curation-word-heading">
          <div><strong>{{item.word.text}}</strong><span class="sub"> · {{item.existingSenses.filter(s=>!s.archivedAt).length}} 条有效个人义项</span><p class="sub">{{item.word.part||'待补词性'}} · {{item.word.meaning||'待补释义'}} · {{item.word.phonetic||'待补音标'}}</p></div>
          <button type="button" class="quiet" :disabled="saving" @click="addDraft(item)">＋ 增加一个义项</button>
        </div>
        <div v-if="item.existingSenses.length" class="existing-senses">
          <span v-for="sense in item.existingSenses" :key="sense.id">{{sense.part}} {{sense.meaning}}{{sense.archivedAt?'（已归档）':''}}</span>
        </div>
        <details v-if="item.dictionaryCandidates?.length" class="curation-cache"><summary>ECDICT 词性释义候选（{{item.dictionaryCandidates.length}}）</summary><p class="sub">按词典原始行的明确词性标注提取，保留该行释义组合。请审核后再勾选保存。</p><div v-for="(candidate,i) in item.dictionaryCandidates" :key="i" class="row curation-cache-row"><span><strong>{{candidate.part}}</strong> {{candidate.meaning}}<small class="sub"> · 快照 {{candidate.snapshotId.slice(-12)}}</small></span><button type="button" class="quiet" @click="stageDictionary(item,[candidate])">加入草稿</button></div><a href="https://github.com/skywind3000/ECDICT" target="_blank" rel="noopener noreferrer">ECDICT 来源</a><button type="button" class="quiet" @click="stageDictionary(item)">加入本词全部候选</button></details>
        <div v-for="(draft,index) in drafts[item.word.id]" :key="index" class="curation-draft">
          <div class="curation-draft-heading"><strong>个人义项 {{index+1}}</strong><div class="row"><label class="curation-check"><input v-model="draft.selected" type="checkbox" :disabled="!draft.selected&&isDuplicate(item,draft,index)">加入本次批量保存</label><button v-if="drafts[item.word.id].length>1" type="button" class="quiet" :disabled="saving" @click="removeDraft(item,index)">移除此草稿</button></div></div>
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
        </section>
        <div class="curation-preview-list"><article v-for="(item,index) in selectedItems" :key="index" class="curation-preview-row"><strong>{{item.expectedText}} · {{item.part}}</strong><span>{{item.meaning}}</span><span class="sub">{{item.example||'待补例句'}}</span><span v-for="issue in quality?.rows[index]?.issues||[]" :key="issue.code" class="sub">{{issue.message}}</span></article></div>
        <label v-if="quality?.summary.flagged" class="curation-check"><input v-model="qualityAccepted" type="checkbox" :disabled="saving">已核对提示，确认按当前草稿提交</label>
        <div class="row"><button type="button" class="quiet" :disabled="saving" @click="closePreview">返回修改</button><button type="button" :disabled="!canConfirm" @click="save">{{saving?'正在保存…':'确认写入数据库'}}</button></div>
      </section>
    </template>
  </section>
</template>

<style scoped>
.curation-panel{min-width:0}
.curation-fields{border:0;padding:0;margin:0;min-width:0}
.curation-batch-actions{flex-wrap:wrap;margin:12px 0}
.curation-cache{margin:12px 0;padding:12px;border:1px solid #8884;border-radius:8px}
.curation-paste label{display:grid;gap:6px;font-size:.85rem}
.curation-paste textarea{width:100%;box-sizing:border-box;min-width:0;padding:8px;font:inherit;color:inherit;background:var(--surface,#fff);border:1px solid #8885;border-radius:8px;resize:vertical}
.curation-paste .row{flex-wrap:wrap}
.curation-file{padding:10px 0;border-bottom:1px solid #8884;margin-bottom:10px}
.curation-file select{max-width:100%;min-width:0}
.curation-cache summary{cursor:pointer;font-weight:600}
.curation-cache-row{flex-wrap:wrap;align-items:center;margin:8px 0}
.curation-cache-row span{flex:1;min-width:100px;overflow-wrap:anywhere}
.curation-preview{border:1px solid #8884;border-radius:10px;padding:14px;margin-top:14px;min-width:0}
.quick-review:focus-visible{outline:2px solid #5268d8;outline-offset:3px}.quick-review .row{justify-content:flex-start;align-items:center}.quick-review h3{margin:12px 0 6px}.quality-report{padding:12px;border:1px solid #8884;border-radius:8px;margin-top:12px;overflow-wrap:anywhere}.curation-preview-list{max-height:340px;overflow:auto;margin:12px 0}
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
