<script setup lang="ts">
import LoadingSkeleton from './LoadingSkeleton.vue';
import LoadingImage from './LoadingImage.vue';
import {mediaNavigationDecision,defaultMediaBrowseState,restoreMediaPosition,type MediaBrowseState} from './studio-media-navigation';
import {buildMediaSearchIndex,filterMediaSearchIndex,mediaSourceCounts,mediaHasIssues as hasIssues} from './studio-media-search';
import {computed,ref,watch} from 'vue';
import StudioMediaBackup from './StudioMediaBackup.vue';
import StoryIllustration from './StoryIllustration.vue';
import type {MediaCatalog,MediaRow,MediaKind} from './studio-media-types';
const props=defineProps<{catalog:MediaCatalog|null;busy:boolean;browseState?:MediaBrowseState}>();
const emit=defineEmits<{'browse-state':[state:MediaBrowseState];refresh:[];'open-revision':[id:string,revision:string];'open-plan':[id:string]}>();
const labels:Record<MediaKind,string>={'builtin-svg':'内置插画',image:'图片',gif:'GIF',video:'视频',audio:'音频',subtitle:'字幕',unknown:'未知'};
const statuses={registered:'已注册',present:'文件存在',missing:'缺失',unknown:'待核实',invalid:'无效'};
const roles={cover:'季封面',art:'场景插画',media:'场景媒体',poster:'静态封面','reading-illustration':'阅读配图','series-character':'课程人物参考','series-scene':'课程场景参考','series-style':'课程画风参考'};
const initial={...defaultMediaBrowseState(),...props.browseState};
const query=ref(initial.query),kind=ref(initial.kind),filter=ref(initial.filter),selected=ref(initial.selected),page=ref(initial.page),preview=ref(false),previewError=ref(false);
const view=ref<'grid'|'list'>(initial.view),source=ref<'all'|'story'|'reading'|'shared'|'none'>(initial.source);
const sources=[{id:'all',label:'全部'},{id:'story',label:'故事引用'},{id:'reading',label:'阅读引用'},{id:'shared',label:'跨内容复用'},{id:'none',label:'未发现引用'}] as const;
const failedThumbnails=ref(new Set<string>());
const items=computed(()=>props.catalog?.items??[]);
const folder=ref(initial.folder),level=ref(initial.level),usage=ref(initial.usage);
const tag=ref(initial.tag),tagsDraft=ref<string[]>([]),tagInput=ref(''),draftVersion=ref(0),tagError=ref(''),noteDraft=ref(''),metadataBusy=ref(false),metadataError=ref('');
const localMetadata=ref<Record<string,NonNullable<MediaRow['metadata']>>>({});
const metadataFor=(r:MediaRow)=>localMetadata.value[r.locator]??r.metadata;
const tagOptions=computed(()=>[...new Set(items.value.flatMap(r=>metadataFor(r)?.tags??[]))].sort());
watch(()=>props.catalog,()=>{localMetadata.value={}});
watch(tagOptions,values=>{if(tag.value&&!values.includes(tag.value))tag.value=''});
const folderOf=(r:MediaRow)=>r.locator.startsWith('/media/story/')?r.locator.slice('/media/story/'.length).split('/').slice(0,-1).join('/')||'根目录':'';
const folders=computed(()=>[...new Set(items.value.map(folderOf).filter(Boolean))].sort((a,b)=>a.localeCompare(b)));
const levels=computed(()=>[...new Set(items.value.flatMap(r=>r.references.map(x=>x.level)).filter(Boolean))].sort());
const usages=computed(()=>[...new Set(items.value.flatMap(r=>r.references.map(x=>x.role)))].sort());
const advanced=ref(initial.advanced);
const facetCount=computed(()=>Number(!!folder.value)+Number(!!level.value)+Number(!!usage.value)+Number(!!tag.value));
function clearFacets(){folder.value='';level.value='';usage.value='';tag.value=''}
watch([folders,levels,usages],([f,l,u])=>{if(folder.value&&!f.includes(folder.value))folder.value='';if(level.value&&!l.includes(level.value))level.value='';if(usage.value&&!u.some(v=>v===usage.value))usage.value=''});
const searchIndex=computed(()=>buildMediaSearchIndex(items.value,metadataFor,roles));
const sourceCounts=computed(()=>mediaSourceCounts(searchIndex.value));
const filtered=computed(()=>filterMediaSearchIndex(searchIndex.value,{query:query.value,source:source.value,folder:folder.value,level:level.value,usage:usage.value,tag:tag.value,kind:kind.value,filter:filter.value}));
const pages=computed(()=>Math.max(1,Math.ceil(filtered.value.length/40)));
const visible=computed(()=>filtered.value.slice((page.value-1)*40,page.value*40));
const detail=computed(()=>visible.value.find(r=>r.id===selected.value)??visible.value[0]);
watch([query,kind,filter,source,folder,level,usage,tag],()=>{page.value=1;selected.value=''});
watch(pages,n=>page.value=Math.min(page.value,n));
function restorePosition(){const position=restoreMediaPosition(filtered.value.map(r=>r.id),{page:page.value,selected:selected.value});page.value=position.page;selected.value=position.selected}
if(props.catalog)restorePosition();
watch(()=>props.catalog,()=>{if(props.catalog)restorePosition()});
watch([query,kind,filter,source,folder,level,usage,tag,page,selected,view,advanced],()=>{emit('browse-state',{query:query.value,kind:kind.value,filter:filter.value,source:source.value,folder:folder.value,level:level.value,usage:usage.value,tag:tag.value,page:page.value,selected:detail.value?.id??'',view:view.value,advanced:advanced.value})},{flush:'post'});
watch(()=>[detail.value?.id,props.catalog],()=>{preview.value=false;previewError.value=false});
watch(()=>props.catalog,()=>{failedThumbnails.value=new Set()});
function thumbnail(r:MediaRow){return r.kind==='image'&&r.status==='present'&&r.locator.startsWith('/media/story/')&&!/[\u0000-\u001f\u007f?#%\\]/u.test(r.locator)&&!r.locator.includes('..')&&!r.locator.includes('//')&&!r.locator.split('/').includes('.')&&!failedThumbnails.value.has(r.id)}
watch(()=>detail.value?.id,()=>resetMetadata());
async function saveMetadata(){
 const row=detail.value;if(!row||row.status!=='present'||metadataBusy.value||props.busy)return;
 if(!addTags())return;const path=row.locator,version=draftVersion.value;metadataBusy.value=true;metadataError.value='';
 try{const response=await fetch('/api/cms/story/media/metadata',{method:'POST',headers:{'Content-Type':'application/json','X-Lingo-Local-Studio':'1'},body:JSON.stringify({path,version,tags:tagsDraft.value,note:noteDraft.value})});const data=await response.json();if(!response.ok)throw Error(Array.isArray(data.message)?data.message.join('；'):data.message||'保存失败');localMetadata.value={...localMetadata.value,[path]:data};if(detail.value?.locator===path)resetMetadata()}catch(e){if(detail.value?.locator===path)metadataError.value=e instanceof Error?e.message:'保存失败'}finally{metadataBusy.value=false}
}
type MetadataSnapshot={path:string;tags:string[];note:string;version:number};
type OperationItem={path:string;beforeTags:string[];beforeNote:string;beforeVersion:number;afterTags:string[];afterNote:string;afterVersion:number};
type BatchHistory={id:string;label:string;createdAt:string;undoneAt:string|null;items:OperationItem[]};
const history=ref<BatchHistory[]>([]),historyOpen=ref(false),historyLoading=ref(false),historyError=ref('');
async function metadataRequest<T>(path:string,body?:unknown):Promise<T>{
 const response=await fetch('/api/cms/story/media/operations'+path,{method:body===undefined?'GET':'POST',headers:{'Content-Type':'application/json','X-Lingo-Local-Studio':'1'},...(body===undefined?{}:{body:JSON.stringify(body)})});
 const data=await response.json();if(!response.ok)throw Error(Array.isArray(data.message)?data.message.join('；'):data.message||'操作失败');return data;
}
async function loadHistory(){if(historyLoading.value)return;historyLoading.value=true;historyError.value='';try{history.value=await metadataRequest<BatchHistory[]>('')}catch(e){historyError.value=e instanceof Error?e.message:'读取历史失败'}finally{historyLoading.value=false}}
function toggleHistory(){backupOpen.value=false;historyOpen.value=!historyOpen.value;if(historyOpen.value)void loadHistory()}
const tagManager=ref(false),tagQuery=ref(''),renameFrom=ref(''),renameTo=ref('');
const tagStats=computed(()=>{const counts=new Map<string,number>();for(const row of items.value){for(const t of new Set(metadataFor(row)?.tags??[]))counts.set(t,(counts.get(t)??0)+1)}return [...counts].map(([name,count])=>({name,count})).sort((a,b)=>b.count-a.count||a.name.localeCompare(b.name))});
const matchingTags=computed(()=>tagStats.value.filter(t=>t.name.toLowerCase().includes(tagQuery.value.trim().toLowerCase())).slice(0,100));
const renameRows=computed(()=>items.value.filter(r=>metadataFor(r)?.tags.includes(renameFrom.value)));
const renameTarget=computed(()=>renameTo.value.trim());
const renameValid=computed(()=>!!renameFrom.value&&!!renameTarget.value&&renameFrom.value!==renameTarget.value&&renameTarget.value.length<=40&&!/[\u0000-\u001f\u007f,，]/u.test(renameTarget.value)&&renameRows.value.length>0&&renameRows.value.length<=40&&renameRows.value.every(r=>r.status==='present')&&!!props.catalog?.scanComplete);
const batchMode=ref(false),batchSelection=ref<string[]>([]),batchInput=ref(''),batchAction=ref<'add'|'remove'>('add'),batchBusy=ref(false),batchReport=ref<{path:string;message:string}[]>([]),batchSummary=ref('');
const batchRows=computed(()=>items.value.filter(r=>batchSelection.value.includes(r.id)&&r.status==='present'));
const batchTags=computed(()=>[...new Set(batchInput.value.split(/[,，\n]/).map(t=>t.trim()).filter(Boolean))]);
const batchPlan=computed(()=>batchRows.value.map(row=>{const m=metadataFor(row),old=m?.tags??[];const tags=batchAction.value==='add'?[...new Set([...old,...batchTags.value])]:old.filter(t=>!batchTags.value.includes(t));return {path:row.locator,version:m?.version??0,note:m?.note??'',tags,changed:JSON.stringify(tags)!==JSON.stringify(old)}}));
const batchInvalid=computed(()=>batchTags.value.length>12||batchTags.value.some(t=>t.length>40||/[\u0000-\u001f\u007f]/u.test(t))||batchPlan.value.some(p=>p.tags.length>12));
const backupOpen=ref(false),backupBusy=ref(false);
const backupRows=computed(()=>items.value.filter(r=>r.id.startsWith('file:')).flatMap(r=>{const m=metadataFor(r);return m?[{path:m.path,tags:m.tags,note:m.note}]:[]}));
const browsingLocked=computed(()=>metadataBusy.value||metadataDirty.value||batchBusy.value||backupBusy.value);
function toggleBackup(){if(browsingLocked.value)return;backupOpen.value=!backupOpen.value;tagManager.value=false;batchMode.value=false;historyOpen.value=false;batchSelection.value=[]}
function onBackupRestored(rows:MetadataSnapshot[]){for(const row of rows)localMetadata.value={...localMetadata.value,[row.path]:row};resetMetadata();void loadHistory();emit('refresh')}
function toggleBatch(){if(browsingLocked.value)return;backupOpen.value=false;tagManager.value=false;batchMode.value=!batchMode.value;batchSelection.value=[];batchReport.value=[];batchSummary.value='';batchInput.value=''}
function toggleSelection(row:MediaRow){if(batchBusy.value||row.status!=='present')return;if(batchSelection.value.includes(row.id))batchSelection.value=batchSelection.value.filter(id=>id!==row.id);else if(batchSelection.value.length<40)batchSelection.value=[...batchSelection.value,row.id]}
function selectPage(){if(batchBusy.value)return;batchSelection.value=[...new Set([...batchSelection.value,...visible.value.filter(r=>r.status==='present').map(r=>r.id)])].slice(0,40)}
watch([query,kind,filter,source,folder,level,usage,tag],()=>{if(!batchBusy.value)batchSelection.value=[]});
watch(()=>props.catalog,()=>{if(!batchBusy.value)batchSelection.value=[]});
function toggleTagManager(){if(browsingLocked.value)return;backupOpen.value=false;tagManager.value=!tagManager.value;batchMode.value=false;batchSelection.value=[];batchSummary.value='';batchReport.value=[];renameFrom.value='';renameTo.value=''}
async function applyRename(){if(batchBusy.value||props.busy||metadataDirty.value||!renameValid.value)return;const from=renameFrom.value,to=renameTarget.value;const plan=renameRows.value.map(row=>{const m=metadataFor(row)!;return {path:row.locator,version:m.version,note:m.note,tags:[...new Set(m.tags.map(t=>t===from?to:t))]}});if(!window.confirm('确认将当前素材目录中 '+plan.length+' 项的标签「'+from+'」改为「'+to+'」？已有同名标签将合并。'))return;await executeMetadataPlan(plan,'重命名 / 合并：'+from+' → '+to);if(!batchReport.value.length){renameFrom.value='';renameTo.value=''}}
async function applyBatch(){
 if(batchBusy.value||props.busy||metadataDirty.value||!batchTags.value.length||batchInvalid.value)return;
 const plan=batchPlan.value.filter(p=>p.changed);if(!plan.length)return;
 if(!window.confirm('确认批量'+(batchAction.value==='add'?'添加':'移除')+'标签？将更新 '+plan.length+' 个素材，保留备注。'))return;
 await executeMetadataPlan(plan,batchAction.value==='add'?'批量添加标签':'批量移除标签');
}
async function executeMetadataPlan(plan:MetadataSnapshot[],label:string){
 batchBusy.value=true;batchReport.value=[];batchSummary.value='';
 try{
  const operation=await metadataRequest<BatchHistory>('',{label,items:plan});
  for(const row of operation.items)localMetadata.value={...localMetadata.value,[row.path]:{path:row.path,tags:row.afterTags,note:row.afterNote,version:row.afterVersion}};
  batchSummary.value='成功保存 '+operation.items.length+' 项。';
  await loadHistory();
 }catch(e){batchReport.value=[{path:'整个批次',message:e instanceof Error?e.message:'保存失败'}];batchSummary.value='批次未提交，请检查错误后刷新。'}
 finally{batchBusy.value=false;resetMetadata()}
}
async function undoHistory(id:string){
 if(batchBusy.value||props.busy||metadataDirty.value)return;
 const batch=history.value.find(h=>h.id===id);if(!batch||batch.undoneAt||!window.confirm('撤销全部 '+batch.items.length+' 项？任一素材发生后续编辑时，整个撤销将取消。'))return;
 batchBusy.value=true;historyError.value='';
 try{const result=await metadataRequest<{id:string;items:MetadataSnapshot[]}>('/'+encodeURIComponent(id)+'/undo',{});for(const row of result.items)localMetadata.value={...localMetadata.value,[row.path]:row};await loadHistory()}
 catch(e){historyError.value=e instanceof Error?e.message:'撤销失败'}
 finally{batchBusy.value=false;resetMetadata()}
}
const suggestedTags=computed(()=>tagOptions.value.filter(t=>!tagsDraft.value.includes(t)&&t.toLowerCase().includes(tagInput.value.trim().toLowerCase())).slice(0,8));
const metadataDirty=computed(()=>{const row=detail.value;if(!row||row.status!=='present')return false;const m=metadataFor(row);return JSON.stringify(tagsDraft.value)!==JSON.stringify(m?.tags??[])||noteDraft.value!==(m?.note??'')||!!tagInput.value.trim()});
function addTags(value=tagInput.value){const incoming=value.split(/[,，\n]/).map(t=>t.trim()).filter(Boolean);const next=[...new Set([...tagsDraft.value,...incoming])];if(next.length>12||next.some(t=>t.length>40||/[\u0000-\u001f\u007f]/u.test(t))){tagError.value='最多12个标签，每个最多40字符';return false}tagsDraft.value=next;tagInput.value='';tagError.value='';return true}
function removeTag(t:string){tagsDraft.value=tagsDraft.value.filter(v=>v!==t);tagError.value=''}
function resetMetadata(){const m=detail.value&&metadataFor(detail.value);tagsDraft.value=[...(m?.tags??[])];noteDraft.value=m?.note??'';draftVersion.value=m?.version??0;tagInput.value='';tagError.value='';metadataError.value=''}
function isStudioLocked(){return metadataBusy.value||batchBusy.value||backupBusy.value}
function hasUnsavedWork(){return isStudioLocked()||metadataDirty.value}
function allowStudioLeave(){const decision=mediaNavigationDecision(isStudioLocked(),metadataDirty.value);return decision==='allow'||decision==='confirm'&&window.confirm('离开会放弃当前素材未保存的标签或备注，继续？')}
defineExpose({isStudioLocked,hasUnsavedWork,allowStudioLeave});
function chooseMedia(id:string){if(metadataBusy.value||batchBusy.value||id===detail.value?.id)return;if(metadataDirty.value&&!window.confirm('放弃当前素材未保存的标签或备注？'))return;selected.value=id}
watch(()=>props.catalog,()=>{if(!metadataDirty.value)resetMetadata()});
resetMetadata();
const canPreview=computed(()=>detail.value?.status==='present'&&detail.value.locator.startsWith('/media/story/')&&!/[\u0000-\u001f\u007f?#%\\]/u.test(detail.value.locator)&&!detail.value.locator.includes('..')&&detail.value.kind!=='subtitle'&&detail.value.kind!=='unknown');
function size(bytes:number|null){return bytes===null?'—':bytes<1024?bytes+' B':bytes<1048576?(bytes/1024).toFixed(1)+' KB':(bytes/1048576).toFixed(1)+' MB'}
</script>
<template>
<section class="panel media-studio">
 <div class="section-title"><div><h2>媒体素材管理</h2><p class="sub">项目素材目录、内置插画、故事历史版本及正式阅读配图引用。</p></div><button type="button" class="quiet" :disabled="busy||browsingLocked" @click="emit('refresh')">重新扫描</button></div>
 <LoadingSkeleton v-if="!catalog&&busy" layout="cards" :rows="6" label="正在扫描素材"/><p v-else-if="!catalog" class="sub">素材目录尚未加载，请刷新。</p>
 <template v-else>
  <div class="media-metrics"><div><small>素材记录</small><strong>{{items.length}}</strong></div><div><small>有内容引用</small><strong>{{items.filter(r=>r.references.length).length}}</strong></div><div><small>未发现引用{{catalog.referenceComplete?'':'（部分）'}}</small><strong>{{items.filter(r=>!r.references.length).length}}</strong></div><div><small>需检查</small><strong>{{items.filter(hasIssues).length}}</strong></div></div>
  <p class="sub">{{catalog.notice}} 已检查 {{catalog.revisionCount}} 个故事版本、{{catalog.readingCount??0}} 篇正式阅读材料、{{catalog.planCount??0}} 个课程档案。{{catalog.referenceComplete?'':'引用扫描不完整，未发现引用不能视为可删除。'}}</p>
  <div class="row media-filters"><input v-model="query" :disabled="browsingLocked" aria-label="搜索素材" placeholder="搜索文件名、路径、文章或等级"><select v-model="kind" :disabled="browsingLocked" aria-label="素材类型"><option value="">全部类型</option><option v-for="(label,key) in labels" :key="key" :value="key">{{label}}</option></select><select v-model="filter" :disabled="browsingLocked" aria-label="引用状态"><option value="">全部状态</option><option value="issues">需检查</option><option value="referenced">有引用</option><option value="unreferenced">未发现引用</option></select></div>
  <div class="row facet-toolbar"><button type="button" class="quiet" :aria-expanded="advanced" @click="advanced=!advanced">高级筛选{{facetCount?'（'+facetCount+'）':''}}</button><button v-if="facetCount" type="button" class="quiet"  :disabled="browsingLocked" @click="clearFacets">清除高级筛选</button></div>
  <div v-show="advanced" class="row media-filters"><select v-model="folder" :disabled="browsingLocked" aria-label="素材目录"><option value="">全部目录</option><option v-for="f in folders" :key="f" :value="f">{{f}}</option></select><select v-model="level" :disabled="browsingLocked" aria-label="引用等级"><option value="">全部等级</option><option v-for="l in levels" :key="l" :value="l">{{l}}</option></select><select v-model="usage" :disabled="browsingLocked" aria-label="素材用途"><option value="">全部用途</option><option v-for="u in usages" :key="u" :value="u">{{roles[u]}}</option></select></div>
  <div v-show="advanced" class="row media-filters"><select v-model="tag" :disabled="browsingLocked" aria-label="自定义标签"><option value="">全部标签</option><option v-for="t in tagOptions" :key="t" :value="t">{{t}}</option></select></div>
  <nav class="source-tabs" aria-label="素材引用来源"><button v-for="tab in sources" :key="tab.id" type="button" class="quiet" :aria-pressed="source===tab.id"  :disabled="browsingLocked" @click="source=tab.id">{{tab.label}} <small>{{sourceCounts[tab.id]}}</small></button></nav>
  <div class="row browser-toolbar"><span class="sub">{{filtered.length}} 条匹配记录</span><button type="button" class="quiet" :disabled="browsingLocked||busy" @click="toggleBackup">{{backupOpen?'返回素材库':'备份与恢复'}}</button><button type="button" class="quiet" :disabled="browsingLocked||busy" :aria-expanded="historyOpen" @click="toggleHistory">操作历史（{{history.length}}）</button><button type="button" class="quiet" :disabled="browsingLocked||busy" @click="toggleTagManager">{{tagManager?'返回素材库':'标签管理'}}</button><button type="button" class="quiet" :disabled="browsingLocked||busy" @click="toggleBatch">{{batchMode?'退出批量管理':'批量管理'}}</button><div class="row" aria-label="浏览模式"><button type="button" class="quiet" :aria-pressed="view==='grid'" @click="view='grid'">网格</button><button type="button" class="quiet" :aria-pressed="view==='list'" @click="view='list'">列表</button></div></div>
  <StudioMediaBackup v-if="backupOpen" :rows="backupRows" :complete="catalog.scanComplete&&catalog.referenceComplete" :disabled="busy||metadataBusy||batchBusy" @busy="backupBusy=$event" @restored="onBackupRestored"/>
  <section v-if="historyOpen" class="batch-tools"><div class="row"><strong>数据库操作历史</strong><button type="button" class="quiet" :disabled="historyLoading||batchBusy" @click="loadHistory">刷新历史</button></div><p class="sub">显示最近20个批次。撤销采用全批次事务，后续修改将阻止撤销。原本无元数据的素材恢复为空标签及备注。</p><LoadingSkeleton v-if="historyLoading" layout="list" label="正在读取操作历史"/><p v-if="historyError" role="alert">{{historyError}}</p><p v-if="!history.length&&!historyLoading&&!historyError" class="sub">暂无批次记录。</p><details v-for="h in history" :key="h.id"><summary>{{h.label}} · {{new Date(h.createdAt).toLocaleString()}} · {{h.items.length}} 项 · {{h.undoneAt?'已撤销':'已提交'}}</summary><button type="button" class="quiet" :disabled="browsingLocked||busy||!!h.undoneAt" @click="undoHistory(h.id)">撤销整个批次</button><div v-for="e in h.items" :key="e.path" class="media-reference"><strong>{{e.path}}</strong><span class="sub">{{e.beforeTags.join('、')||'空'}} → {{e.afterTags.join('、')||'空'}}</span></div></details></section>
  <section v-if="tagManager" class="batch-tools"><div class="row"><strong>标签目录（{{tagStats.length}}）</strong><input v-model="tagQuery" aria-label="搜索标签" placeholder="搜索标签"></div><p class="sub">按当前素材目录中的使用次数排序，最多显示100项。统计范围为已扫描素材。</p><div class="tag-directory"><button v-for="t in matchingTags" :key="t.name" type="button" class="quiet" :aria-pressed="renameFrom===t.name" :disabled="batchBusy" @click="renameFrom=t.name;renameTo=''"><span>{{t.name}}</span><small>{{t.count}} 项</small></button></div><p v-if="!matchingTags.length" class="sub">暂无匹配标签。</p><template v-if="renameFrom"><label>原标签<input :value="renameFrom" readonly></label><label>新标签<input v-model="renameTo" maxlength="40" :disabled="batchBusy" placeholder="输入新名称或已有标签"></label><p class="sub">{{tagOptions.includes(renameTarget)?'合并至已有标签':'重命名标签'}} · 涉及 {{renameRows.length}} 项素材，保留备注与其他标签。</p><p v-if="!catalog?.scanComplete||renameRows.length>40||renameRows.some(r=>r.status!=='present')" role="alert">目录扫描不完整、存在不可编辑素材或超过40项，请先刷新或使用小批量操作。</p><button type="button" :disabled="!renameValid||batchBusy||busy" @click="applyRename">{{batchBusy?'保存中…':'确认重命名 / 合并'}}</button></template><p v-if="batchSummary" role="status">{{batchSummary}}</p><p v-for="r in batchReport" :key="r.path" role="alert">{{r.path}}：{{r.message}}</p></section>
  <section v-if="batchMode" class="batch-tools"><div class="row"><strong>已选 {{batchRows.length}} / 40</strong><button type="button" class="quiet" :disabled="batchBusy" @click="selectPage">选中本页</button><button type="button" class="quiet" :disabled="batchBusy" @click="batchSelection=[]">清空</button></div><div class="row"><select v-model="batchAction" aria-label="批量操作" :disabled="batchBusy"><option value="add">添加标签</option><option value="remove">移除标签</option></select><input v-model="batchInput" aria-label="批量标签" placeholder="标签，逗号分隔" maxlength="600" :disabled="batchBusy"></div><p class="sub">预计修改 {{batchPlan.filter(p=>p.changed).length}} 项；保留其他标签与备注。事务保存；任一素材发生冲突时取消整个批次。</p><p v-if="batchInvalid" role="alert">标签数量或长度超出限制，请调整。</p><button type="button" :disabled="batchBusy||busy||batchInvalid||!batchTags.length||!batchPlan.some(p=>p.changed)" @click="applyBatch">{{batchBusy?'正在保存…':'确认批量修改'}}</button><p v-if="batchSummary" role="status">{{batchSummary}}</p><p v-for="r in batchReport" :key="r.path" role="alert">{{r.path}}：{{r.message}}</p></section>
  <div v-if="visible.length&&!tagManager&&!backupOpen" class="media-workspace" :class="{'grid-workspace':view==='grid','batch-workspace':batchMode}">
   <section class="media-index" aria-label="素材目录"><div :class="{'media-grid':view==='grid'}"><button v-for="r in visible" :key="r.id" type="button" class="quiet media-item" :class="{selected:batchMode?batchSelection.includes(r.id):detail===r}" :aria-pressed="batchMode?batchSelection.includes(r.id):detail===r" :disabled="batchBusy||(batchMode&&r.status!=='present')" @click="batchMode?toggleSelection(r):chooseMedia(r.id)"><template v-if="view==='grid'"><LoadingImage v-if="thumbnail(r)" :src="r.locator" alt="" ratio="4 / 3" fit="cover" @error="failedThumbnails.add(r.id)"/><span v-else class="media-placeholder">{{labels[r.kind]}}</span></template><strong><template v-if="batchMode">{{batchSelection.includes(r.id)?'✓ ':'□ '}}</template>{{r.locator.split('/').pop()}}</strong><small>{{labels[r.kind]}} · {{statuses[r.status]}} · {{r.references.length}} 处引用</small></button></div><div class="row"><button type="button" class="quiet" :disabled="page<=1||browsingLocked" @click="page--">上一页</button><span class="sub">{{page}} / {{pages}}</span><button type="button" class="quiet" :disabled="page>=pages||browsingLocked" @click="page++">下一页</button></div></section>
   <article v-if="detail&&!batchMode" class="media-detail"><h3>{{detail.locator}}</h3><p class="sub">{{labels[detail.kind]}} · {{statuses[detail.status]}} · {{size(detail.bytes)}}</p><p v-if="folderOf(detail)" class="sub">目录：{{folderOf(detail)}}</p><StoryIllustration v-if="detail.kind==='builtin-svg'&&detail.status==='registered'" :art="detail.locator" :caption="detail.locator"/>
    <template v-if="canPreview"><button v-if="!preview" type="button" class="quiet" @click="preview=true">加载预览</button><template v-else><p v-if="previewError" role="alert">浏览器无法加载此素材，请检查部署文件及格式。</p><LoadingImage v-if="detail.kind==='image'||detail.kind==='gif'" :src="detail.locator" alt="素材预览" loading="eager" max-height="360px" @error="previewError=true"/><video v-else-if="detail.kind==='video'" :src="detail.locator" controls preload="metadata" playsinline @error="previewError=true"/><audio v-else-if="detail.kind==='audio'" :src="detail.locator" controls preload="metadata" @error="previewError=true"/><button type="button" class="quiet" @click="preview=false;previewError=false">关闭预览</button></template></template>
    <details v-if="detail.status==='present'" :key="detail.id"><summary>素材标签与备注</summary><div class="tag-editor"><span class="sub">标签 {{tagsDraft.length}} / 12</span><div class="tag-chips"><span v-for="t in tagsDraft" :key="t" class="tag-chip">{{t}} <button type="button" class="quiet" :aria-label="'移除标签 '+t" :disabled="metadataBusy||busy" @click="removeTag(t)">×</button></span></div><div class="row"><input v-model="tagInput" aria-label="添加素材标签" placeholder="输入标签，支持逗号批量添加" maxlength="600" :disabled="metadataBusy||busy" @keydown.enter.prevent="addTags()"><button type="button" class="quiet" :disabled="metadataBusy||busy||!tagInput.trim()" @click="addTags()">添加</button></div><div v-if="suggestedTags.length" class="tag-chips"><small>已有标签：</small><button v-for="t in suggestedTags" :key="t" type="button" class="quiet" :disabled="metadataBusy||busy" @click="addTags(t)">{{t}}</button></div><p v-if="tagError" role="alert">{{tagError}}</p></div><label>备注<textarea v-model="noteDraft" maxlength="500" rows="2" :disabled="metadataBusy||busy"/></label><button type="button" class="quiet" :disabled="metadataBusy||busy||!metadataDirty" @click="saveMetadata">{{metadataBusy?'保存中…':'保存标签与备注'}}</button><button v-if="metadataDirty" type="button" class="quiet" :disabled="metadataBusy||busy" @click="resetMetadata">放弃修改</button><p v-if="metadataDirty" class="sub">有未保存修改；保存或放弃后可继续筛选、分页及刷新。</p><p v-if="metadataError" role="alert">{{metadataError}}</p><p v-else-if="metadataFor(detail)" class="sub">已保存版本 {{metadataFor(detail)?.version}}</p></details>
    <h4>内容引用（{{detail.references.length}}）</h4><p v-if="!detail.references.length" class="sub">当前扫描未发现内容引用；其他模块或未扫描版本仍可能使用。</p>
    <div v-for="(r,i) in detail.references" :key="i" class="media-reference"><strong>{{r.title}} · {{r.level}}</strong><span class="sub">{{roles[r.role]}}<template v-if="r.subject"> · {{r.subject}} · 课程 {{r.planId}}</template><template v-if="r.role==='reading-illustration'"> · {{r.paragraph===0?'开篇':'第 '+r.paragraph+' 段前'}}</template><template v-if="r.version!==null"> · V{{r.version}} · {{r.published?'已发布':'草稿'}} · 第 {{r.scene}} 幕</template></span><span v-for="issue in r.issues" :key="issue" class="sub">{{issue}}</span><button v-if="r.planId" type="button" class="quiet" :disabled="busy||browsingLocked" @click="emit('open-plan',r.planId)">打开课程档案</button><RouterLink v-if="r.documentId" :to="{name:'reading',query:{document:r.documentId}}">打开阅读材料</RouterLink><button v-if="r.chapterId&&r.revisionId" type="button" class="quiet" :disabled="busy" @click="emit('open-revision',r.chapterId,r.revisionId)">打开引用版本</button></div>
   </article>
  </div><div v-else-if="!tagManager&&!backupOpen" class="media-empty"><p class="sub">当前没有匹配素材。</p><button type="button" class="quiet" @click="query='';kind='';filter='';source='all';clearFacets()">清除筛选</button></div>
  <p class="sub">文件维护目录：apps/web/public/media/story/。图片、GIF、视频、音频及 SRT/VTT 文件可盘点；故事编辑器当前支持图片、GIF、视频及静态封面。浏览器临时导入的精听音视频和字幕不在项目文件目录。本页支持标签与备注维护及引用检查，不删除或覆盖素材。</p>
 </template>
</section>
</template>
<style scoped>
.media-studio{min-width:0}.media-metrics{display:grid;grid-template-columns:repeat(auto-fit,minmax(125px,1fr));gap:8px;margin:12px 0}.media-metrics>div{display:grid;gap:5px;padding:10px;border:1px solid #8884;border-radius:8px}.media-metrics strong{font-size:22px}.media-filters{flex-wrap:wrap;margin:12px 0}.media-filters input{flex:1;min-width:150px}.media-workspace{display:grid;grid-template-columns:minmax(180px,280px) minmax(0,1fr);gap:16px}.media-index{max-height:680px;overflow:auto}.media-item.quiet{display:grid;gap:4px;width:100%;text-align:left;background:transparent;color:inherit;white-space:normal;overflow-wrap:anywhere;border-bottom:1px solid #8884;padding:10px}.media-item.selected{background:#5268d815;color:#4056bd}.media-item small{font-weight:400;opacity:.8}.media-detail{min-width:0;overflow-wrap:anywhere}.media-detail img,.media-detail video{display:block;max-width:100%;max-height:360px;margin:10px 0}.media-detail audio{max-width:100%}.media-reference{display:grid;gap:4px;border-top:1px solid #8884;padding:10px 0}.media-reference button{justify-self:start}.media-index .row{flex-wrap:wrap}@media(max-width:850px){.media-workspace{grid-template-columns:1fr}.media-index{max-height:300px}}
.source-tabs{display:flex;gap:4px;flex-wrap:wrap;border-bottom:1px solid #8884;padding-bottom:6px}.source-tabs button[aria-pressed="true"],.browser-toolbar button[aria-pressed="true"]{font-weight:600;box-shadow:inset 0 -2px currentColor}.source-tabs small{opacity:.7}.browser-toolbar{justify-content:space-between;flex-wrap:wrap;margin:8px 0}.grid-workspace{grid-template-columns:minmax(0,3fr) minmax(220px,2fr)}.media-grid{display:grid;grid-template-columns:repeat(auto-fill,minmax(130px,1fr));gap:8px}.media-grid .media-item{border:1px solid #8884;border-radius:8px;align-content:start;min-width:0}.media-grid .media-item.selected{outline:2px solid currentColor;outline-offset:-2px}.media-grid img,.media-placeholder{width:100%;aspect-ratio:4/3;object-fit:cover;border-radius:4px}.media-placeholder{display:grid;place-items:center;background:#8881;font-weight:400}.media-empty{padding:20px;text-align:center}@media(max-width:850px){.grid-workspace{grid-template-columns:1fr}.grid-workspace .media-index{max-height:420px}}.facet-toolbar{flex-wrap:wrap;margin-bottom:6px}.media-filters select{max-width:100%;min-width:0}.tag-editor{display:grid;gap:8px;margin:8px 0}.tag-chips{display:flex;flex-wrap:wrap;gap:6px;align-items:center}.tag-chip{display:inline-flex;align-items:center;gap:4px;padding:3px 8px;border:1px solid #8884;border-radius:16px;overflow-wrap:anywhere}.tag-chip button{padding:2px 4px}.tag-editor .row input{flex:1;min-width:0}.batch-tools{display:grid;gap:8px;padding:12px;border:1px solid #8884;border-radius:8px;margin:8px 0}.batch-tools .row{flex-wrap:wrap}.batch-tools input{flex:1;min-width:140px}.media-workspace.batch-workspace{grid-template-columns:minmax(0,1fr)}.tag-directory{display:grid;grid-template-columns:repeat(auto-fill,minmax(140px,1fr));gap:6px;max-height:300px;overflow:auto}.tag-directory button{display:flex;justify-content:space-between;gap:6px;overflow-wrap:anywhere;text-align:left}.tag-directory button[aria-pressed="true"]{outline:2px solid currentColor}</style>
