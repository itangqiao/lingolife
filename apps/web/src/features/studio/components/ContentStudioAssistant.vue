<script setup lang="ts">
import { computed, nextTick, ref, watch } from 'vue';
import StudioCardHandoff from '../production/components/StudioCardHandoff.vue';
import StudioCardGrid from '../production/components/StudioCardGrid.vue';
import StudioLibraryBackup from '../catalog/components/StudioLibraryBackup.vue';
import StudioCandidateReview from './StudioCandidateReview.vue';
import StudioReadingEditor from '../reading/components/StudioReadingEditor.vue';
import StudioReadingDiscovery from '../reading/components/StudioReadingDiscovery.vue';
import StudioExerciseEditor from '../interactive/components/StudioExerciseEditor.vue';
import StudioExerciseRevisions from '../interactive/components/StudioExerciseRevisions.vue';
import {applySeriesImageBatch,type SeriesImageBatch} from '../media/model/studio-series-image-apply';
import StudioBatchProduction from '../production/components/StudioBatchProduction.vue';
import StudioTargetPlanner from '../production/components/StudioTargetPlanner.vue';
import StudioReadingFeedback from '../reading/components/StudioReadingFeedback.vue';
import {archiveBatchResult,prepareHistoricalCardReview,type BatchResult} from '../production/model/studio-batch-archive';
import { shouldSendOnEnter, chatRequestId } from '../../immersion/model/chat-compose';
import { studioLibraryKey, emptyStudioLibrary, decodeStudioLibrary, encodeStudioLibrary, upsertStudioSession, upsertStudioAsset, filterStudioLibrary, studioSessionTitle, sessionContentKey, type CreationSession, type CreationAsset, type CreationMode, type CreationLevel } from '../catalog/model/studio-library';
import type { ProductionBrief } from '../production/model/studio-production-brief';
type Mode='cards'|'reading'|'exercise'|'story';
type Level='A1'|'A2'|'B1'|'B2'|'C1'|'C2';
type Turn={role:'user'|'assistant';content:string};
const props=defineProps<{disabled:boolean;banks:{id:string;name:string}[];currentBankId:string|null;productionBrief?:ProductionBrief|null}>();
const emit=defineEmits<{busy:[value:boolean];dirty:[value:boolean];navigate:[tab:'edit'|'banks'];cards:[bankId:string,count:number];refreshBanks:[]}>();
const modes:{value:Mode;label:string;prompt:string}[]=[
 {value:'cards',label:'词卡',prompt:'生成 20 条职场高频词汇和搭配，每条包含词性、中文释义及自然例句。'},
 {value:'reading',label:'阅读',prompt:'创作一篇完整的日常职场故事，附主旨题、信息定位题和参考答案。'},
 {value:'exercise',label:'练习',prompt:'设计一组高频搭配识别练习，附答案和简短解释。'},
 {value:'story',label:'故事策划',prompt:'策划一个连续三章的生活故事，保持人物和情节连贯。'}
];
const provider=ref<'codex'|'api'>('codex'),mode=ref<Mode>('cards'),level=ref<Level>('B1');
const turns=ref<Turn[]>([]),draft=ref(''),pending=ref(''),busy=ref(false),error=ref(''),copied=ref(''),list=ref<HTMLElement|null>(null),input=ref<HTMLTextAreaElement|null>(null);
const handoff=ref<string|null>(null),handoffBank=ref<string|null>(null),handoffBusy=ref(false),backupBusy=ref(false),batchBusy=ref(false),targetBusy=ref(false);
const workspaceView=ref<'compose'|'batch'|'library'>('compose');
const workspaceTabs=[{id:'compose',label:'单次创作'},{id:'batch',label:'批量生产'},{id:'library',label:'创作资料库'}] as const;
const library=ref(emptyStudioLibrary()),libraryError=ref(''),libraryNotice=ref(''),libraryQuery=ref(''),libraryMode=ref<CreationMode|'all'>('all'),libraryLevel=ref<CreationLevel|'all'>('all'),libraryView=ref<'sessions'|'assets'>('sessions');
const currentSessionId=ref<string|null>(null),sourceSessionKey=ref<string|null>(null),editingAsset=ref<CreationAsset|null>(null),assetSnapshot=ref(''),structuredFormDirty=ref(false);
let libraryRaw:string|null=null;
const libraryReadable=ref(true),catalogCacheWarning=ref('');
try{libraryRaw=window.localStorage.getItem(studioLibraryKey);library.value=decodeStudioLibrary(libraryRaw)}catch(e){libraryReadable.value=false;libraryError.value=e instanceof Error?e.message:'创作资料库无法读取'}
const filteredLibrary=computed(()=>filterStudioLibrary(library.value,libraryQuery.value,libraryMode.value,libraryLevel.value));
const candidateSequence=ref<string[]>([]);
const candidateIndex=computed(()=>candidateSequence.value.indexOf(editingAsset.value?.id??''));
function adjacentCandidate(step:number){const index=candidateIndex.value;if(index<0)return null;return library.value.assets.find(a=>a.id===candidateSequence.value[index+step])??null}
const previousCandidate=computed(()=>adjacentCandidate(-1)),nextCandidate=computed(()=>adjacentCandidate(1));
const modeLabel=(value:Mode)=>modes.find(m=>m.value===value)?.label||value;
const currentContent=()=>({mode:mode.value,level:level.value,provider:provider.value,turns:turns.value.map(t=>({...t})),draft:draft.value});
const sessionDiverged=computed(()=>{if(!currentSessionId.value)return false;const saved=library.value.sessions.find(s=>s.id===currentSessionId.value);return !saved||sessionContentKey(saved)!==sourceSessionKey.value});
function canBackupLibrary(){try{return libraryReadable.value&&window.localStorage.getItem(studioLibraryKey)===libraryRaw}catch{return false}}
const sessionSaved=computed(()=>{const saved=library.value.sessions.find(s=>s.id===currentSessionId.value);return !!saved&&sessionContentKey(saved)===sessionContentKey(currentContent())});
const readingEditor=ref<InstanceType<typeof StudioReadingEditor>|null>(null);
const focusShell=ref<HTMLElement|null>(null);
const readingFocus=computed(()=>workspaceView.value==='library'&&editingAsset.value?.mode==='reading');
watch([readingFocus,focusShell],([focused,el])=>{
 if(!(el instanceof HTMLDialogElement))return;
 if(focused&&!el.open)el.showModal();
 else if(!focused&&el.open)el.close();
},{flush:'post'});
const canSaveFocused=computed(()=>!!editingAsset.value&&!!editingAsset.value.title.trim()&&!locked.value&&assetDirty.value&&(structuredFormDirty.value?!!readingEditor.value?.canSave:!!editingAsset.value.content.trim()));
function saveFocusedReading(){if(!canSaveFocused.value)return;if(structuredFormDirty.value)readingEditor.value?.saveRevision();else saveAsset()}
const assetDirty=computed(()=>!!editingAsset.value&&(JSON.stringify(editingAsset.value)!==assetSnapshot.value||structuredFormDirty.value));
watch(()=>editingAsset.value?.id,()=>{structuredFormDirty.value=false},{flush:'sync'});
function reloadLibrary(){
 if(locked.value)return;
 try{const raw=window.localStorage.getItem(studioLibraryKey),next=decodeStudioLibrary(raw);libraryRaw=raw;library.value=next;libraryReadable.value=true;libraryError.value='';libraryNotice.value='已重新读取本机资料库。';changed()}
 catch(e){libraryReadable.value=false;libraryError.value=e instanceof Error?e.message:'资料库读取失败'}
}
function persistLibrary(next:ReturnType<typeof emptyStudioLibrary>){
 try{
  if(!libraryReadable.value||window.localStorage.getItem(studioLibraryKey)!==libraryRaw)throw Error('资料库已被其他页面修改或无法读取，请重新读取后再保存');
  const raw=encodeStudioLibrary(next);window.localStorage.setItem(studioLibraryKey,raw);libraryRaw=raw;library.value=next;libraryError.value='';return true;
 }catch(e){libraryError.value=e instanceof Error?e.message:'资料库保存失败，请保留当前内容';return false}
}
function saveSession(asCopy=false){
 if(!turns.value.length&&!draft.value.trim())return false;
 try{
  const replacing=!asCopy&&!!currentSessionId.value;
  const id=replacing?currentSessionId.value!:chatRequestId();
  const session:CreationSession={id,...currentContent(),updatedAt:new Date().toISOString()};
  if(!persistLibrary(upsertStudioSession(library.value,session,replacing?sourceSessionKey.value:null)))return false;
  currentSessionId.value=id;sourceSessionKey.value=sessionContentKey(session);libraryNotice.value=asCopy?'已另存为独立副本，原记录未更改':'创作会话已保存至本机';changed();return true;
 }catch(e){libraryError.value=e instanceof Error?e.message:'创作保存失败';return false}
}
function discardCurrent(){
 return (!hasContent()||sessionSaved.value&&!handoff.value)&&!assetDirty.value||window.confirm('当前有未保存创作、候选编辑或词卡审核内容，放弃并继续？');
}
function restoreSession(session:CreationSession){
 if(locked.value||!discardCurrent())return;
 currentSessionId.value=session.id;sourceSessionKey.value=sessionContentKey(session);mode.value=session.mode;level.value=session.level;provider.value=session.provider;turns.value=session.turns.map(t=>({...t}));draft.value=session.draft;handoff.value=null;editingAsset.value=null;assetSnapshot.value='';error.value='';libraryNotice.value='已恢复创作会话';workspaceView.value='compose';changed();void bottom()
}
function removeSession(session:CreationSession){
 if(locked.value||!window.confirm('删除这份本机创作历史？已收藏的候选、建卡草稿和正式内容保留。'))return;
 if(persistLibrary({...library.value,sessions:library.value.sessions.filter(s=>s.id!==session.id)})){if(currentSessionId.value===session.id)currentSessionId.value=null;libraryNotice.value='已删除历史记录';changed()}
}
function openAsset(asset:CreationAsset,confirmed=false,preserveSequence=false){
 if(locked.value||editingAsset.value?.id===asset.id&&structuredFormDirty.value||!confirmed&&assetDirty.value&&!window.confirm('放弃当前尚未保存的候选编辑？'))return;
 if(!preserveSequence){const ids=filteredLibrary.value.assets.map(a=>a.id);candidateSequence.value=ids.includes(asset.id)?ids:[asset.id]}
 editingAsset.value={...asset};assetSnapshot.value=JSON.stringify(editingAsset.value);libraryView.value='assets';workspaceView.value='library';changed()
}
function refreshCatalogAssets(){
 if(locked.value)return false;
 try{
  const raw=window.localStorage.getItem(studioLibraryKey);
  if(raw===libraryRaw&&libraryReadable.value){catalogCacheWarning.value='';return true}
  if(assetDirty.value||hasContent()&&!sessionSaved.value||handoff.value){catalogCacheWarning.value='其他页面已修改本机候选资料；请先保存或处理当前编辑，再刷新。当前展示旧缓存。';return false}
  // Do not reuse a stale editor/session ID when reading an external change.
  const next=decodeStudioLibrary(raw);
  currentSessionId.value=null;editingAsset.value=null;assetSnapshot.value='';
  libraryRaw=raw;library.value=next;libraryReadable.value=true;catalogCacheWarning.value='';changed();return true;
 }catch(e){catalogCacheWarning.value=e instanceof Error?e.message:'本机候选读取失败';return false}
}
function openCatalogAsset(id:string){
 if(!refreshCatalogAssets())return false;
 const asset=library.value.assets.find(a=>a.id===id);
 if(!asset||locked.value)return false;
 if(editingAsset.value?.id===id){libraryView.value='assets';workspaceView.value='library';return true}
 if(assetDirty.value&&!window.confirm('放弃当前未保存的候选编辑？'))return false;
 openAsset(asset,true);return true;
}
const batchPanel=ref<InstanceType<typeof StudioBatchProduction>|null>(null);
function openCoursePlan(id:string){if(locked.value||!batchPanel.value?.openPlan(id))return false;workspaceView.value='batch';return true}
defineExpose({openCoursePlan,openCatalogAsset,refreshCatalogAssets,catalogAssets:computed(()=>library.value.assets),catalogIssue:computed(()=>catalogCacheWarning.value||(!libraryReadable.value?libraryError.value||'本机资料库不可读':''))});
function collectAsset(index:number){
 if(locked.value||turns.value[index]?.role!=='assistant')return;
 if(assetDirty.value&&!window.confirm('放弃当前尚未保存的候选编辑？'))return;
 if(!sessionSaved.value&&!saveSession())return;
 const id=currentSessionId.value;if(!id)return;
 const existing=library.value.assets.find(a=>a.sessionId===id&&a.turnIndex===index);
 if(existing){openAsset(existing,true);return}
 try{
  const asset:CreationAsset={id:chatRequestId(),sessionId:id,turnIndex:index,mode:mode.value,level:level.value,title:(turns.value[index-1]?.content||'AI 候选').trim().replace(/\s+/gu,' ').slice(0,120),content:turns.value[index].content,updatedAt:new Date().toISOString()};
  if(persistLibrary(upsertStudioAsset(library.value,asset))){libraryNotice.value='候选已收藏';openAsset(asset,true)}
 }catch(e){libraryError.value=e instanceof Error?e.message:'收藏失败'}
}
function saveAsset(){
 if(locked.value||!editingAsset.value||structuredFormDirty.value||!editingAsset.value.title.trim()||!editingAsset.value.content.trim())return false;
 try{const asset={...editingAsset.value,title:editingAsset.value.title.trim(),content:editingAsset.value.content.trim(),updatedAt:new Date().toISOString()};if(persistLibrary(upsertStudioAsset(library.value,asset))){editingAsset.value=asset;assetSnapshot.value=JSON.stringify(asset);libraryNotice.value='候选修订已保存';changed();return true}}
 catch(e){libraryError.value=e instanceof Error?e.message:'候选保存失败'}
 return false;
}
async function saveReadingRaw(raw:string){
 if(locked.value||editingAsset.value?.mode!=='reading')return;
 const id=editingAsset.value.id;editingAsset.value.content=raw;
 await nextTick();
 if(editingAsset.value?.id===id&&editingAsset.value.content===raw&&!structuredFormDirty.value)saveAsset();
}
function moveCandidate(step:number){
 const target=adjacentCandidate(step);if(locked.value||!target)return;
 openAsset(target,false,true);
}
function saveAndNext(){
 if(!nextCandidate.value||!saveAsset())return;
 const target=nextCandidate.value;if(target)openAsset(target,true,true);
}
function closeAsset(){if(locked.value||assetDirty.value&&!window.confirm('放弃未保存的候选编辑？'))return;editingAsset.value=null;assetSnapshot.value='';changed()}
function removeAsset(asset:CreationAsset){
 if(locked.value||editingAsset.value?.id===asset.id&&structuredFormDirty.value||!window.confirm('删除这份候选资产？原始模型对话和正式学习内容保留。'))return;
 if(persistLibrary({...library.value,assets:library.value.assets.filter(a=>a.id!==asset.id)})){if(editingAsset.value?.id===asset.id){editingAsset.value=null;assetSnapshot.value=''}libraryNotice.value='已删除候选资产';changed()}
}
function exportLibrary(){
 const raw=JSON.stringify(library.value,null,2),url=URL.createObjectURL(new Blob([raw],{type:'application/json'})),a=document.createElement('a');a.href=url;a.download='lingolife-studio-library.json';document.body.appendChild(a);try{a.click()}finally{a.remove();window.setTimeout(()=>URL.revokeObjectURL(url),1000)}
}

const locked=computed(()=>props.disabled||busy.value||handoffBusy.value||backupBusy.value||batchBusy.value||targetBusy.value);
function targetStatus(value:boolean){targetBusy.value=value;emit('busy',value)}
function applyTargetPlan(instruction:string){if(locked.value)return;const next=[draft.value.trim(),instruction].filter(Boolean).join('\n\n');if(next.length>3000){error.value='目标词指令超过3000字符，请减少选择或整理原指令。';return}draft.value=next;changed();void nextTick(()=>input.value?.focus())}
function batchStatus(value:boolean){batchBusy.value=value;emit('busy',value)}
function applySeriesImages(batch:SeriesImageBatch){if(locked.value||assetDirty.value||editingAsset.value)throw Error('请先保存并关闭当前候选编辑');const next=applySeriesImageBatch(library.value,batch,new Date().toISOString());if(!persistLibrary(next))throw Error(libraryError.value||'保存失败');libraryNotice.value='批量配图候选修订已保存，请逐篇审核出版';changed()}
function archiveGenerated(task:BatchResult){try{const next=archiveBatchResult(library.value,task);if(next===library.value)return true;if(!persistLibrary(next))return false;libraryNotice.value='批量生产候选已归档';changed();return true}catch(e){libraryError.value=e instanceof Error?e.message:'归档失败';return false}}
function backupStatus(value:boolean){backupBusy.value=value;emit('busy',value)}
function applyBackup(next:ReturnType<typeof emptyStudioLibrary>,source:string){
 if(locked.value)return;
 if(hasContent()&&!sessionSaved.value||assetDirty.value||handoff.value){libraryError.value='请先保存当前创作、保存或关闭候选编辑，并结束词卡审核，再恢复资料库。';return;}
 if(persistLibrary(next)){if(!sessionSaved.value)currentSessionId.value=null;editingAsset.value=null;assetSnapshot.value='';libraryNotice.value=source+' 已写入本机资料库；当前聊天内容保留。';changed()}
}
function handoffStatus(value:boolean){handoffBusy.value=value;emit('busy',value)}
function startHandoff(text:string,bankId?:string){if(locked.value)return;if(handoff.value!==null&&!window.confirm('替换正在审核的词卡候选？'))return;handoffBank.value=bankId||null;handoff.value=text;workspaceView.value='compose'}
function finishHandoff(bankId:string,count:number){handoff.value=null;emit('cards',bankId,count)}
const contextSize=computed(()=>turns.value.reduce((n,t)=>n+t.content.length,0)+draft.value.trim().length);
const canSend=computed(()=>!locked.value&&!!draft.value.trim()&&draft.value.length<=3000&&turns.value.length<10&&contextSize.value<=30000);
const hasContent=()=>!!(draft.value.trim()||turns.value.length||pending.value);
function changed(){emit('dirty',!!pending.value||!!handoff.value||assetDirty.value||hasContent()&&!sessionSaved.value)}
watch([sessionSaved,assetDirty,handoff,pending],changed,{flush:'post'});
function reset(){if(locked.value||!discardCurrent())return;workspaceView.value='compose';currentSessionId.value=null;turns.value=[];draft.value='';handoff.value=null;editingAsset.value=null;assetSnapshot.value='';error.value='';copied.value='';changed()}
function reuseHistoricalCards(task:BatchResult){
 if(locked.value||!refreshCatalogAssets())return;
 if(assetDirty.value){libraryError.value='请先保存或关闭当前候选编辑，再复用历史词卡。';return}
 if(handoff.value!==null&&!window.confirm('替换正在审核的词卡候选？'))return;
 try{
  const prepared=prepareHistoricalCardReview(library.value,task);
  if(prepared.library!==library.value&&!persistLibrary(prepared.library))return;
  handoffBank.value=null;handoff.value=prepared.content;workspaceView.value='compose';libraryNotice.value=prepared.revised?'已载入保存的候选修订，请重新审核。':'已载入历史候选，请重新审核。';changed();
 }catch(e){libraryError.value=e instanceof Error?e.message:'历史候选读取失败'}
}
function applyCardRepair(brief:{prompt:string;level:Level;provider:'codex'|'api'}){
 if(locked.value||!brief.prompt.trim()||brief.prompt.length>3000||structuredFormDirty.value)return;
 if(!discardCurrent())return;
 currentSessionId.value=null;sourceSessionKey.value=null;turns.value=[];handoff.value=null;editingAsset.value=null;assetSnapshot.value='';error.value='';copied.value='';mode.value='cards';level.value=brief.level;provider.value=brief.provider;draft.value=brief.prompt;workspaceView.value='compose';changed();void nextTick(()=>input.value?.focus());
}
function applyProductionBrief(){
 const b=props.productionBrief;
 if(!b||locked.value||turns.value.length||structuredFormDirty.value||handoff.value!==null)return;
 if(draft.value.trim()&&!window.confirm('替换未发送的创作指令？'))return;
 workspaceView.value='compose';mode.value=b.mode;level.value=b.level;draft.value=b.prompt;changed();void nextTick(()=>input.value?.focus())
}
function fillPrompt(){if(locked.value)return;if(draft.value.trim()&&!window.confirm('替换当前未发送指令？'))return;draft.value=modes.find(m=>m.value===mode.value)?.prompt||'';changed();void nextTick(()=>input.value?.focus())}
async function bottom(){await nextTick();if(list.value)list.value.scrollTop=list.value.scrollHeight}
async function send(){
 if(!canSend.value)return;
 const text=draft.value.trim();
 if(!window.confirm('将本次创作指令和本对话历史发送给 '+(provider.value==='codex'?'本机 Codex 所用模型':'已配置的第三方模型')+'，可能消耗额度。继续？'))return;
 busy.value=true;emit('busy',true);pending.value=text;error.value='';copied.value='';changed();void bottom();
 const requestedMode=mode.value,requestedLevel=level.value;
 const messages:Turn[]=[...turns.value,{role:'user',content:text}];
 try{
  const res=await fetch('/api/cms/story/assistant',{method:'POST',headers:{'Content-Type':'application/json','X-Lingo-Local-Studio':'1'},body:JSON.stringify({provider:provider.value,mode:requestedMode,level:requestedLevel,messages,consent:true})});
  const body=await res.json();
  if(!res.ok)throw Error(Array.isArray(body.message)?body.message.join('；'):body.message||'模型调用失败');
  if(body.mode!==requestedMode||body.level!==requestedLevel||typeof body.reply!=='string'||!body.reply.trim()||body.reply.length>12000)throw Error('模型响应与当前创作请求不匹配');
  turns.value=[...messages,{role:'assistant',content:body.reply}];draft.value='';saveSession();
 }catch(e){error.value=e instanceof Error?e.message:'生成失败，指令已保留'}finally{pending.value='';busy.value=false;emit('busy',false);changed();void bottom();void nextTick(()=>input.value?.focus())}
}
function onKey(event:KeyboardEvent){if(shouldSendOnEnter(event)){event.preventDefault();void send()}}
async function copyCandidate(text:string){
 copied.value='';try{await navigator.clipboard.writeText(text);copied.value='已复制候选内容'}catch{copied.value='无法访问剪贴板，请选中文本手动复制'}
}
</script>
<template>
<section class="panel studio-assistant" aria-label="AI 内容创作助手">
 <div class="section-title"><div><h2>AI 内容创作助手</h2><p class="sub">独立创作对话 · 候选内容需人工审核</p></div><button type="button" class="quiet" :disabled="locked" @click="reset">新创作</button></div>
 <div v-if="productionBrief" class="row"><button type="button" class="quiet" :disabled="locked||!!turns.length||structuredFormDirty||handoff!==null" @click="applyProductionBrief">载入当前生产任务指令</button><p class="sub">{{turns.length?'已有创作对话，请先保存或复制候选并开启新创作。':'可先检查并编辑指令，确认发送后才调用模型。'}}</p></div>
 <div class="studio-toolbar" aria-label="创作工作区"><button v-for="tab in workspaceTabs" :key="tab.id" type="button" class="quiet workspace-tab" :aria-pressed="workspaceView===tab.id" :disabled="locked" @click="workspaceView=tab.id">{{tab.label}}</button></div>
 <p v-if="libraryError&&!readingFocus" class="error" role="alert">{{libraryError}}</p><p v-if="libraryNotice&&!readingFocus" class="sub" role="status">{{libraryNotice}}</p>
 <StudioBatchProduction v-show="workspaceView==='batch'" ref="batchPanel" :banks="banks" :current-bank-id="currentBankId" :disabled="disabled||busy||handoffBusy||backupBusy||targetBusy" :asset-ids="library.assets.map(a=>a.id)" :candidate-assets="library.assets" :archive="archiveGenerated" :apply-images="applySeriesImages" @busy="batchStatus" @open-asset="openCatalogAsset" @repair-cards="applyCardRepair" @reuse-cards="reuseHistoricalCards"/>
 <section v-show="workspaceView==='library'" class="creation-library" aria-label="创作资料库">
  <div class="section-title"><div><strong>创作资料库</strong><p class="sub">{{library.sessions.length}} 个会话 · {{library.assets.length}} 份候选 · {{sessionSaved?'当前创作已保存':'当前创作待保存'}}</p></div></div>
  
   <div class="row"><button type="button" class="quiet" :class="{active:libraryView==='sessions'}" @click="libraryView='sessions'">创作历史</button><button type="button" class="quiet" :class="{active:libraryView==='assets'}" @click="libraryView='assets'">候选资产</button><button type="button" class="quiet" :disabled="locked" @click="reloadLibrary">重新读取</button><button type="button" class="quiet" @click="exportLibrary">导出 JSON</button></div>
   <div class="assistant-controls"><label>搜索<input v-model="libraryQuery" placeholder="标题、指令或正文"></label><label>类型<select v-model="libraryMode"><option value="all">全部类型</option><option v-for="m in modes" :key="m.value" :value="m.value">{{m.label}}</option></select></label><label>等级<select v-model="libraryLevel"><option value="all">全部等级</option><option v-for="l in ['A1','A2','B1','B2','C1','C2']" :key="l" :value="l">{{l}}</option></select></label></div>
   <div v-if="libraryView==='sessions'" class="library-list">
    <p v-if="!filteredLibrary.sessions.length" class="sub">没有匹配的创作记录。</p>
    <article v-for="session in filteredLibrary.sessions" :key="session.id" class="library-item"><div><strong>{{studioSessionTitle(session)}}</strong><p class="sub">{{modeLabel(session.mode)}} · {{session.level}} · {{session.turns.length/2}} 轮 · {{new Date(session.updatedAt).toLocaleString('zh-CN')}}</p></div><div class="row"><button type="button" class="quiet" :disabled="locked" @click="restoreSession(session)">恢复</button><button type="button" class="quiet" :disabled="locked" @click="removeSession(session)">删除</button></div></article>
   </div>
   <div v-else class="library-list">
    <p v-if="!filteredLibrary.assets.length" class="sub">还没有匹配的候选资产。在模型回复中点击收藏候选。</p>
    <article v-for="asset in filteredLibrary.assets" :key="asset.id" class="library-item"><div><strong>{{asset.title}}</strong><p class="sub">{{modeLabel(asset.mode)}} · {{asset.level}} · {{new Date(asset.updatedAt).toLocaleString('zh-CN')}}</p></div><div class="row"><button type="button" class="quiet" :disabled="locked" @click="openAsset(asset)">编辑</button><button type="button" class="quiet" :disabled="locked" @click="removeAsset(asset)">删除</button></div></article>
   </div>
   <div v-if="editingAsset&&editingAsset.mode!=='reading'" class="library-editor"><div class="section-title"><strong>候选资产编辑 · {{modeLabel(editingAsset.mode)}} · {{editingAsset.level}}</strong><div class="candidate-sequence"><span v-if="candidateIndex>=0">{{candidateIndex+1}} / {{candidateSequence.length}}</span><button type="button" class="quiet" :disabled="locked||!previousCandidate" @click="moveCandidate(-1)">上一份候选</button><button type="button" class="quiet" :disabled="locked||!nextCandidate" @click="moveCandidate(1)">下一份候选</button><button type="button" class="quiet" :disabled="locked" @click="closeAsset">关闭</button></div></div><label>标题<input v-model="editingAsset.title" maxlength="120" :disabled="locked"></label><StudioCardGrid v-if="editingAsset.mode==='cards'" :key="editingAsset.id" :raw="editingAsset.content" :disabled="locked" @update-raw="editingAsset.content=$event"/><label v-else>候选正文<textarea v-model="editingAsset.content" rows="8" maxlength="12000" :disabled="locked||structuredFormDirty"></textarea></label><div class="row"><button type="button" :disabled="locked||structuredFormDirty||!editingAsset.title.trim()||!editingAsset.content.trim()" @click="saveAsset">保存修订</button><button v-if="nextCandidate" type="button" class="quiet" :disabled="locked||structuredFormDirty||!assetDirty||!editingAsset.title.trim()||!editingAsset.content.trim()" @click="saveAndNext">保存并编辑下一份</button><button type="button" class="quiet" @click="copyCandidate(editingAsset.content)">复制正文</button><button v-if="editingAsset.mode==='cards'" type="button" class="quiet" :disabled="locked||!editingAsset.content.trim()" @click="startHandoff(editingAsset.content)">匹配并加入建卡</button></div><StudioExerciseEditor v-if="editingAsset.mode==='exercise'" :key="'edit-'+editingAsset.id" :raw="editingAsset.content" :level="editingAsset.level" :disabled="locked" @update-raw="editingAsset.content=$event" @dirty="structuredFormDirty=$event"/><StudioCandidateReview v-if="editingAsset.mode==='exercise'" :key="'review-'+editingAsset.id" :raw="editingAsset.content" mode="exercise" :level="editingAsset.level" :saved="!assetDirty" :disabled="locked"/><StudioExerciseRevisions v-if="editingAsset.mode==='exercise'" :key="'versions-'+editingAsset.id" :asset-id="editingAsset.id" :raw="editingAsset.content" :level="editingAsset.level" :saved="!assetDirty" :disabled="locked" @busy="handoffStatus"/><p class="sub">修订只改变候选资产，原始创作回复保留。</p></div>
   <dialog v-if="editingAsset?.mode==='reading'" ref="focusShell" class="library-editor reading-focus-shell" aria-label="文章编辑工作区" @cancel.prevent="closeAsset">
    <header class="reading-focus-bar">
     <div class="reading-focus-left"><button type="button" class="quiet" :disabled="locked" @click="closeAsset">← 返回资料库</button><span class="reading-focus-context">{{editingAsset.level}} · 阅读</span></div>
     <div class="reading-focus-right"><span class="reading-focus-state" role="status">{{assetDirty?'未保存修改':'已保存'}}</span><button type="button" :disabled="!canSaveFocused" @click="saveFocusedReading">保存阅读修订</button></div>
    </header>
    <div class="reading-focus-body">
     <p v-if="libraryError" class="error" role="alert">{{libraryError}}</p><p v-if="libraryNotice" class="reading-focus-notice" role="status">{{libraryNotice}}</p>
     <StudioReadingEditor ref="readingEditor" :key="editingAsset.id" :asset-id="editingAsset.id" :raw="editingAsset.content" :level="editingAsset.level" :saved="!assetDirty" :disabled="locked" focused @update-raw="editingAsset.content=$event" @save-raw="saveReadingRaw" @busy="handoffStatus" @dirty="structuredFormDirty=$event">
      <template #settings>
       <div class="reading-focus-settings">
        <label>候选资产名称<input v-model="editingAsset.title" maxlength="120" :disabled="locked"></label>
        <div class="candidate-sequence"><span v-if="candidateIndex>=0">{{candidateIndex+1}} / {{candidateSequence.length}}</span><button type="button" class="quiet" :disabled="locked||!previousCandidate" @click="moveCandidate(-1)">上一份候选</button><button type="button" class="quiet" :disabled="locked||!nextCandidate" @click="moveCandidate(1)">下一份候选</button><button v-if="nextCandidate" type="button" class="quiet" :disabled="locked||structuredFormDirty||!assetDirty||!editingAsset.title.trim()||!editingAsset.content.trim()" @click="saveAndNext">保存并编辑下一份</button></div>
        <details class="candidate-source" :key="'source-'+editingAsset.id"><summary>原始 JSON · 高级编辑</summary><label>候选正文<textarea v-model="editingAsset.content" rows="8" maxlength="12000" :disabled="locked||structuredFormDirty"></textarea></label><button type="button" class="quiet" @click="copyCandidate(editingAsset.content)">复制正文</button></details>
        <details class="reading-focus-extra"><summary>词汇发现与建卡交接</summary><StudioReadingDiscovery v-if="editingAsset.mode==='reading'" :key="'discovery-'+editingAsset.id" :raw="editingAsset.content" :level="editingAsset.level" :saved="!assetDirty" :disabled="locked||!!handoff" :banks="banks" :current-bank-id="currentBankId" @busy="handoffStatus" @handoff="startHandoff" @refresh-banks="emit('refreshBanks')"/></details>
        <details class="reading-focus-extra"><summary>结构化审核与导出</summary><StudioCandidateReview v-if="editingAsset.mode==='reading'" :key="'review-'+editingAsset.id" :raw="editingAsset.content" mode="reading" :level="editingAsset.level" :saved="!assetDirty" :disabled="locked"/></details>
       </div>
      </template>
     </StudioReadingEditor>
    </div>
   </dialog>
  <StudioLibraryBackup :can-backup="canBackupLibrary" :readable="libraryReadable" :library="library" :disabled="disabled||busy||handoffBusy||batchBusy||targetBusy" @busy="backupStatus" @apply="applyBackup"/>
 </section>
 <div v-show="workspaceView==='compose'">
 <div class="assistant-controls">
  <label>创作类型<select v-model="mode" :disabled="locked||!!turns.length"><option v-for="m in modes" :key="m.value" :value="m.value">{{m.label}}</option></select></label>
  <label>目标等级<select v-model="level" :disabled="locked||!!turns.length"><option v-for="l in ['A1','A2','B1','B2','C1','C2']" :key="l" :value="l">{{l}}</option></select></label>
  <label>模型<select v-model="provider" :disabled="locked||!!turns.length"><option value="codex">本地 Codex CLI</option><option value="api">第三方 API</option></select></label>
 </div>
 <StudioReadingFeedback v-if="mode==='reading'" :level="level" :disabled="disabled||busy||handoffBusy||backupBusy||batchBusy||targetBusy" @busy="targetStatus" @apply="applyTargetPlan"/>
 <StudioTargetPlanner :banks="banks" :current-bank-id="currentBankId" :level="level" :disabled="disabled||busy||handoffBusy||backupBusy||batchBusy||targetBusy" @busy="targetStatus" @apply="applyTargetPlan"/>
 <p class="sub">仅发送本次创作对话；不自动附加个人词库、历史学习记录或当前章节。生成内容未经来源及难度验证。每次最多 5 轮，切换类型或等级请开始新创作。</p>
 <div ref="list" class="assistant-messages" role="log" aria-live="polite" :aria-busy="busy">
  <div v-if="!turns.length&&!pending" class="assistant-empty"><strong>从一条创作指令开始</strong><p class="sub">可进一步要求调整难度、内容长度、词汇覆盖或题型。</p><button type="button" class="quiet" :disabled="locked" @click="fillPrompt">使用 {{modes.find(m=>m.value===mode)?.label}} 示例指令</button></div>
  <article v-for="(turn,i) in turns" :key="i" class="assistant-turn" :class="turn.role"><small>{{turn.role==='user'?'你':'AI · 待审核候选'}}</small><div>{{turn.content}}</div><button v-if="turn.role==='assistant'" type="button" class="quiet" @click="copyCandidate(turn.content)">复制候选</button><button v-if="turn.role==='assistant'&&mode==='cards'" type="button" class="quiet" :disabled="locked" @click="startHandoff(turn.content)">匹配并加入建卡</button><button v-if="turn.role==='assistant'" type="button" class="quiet" :disabled="locked" @click="collectAsset(i)">{{mode==='reading'||mode==='exercise'?'收藏并审核':'收藏候选'}}</button></article>
  <article v-if="pending" class="assistant-turn user"><small>你 · 发送中</small><div>{{pending}}</div></article><p v-if="busy" class="sub">正在生成候选内容…</p>
 </div>
 <StudioCardHandoff v-if="handoff!==null" :key="handoff" :raw="handoff" :banks="banks" :current-bank-id="handoffBank||currentBankId" :disabled="disabled||busy||batchBusy||targetBusy" @busy="handoffStatus" @cancel="handoff=null" @staged="finishHandoff"/>
 <p v-if="error" class="error" role="alert">{{error}} · 可重试当前指令（可能再次消耗额度）。</p>
 <p v-if="copied" class="sub" role="status">{{copied}}</p>
 <form class="assistant-compose" @submit.prevent="send"><textarea ref="input" v-model="draft" aria-label="创作指令" placeholder="输入生成要求或修改意见…" maxlength="3000" rows="4" :disabled="locked" @input="changed" @keydown="onKey"></textarea><div class="row"><span class="sub">Enter 发送 · Shift+Enter 换行 · {{draft.length}} / 3000</span><div class="compose-actions"><button type="button" class="quiet" :disabled="locked||(!turns.length&&!draft.trim())" @click="saveSession()">保存创作</button><button v-if="sessionDiverged" type="button" class="quiet" :disabled="locked||(!turns.length&&!draft.trim())" @click="saveSession(true)">另存副本</button><button type="submit" :disabled="!canSend">{{busy?'生成中…':'发送'}}</button></div></div></form>
 <p v-if="turns.length>=10||contextSize>30000" class="sub">达到本次对话上限，请复制候选后新建创作。</p>
 <div class="row"><button type="button" class="quiet" :disabled="locked" @click="emit('navigate','banks')">进入词库管理</button><button type="button" class="quiet" :disabled="locked" @click="emit('navigate','edit')">进入正式章节编辑</button></div>
 <p class="sub">模型回复后自动保存创作历史；未发送指令可点击保存创作。收藏候选支持独立修订与复用。本机资料库最多 50 个会话、100 份候选，支持 JSON 导出与恢复，以及显式数据库版本备份；清除浏览器数据后可从已有数据库版本或备份文件恢复。</p>
 </div>
</section>
</template>
<style scoped>
.workspace-tab[aria-pressed=true]{background:#edf0ff;color:#344dbb;font-weight:600}.assistant-controls{display:grid;grid-template-columns:repeat(3,minmax(0,1fr));gap:12px}.assistant-controls label{display:grid;gap:6px;font-size:13px}.assistant-controls select{width:100%;min-width:0}.assistant-messages{min-height:220px;max-height:55vh;overflow:auto;display:flex;flex-direction:column;gap:12px;padding:14px 0;border-block:1px solid #9994}.assistant-empty{padding:16px;text-align:center}.assistant-turn{max-width:92%;padding:12px;border:1px solid #9994;border-radius:10px;white-space:pre-wrap;overflow-wrap:anywhere;line-height:1.65}.assistant-turn small{display:block;margin-bottom:6px;color:inherit;opacity:.7}.assistant-turn.user{align-self:flex-end;background:#5268d811}.assistant-turn.assistant{align-self:flex-start}.assistant-turn button{margin-top:8px}.assistant-compose textarea{width:100%;box-sizing:border-box;resize:vertical;margin:10px 0}.assistant-compose .row{justify-content:space-between;flex-wrap:wrap;gap:8px}.compose-actions{display:flex;align-items:center;flex-wrap:wrap;gap:6px}.assistant-compose button[type=submit]{min-width:100px}.studio-assistant .section-title{flex-wrap:wrap}@media(max-width:600px){.assistant-controls{grid-template-columns:1fr}}
.creation-library{border:1px solid #9994;border-radius:10px;padding:12px;margin:12px 0}.creation-library .row{flex-wrap:wrap;gap:6px}.library-list{max-height:300px;overflow:auto;margin-top:10px}.library-item{display:flex;align-items:center;justify-content:space-between;gap:12px;border-bottom:1px solid #9993;padding:10px 0}.library-item>div:first-child{min-width:0;overflow-wrap:anywhere}.library-item p{margin:4px 0}.library-editor{border-top:1px solid #9994;margin-top:12px;padding-top:12px}.library-editor textarea,.library-editor input,.creation-library input{width:100%;box-sizing:border-box;min-width:0}.creation-library .active{background:#5268d8;color:white}@media(max-width:600px){.library-item{align-items:flex-start;flex-direction:column}}
.candidate-sequence{display:flex;flex-wrap:wrap;align-items:center;gap:6px}.candidate-sequence span{font-size:12px;color:#647084;font-variant-numeric:tabular-nums}.candidate-sequence button{font-size:12px;padding:5px 8px}
.candidate-source{font-size:13px;margin:8px 0;color:#636b77}.candidate-source summary{cursor:pointer;width:fit-content}.candidate-source label{margin-top:8px}
.reading-focus-shell[open]{position:fixed;inset:0;box-sizing:border-box;margin:0;padding:0;width:100%;height:100%;max-width:none;max-height:none;overflow:auto;border:0;border-radius:0;background:#fff;color:#252a34;overscroll-behavior:contain}.reading-focus-shell::backdrop{background:#f5f6f8}.reading-focus-bar{position:sticky;top:0;z-index:5;display:flex;justify-content:space-between;align-items:center;gap:12px;padding:12px 24px;border-bottom:1px solid #e2e5e9;background:#fff}.reading-focus-left,.reading-focus-right{display:flex;align-items:center;gap:12px;min-width:0}.reading-focus-bar button{white-space:nowrap;font-size:13px;min-height:32px;padding:6px 12px}.reading-focus-context,.reading-focus-state{color:#636b77;font-size:13px}.reading-focus-body{width:min(100%,1000px);box-sizing:border-box;margin:0 auto;padding:16px 24px 40px}.reading-focus-notice{font-size:13px;color:#536878;margin:0 0 6px}.reading-focus-settings{width:min(100%,760px);margin:0 auto;display:grid;gap:16px}.reading-focus-settings label{display:grid;gap:6px}.reading-focus-extra{border-top:1px solid #e2e5e9;padding:12px 0}.reading-focus-extra summary{cursor:pointer;font-size:14px;font-weight:500}.reading-focus-settings .candidate-source{margin:0}@media(max-width:600px){.reading-focus-bar{padding:10px 12px;gap:8px}.reading-focus-left,.reading-focus-right{gap:6px}.reading-focus-context{display:none}.reading-focus-state{font-size:12px}.reading-focus-bar button{padding:5px 8px}.reading-focus-body{padding:10px 12px 24px}}
</style>
