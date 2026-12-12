<script setup lang="ts">
import StudioPagination from './StudioPagination.vue';
import LoadingSkeleton from './LoadingSkeleton.vue';
import {computed,onMounted,onBeforeUnmount,ref,watch} from 'vue';
import StudioReviewEditor from './StudioReviewEditor.vue';
import StudioDialog from './StudioDialog.vue';
import StudioAssetRegistry from './StudioAssetRegistry.vue';
import StudioInteractiveAssets from './StudioInteractiveAssets.vue';
import StudioReadingLabManager from './StudioReadingLabManager.vue';
import type {StudioTab} from './content-studio';
import {statusLabels,priorityLabels,statuses,priorities,initialReview,parseReview,type Status,type Priority,type Review} from './studio-review-rules';
import {catalogRows,filterCatalog,filterReviews,kindLabels,stateLabels,type CatalogRow,type CatalogKind,type CatalogState,type CatalogRemote} from './studio-catalog';
import {decodeDraftCache,draftCacheKey,type DraftEntry} from './curation-drafts';
import type {CreationAsset,CreationLevel} from './studio-library';
import {reviewStudioCandidate} from './studio-candidate';
type Chapter=Parameters<typeof catalogRows>[3][number];
type ExerciseDetail={id:string;assetId:string;version:number;level:CreationLevel;publishedAt:string|null;isLatest:boolean;candidate:unknown};
const props=defineProps<{assets:CreationAsset[];chapters:Chapter[];banks:{id:string;name:string}[];localIssue:string;disabled:boolean}>();
const emit=defineEmits<{candidate:[id:string];bank:[id:string];chapter:[id:string,version?:number];busy:[value:boolean];dirty:[value:boolean];refresh:[ ];navigate:[tab:StudioTab]}>();
const remote=ref<CatalogRemote|null>(null),drafts=ref<DraftEntry[]>([]),localError=ref(''),error=ref(''),notice=ref(''),busy=ref(false);
const query=ref(''),kind=ref<CatalogKind|'all'>('all'),state=ref<CatalogState|'all'>('all'),level=ref(''),queue=ref(false),page=ref(1);
const detail=ref<ExerciseDetail|null>(null),confirmed=ref(false);
const databaseView=ref(false),registryView=ref(false),interactiveView=ref(false),labView=ref(false);
type DatabasePage={items:CatalogRow[];total:number;page:number;pages:number};
const databaseResult=ref<DatabasePage|null>(null),appliedQuery=ref(''),databaseStale=ref(false);
function databaseParams(){return new URLSearchParams({q:query.value.trim(),kind:kind.value,state:state.value,level:level.value,status:reviewStatus.value,priority:priority.value,tag:tag.value.trim(),queue:queue.value?'1':'0'}).toString()}
async function loadDatabase(target=1,params=databaseParams()){
 databaseStale.value=true;
 databaseResult.value=await request<DatabasePage>('/content-catalog/page?'+params+'&page='+target);
 appliedQuery.value=params;page.value=databaseResult.value.page;
 await loadReviews();databaseStale.value=false;
}
function searchDatabase(){if(locked.value||!closeReview())return;closeDetail();void run(()=>loadDatabase())}
function changePage(target:number){if(databaseView.value){if(locked.value||!closeReview())return;closeDetail();void run(()=>loadDatabase(target,appliedQuery.value))}else page.value=target}
function openDatabase(){if(locked.value||databaseView.value||!closeReview()||labView.value&&!closeLab())return;closeDetail();registryView.value=false;interactiveView.value=false;labView.value=false;databaseView.value=true;queue.value=false;resetFilters();databaseResult.value=null;void run(()=>loadDatabase())}
type InventoryRow={id:string;label:string;total:number;note?:string};
type CountSource={collection:'database'|'fixedContent'|'fixedTraining'|'media';id:string};
type RegistryRow={id:string;label:string;scope:string;storage:string;status:string;priority:'P0'|'P1'|'P2';sourceFiles:string[];databaseModels:string[];relatedHistoryModels?:string[];countSources?:CountSource[];consumers:string[];currentEntry:string;currentCapabilities:string[];gaps:string[];historyPolicy:string};
type Inventory={asOf:string;registrySummary:{total:number;byStatus:Record<string,number>;byPriority:Record<string,number>};registry:RegistryRow[];database:InventoryRow[];fixedContent:InventoryRow[];fixedTraining:InventoryRow[];media:InventoryRow[];mediaScanComplete:boolean};
const inventory=ref<Inventory|null>(null),inventoryBusy=ref(false),inventoryError=ref('');
async function readInventory(){
 if(inventoryBusy.value)return;
 inventoryBusy.value=true;inventoryError.value='';
 try{inventory.value=await request<Inventory>('/content-inventory')}
 catch(e){inventoryError.value=e instanceof Error?e.message:'资产统计读取失败'}
 finally{inventoryBusy.value=false}
}
type Summary=Review&{targetKey:string;version:number;updatedAt:string};
const summaries=ref<Record<string,Summary>>({}),loadedReviewKeys=ref<string[]>([]),reviewReady=ref(false),reviewError=ref(''),reviewBusy=ref(false),reviewDirty=ref(false),selectedReview=ref<{key:string;title:string}|null>(null),reviewStatus=ref<Status|'all'>('all'),priority=ref<Priority|'all'>('all'),tag=ref('');
const rows=computed(()=>databaseView.value?(databaseResult.value?.items??[]):catalogRows(props.assets,drafts.value,props.banks,props.chapters,remote.value));
const completeReviews=computed(()=>!databaseStale.value&&reviewReady.value&&rows.value.every(row=>!row.reviewKey||loadedReviewKeys.value.includes(row.reviewKey)));
const visible=computed(()=>{if(databaseView.value)return rows.value;const list=filterCatalog(rows.value,{query:query.value,kind:kind.value,state:state.value,level:level.value,queue:queue.value});return completeReviews.value?filterReviews(list,summaries.value,reviewStatus.value,priority.value,tag.value):list});
const pageSize=25,pages=computed(()=>databaseView.value?(databaseResult.value?.pages??1):Math.max(1,Math.ceil(visible.value.length/pageSize)));
const paged=computed(()=>databaseView.value?visible.value:visible.value.slice((page.value-1)*pageSize,page.value*pageSize));
const databasePending=computed(()=>databaseView.value&&(databaseStale.value||databaseParams()!==appliedQuery.value));
const selectedKeys=ref<string[]>([]),batchPriority=ref<Priority>('high');
type BatchPreview={token:string;changed:number;items:{key:string;expectedVersion:number;from:Priority;to:Priority;changed:boolean}[]};
const batchPreview=ref<BatchPreview|null>(null);
const selectable=computed(()=>paged.value.flatMap(row=>row.reviewKey?[row.reviewKey]:[]));
const batchEnabled=computed(()=>completeReviews.value&&!locked.value&&!databasePending.value&&!selectedReview.value&&!detail.value);
const selectedRows=computed(()=>paged.value.filter(row=>row.reviewKey&&selectedKeys.value.includes(row.reviewKey)));
function clearSelection(){selectedKeys.value=[];batchPreview.value=null}
function toggleSelection(key:string){if(!batchEnabled.value||!selectable.value.includes(key))return;batchPreview.value=null;selectedKeys.value=selectedKeys.value.includes(key)?selectedKeys.value.filter(k=>k!==key):[...selectedKeys.value,key]}
function togglePage(){if(!batchEnabled.value)return;batchPreview.value=null;selectedKeys.value=selectedKeys.value.length===selectable.value.length?[]:[...selectable.value]}
function batchInput(){return {priority:batchPriority.value,targets:selectedKeys.value.map(key=>({key,expectedVersion:summaries.value[key]?.version??0}))}}
function previewBatch(){if(!batchEnabled.value||!selectedKeys.value.length)return;const input=batchInput();void run(async()=>{batchPreview.value=await request<BatchPreview>('/content-review/batch/preview',input)})}
function applyBatch(){const plan=batchPreview.value;if(!batchEnabled.value||!plan?.changed)return;const input=batchInput();void run(async()=>{try{const result=await request<{changed:number;items:Summary[]}>('/content-review/batch/execute',{...input,token:plan.token,confirmed:true});summaries.value={...summaries.value,...Object.fromEntries(result.items.map(x=>[x.targetKey,x]))};clearSelection();notice.value='已批量修改 '+result.changed+' 项优先级';if(databaseView.value){try{await loadDatabase(page.value,appliedQuery.value)}catch{databaseStale.value=true;reviewError.value='批量已保存，目录刷新失败。'}}}catch(e){clearSelection();reviewReady.value=false;reviewError.value='批量修改未确认，请刷新资产后重试。';throw e}})}
watch([query,kind,state,level,queue,reviewStatus,priority,tag,page,databaseView],clearSelection);
watch(()=>selectable.value.join('\u001f'),clearSelection);
watch(batchPriority,()=>{batchPreview.value=null});
const queueCount=computed(()=>rows.value.filter(r=>r.state==='draft'||r.state==='candidate').length);
const reviewFilterCount=computed(()=>Number(reviewStatus.value!=='all')+Number(priority.value!=='all')+Number(!!tag.value.trim()));
function resetFilters(){query.value='';kind.value='all';state.value='all';level.value='';reviewStatus.value='all';priority.value='all';tag.value=''}
function selectView(value:boolean){if(labView.value){if(locked.value||!closeLab())return;resetFilters();queue.value=value;void run(load)}else if(registryView.value||interactiveView.value){if(locked.value||!closeReview())return;registryView.value=false;interactiveView.value=false;closeDetail();resetFilters();queue.value=value;void run(load)}else if(databaseView.value){if(locked.value||!closeReview())return;closeDetail();registryView.value=false;interactiveView.value=false;labView.value=false;databaseView.value=false;databaseStale.value=false;resetFilters();queue.value=value;void run(load)}else{queue.value=value;state.value='all'}}
function openRegistry(){if(locked.value||registryView.value||!closeReview()||labView.value&&!closeLab())return;closeDetail();clearSelection();interactiveView.value=false;labView.value=false;databaseView.value=false;databaseStale.value=false;queue.value=false;registryView.value=true;if(!inventory.value)void readInventory()}
function closeLab(){if(reviewDirty.value&&!window.confirm('放弃尚未保存的阅读审核修改？'))return false;labView.value=false;childDirty(false);return true}
function openLab(){if(locked.value||labView.value||!closeReview())return;closeDetail();clearSelection();databaseView.value=false;registryView.value=false;interactiveView.value=false;labView.value=true;databaseStale.value=false;queue.value=false}
function openInteractive(){if(locked.value||interactiveView.value||!closeReview()||labView.value&&!closeLab())return;closeDetail();clearSelection();databaseView.value=false;registryView.value=false;labView.value=false;interactiveView.value=true;databaseStale.value=false;}
function closeDetail(){if(!locked.value){detail.value=null;confirmed.value=false}}
function formatDate(value:string|null){return value?new Date(value).toLocaleDateString('zh-CN'):'—'}
function actionLabel(row:CatalogRow){return row.action==='exercise'?'查看版本':row.action==='bank'?'词库建卡':row.action==='chapter'?'打开章节':row.action==='reading'?'打开阅读':'编辑候选'}
const locked=computed(()=>props.disabled||busy.value||reviewBusy.value);
function childBusy(value:boolean){reviewBusy.value=value;emit('busy',value)}
function childDirty(value:boolean){reviewDirty.value=value;emit('dirty',value)}
function summary(row:CatalogRow){return row.reviewKey?summaries.value[row.reviewKey]:undefined}
function canEditPriority(row:CatalogRow){return !!row.reviewKey&&completeReviews.value&&!locked.value&&!selectedReview.value&&!detail.value&&!databasePending.value&&!selectedKeys.value.length}
function editPriority(row:CatalogRow,event:Event){
 const input=event.target as HTMLSelectElement,key=row.reviewKey,prior=summary(row),value=input.value as Priority;
 input.value=prior?.priority??'normal';
 if(!key||!canEditPriority(row)||!priorities.includes(value)||value===(prior?.priority??'normal'))return;
 const base:Review=prior?{status:prior.status,priority:prior.priority,tags:prior.tags,checks:prior.checks,note:prior.note}:initialReview();
 void run(async()=>{
  try{
   const review=parseReview({...base,priority:value},base);
   const saved=await request<Summary|null>('/content-review/save',{key,expectedVersion:prior?.version??0,review});
   if(!saved)throw Error('审核记录未返回，请刷新资产');
   summaries.value={...summaries.value,[key]:saved};notice.value='已保存优先级：'+row.title;
   if(databaseView.value){try{await loadDatabase(page.value,appliedQuery.value)}catch{databaseStale.value=true;reviewError.value='优先级已保存，目录刷新失败。'}}
  }catch(e){reviewReady.value=false;reviewError.value='行内编辑未确认，请刷新资产后重试。';throw e}
 });
}
const reviewSequence=ref<{key:string;title:string}[]>([]);
const reviewIndex=computed(()=>reviewSequence.value.findIndex(x=>x.key===selectedReview.value?.key));
const canReviewPrev=computed(()=>reviewIndex.value>0);
const canReviewNext=computed(()=>reviewIndex.value>=0&&reviewIndex.value+1<reviewSequence.value.length);
function closeReview(){if(locked.value||reviewDirty.value&&!window.confirm('放弃尚未保存的审核修改？'))return false;selectedReview.value=null;reviewSequence.value=[];childDirty(false);return true}
function showReview(row:CatalogRow){if(!row.reviewKey||locked.value||selectedReview.value?.key===row.reviewKey||!closeReview())return;closeDetail();clearSelection();reviewSequence.value=paged.value.flatMap(r=>r.reviewKey?[{key:r.reviewKey,title:r.title}]:[]);selectedReview.value={key:row.reviewKey,title:row.title}}
function moveReview(step:number){if(locked.value||databasePending.value||!selectedReview.value)return;const next=reviewSequence.value[reviewIndex.value+step];if(!next||reviewDirty.value&&!window.confirm('放弃尚未保存的审核修改？'))return;childDirty(false);selectedReview.value=next}
function receiveReview(value:Summary|null){const key=selectedReview.value?.key;if(!key)return;const next={...summaries.value};if(value)next[key]=value;else delete next[key];summaries.value=next}
const review=computed(()=>detail.value?reviewStudioCandidate(JSON.stringify(detail.value.candidate),'exercise',detail.value.level):null);
watch([query,kind,state,level,queue,reviewStatus,priority,tag],()=>{if(!databaseView.value)page.value=1});
watch(pages,n=>page.value=Math.min(page.value,n));
function readDrafts(){try{drafts.value=decodeDraftCache(window.localStorage.getItem(draftCacheKey));localError.value=''}catch{drafts.value=[];localError.value='本机建卡草稿无法读取，计数不可用；原缓存保留。'}}
function storageChanged(event:StorageEvent){if(event.key===draftCacheKey||event.key===null)readDrafts()}
onMounted(()=>{readDrafts();window.addEventListener('storage',storageChanged);void run(load)});
onBeforeUnmount(()=>{window.removeEventListener('storage',storageChanged);emit('dirty',false)});
async function request<T>(path:string,body?:unknown):Promise<T>{
 const res=await fetch('/api/cms/story'+path,{method:body===undefined?'GET':'POST',headers:{'Content-Type':'application/json','X-Lingo-Local-Studio':'1'},...(body===undefined?{}:{body:JSON.stringify(body)})});
 const data=await res.json().catch(()=>null);
 if(!res.ok)throw Error(Array.isArray(data?.message)?data.message.join('；'):data?.message||'目录读取失败');
 return data as T;
}
async function run(fn:()=>Promise<void>){if(locked.value)return;busy.value=true;emit('busy',true);error.value='';notice.value='';try{await fn()}catch(e){error.value=e instanceof Error?e.message:'操作失败'}finally{busy.value=false;emit('busy',false)}}
async function loadReviews(){clearSelection();reviewReady.value=false;reviewError.value='';try{const keys=[...new Set(rows.value.flatMap(row=>row.reviewKey?[row.reviewKey]:[]))],all:Summary[]=[];for(let i=0;i<keys.length;i+=500)all.push(...await request<Summary[]>('/content-review/lookup',{keys:keys.slice(i,i+500)}));summaries.value=Object.fromEntries(all.map(r=>[r.targetKey,r]));loadedReviewKeys.value=keys;reviewReady.value=true}catch(e){reviewError.value=e instanceof Error?e.message:'审核记录读取失败'}}
async function load(){if(databaseView.value){await loadDatabase(page.value,appliedQuery.value||databaseParams());return}remote.value=await request<CatalogRemote>('/content-catalog');await loadReviews()}
async function refresh(){if(locked.value||!closeReview())return;closeDetail();readDrafts();await run(load);emit('refresh')}
function open(row:CatalogRow){
 if(locked.value||!closeReview())return;
 closeDetail();
 if(row.action==='candidate'){emit('candidate',row.id);return}
 if(row.action==='bank'){emit('bank',row.id);return}
 if(row.action==='chapter'){emit('chapter',row.id,row.version);return}
 if(row.action==='exercise')void run(async()=>{detail.value=null;confirmed.value=false;detail.value=await request<ExerciseDetail>('/content-catalog/exercise/'+encodeURIComponent(row.id))});
}
function publish(){
 const item=detail.value;
 if(locked.value||!item?.isLatest||item.publishedAt||!review.value?.candidate||!confirmed.value||!window.confirm('发布当前数据库练习草稿？旧版本及成绩继续保留。'))return;
 void run(async()=>{
  await request('/exercise/'+encodeURIComponent(item.assetId)+'/publish',{version:item.version,confirmed:true});
  confirmed.value=false;detail.value=null;notice.value='练习已发布。';
  try{await load()}catch(e){error.value='已发布，目录刷新失败：'+(e instanceof Error?e.message:'请重试')}
 });
}
</script>
<template>
<section class="panel content-catalog" aria-label="内容资产与审核队列">
 <header class="catalog-heading"><h2>内容资产</h2><button type="button" class="quiet" :disabled="locked" @click="refresh">刷新资产</button></header>
 <p v-if="localIssue" class="error" role="alert">{{localIssue}}</p><p v-if="localError" class="error" role="alert">{{localError}}</p><p v-if="error" class="error" role="alert">{{error}}</p><p v-if="notice" role="status">{{notice}}</p>
 <p v-if="!databaseView&&!registryView&&!interactiveView&&!labView&&!remote" class="catalog-warning" role="status">{{busy?'正在读取数据库目录；暂显示本机资料和章节。':'数据库目录尚未读取成功；暂显示本机资料和章节。'}}</p>
 <p v-else-if="!databaseView&&!registryView&&!interactiveView&&!labView&&remote&&(remote.limited||error)" class="catalog-warning" role="status">{{remote.limited?'部分数据库记录超过每类 '+remote.limit+' 条加载上限。':''}}{{error?' 目录可能为上次成功读取的缓存。':''}}</p>
 <div class="catalog-views" aria-label="资产视图"><button type="button" class="quiet" :aria-pressed="!databaseView&&!registryView&&!interactiveView&&!labView&&!queue" :class="{active:!databaseView&&!registryView&&!interactiveView&&!labView&&!queue}" @click="selectView(false)">全部资产 <span v-if="!databaseView&&!registryView&&!interactiveView&&!labView">{{rows.length}}</span></button><button type="button" class="quiet" :aria-pressed="!databaseView&&!registryView&&!interactiveView&&!labView&&queue" :class="{active:!databaseView&&!registryView&&!interactiveView&&!labView&&queue}" @click="selectView(true)">审核队列 <span v-if="!databaseView&&!registryView&&!interactiveView&&!labView">{{queueCount}}</span></button><button type="button" class="quiet" :aria-pressed="databaseView" :class="{active:databaseView}" :disabled="locked" @click="openDatabase">数据库全量</button><button type="button" class="quiet" :aria-pressed="registryView" :class="{active:registryView}" :disabled="locked" @click="openRegistry">内容资产注册表 <span v-if="inventory">{{inventory.registrySummary.total}}</span></button><button type="button" class="quiet" :aria-pressed="interactiveView" :class="{active:interactiveView}" :disabled="locked" @click="openInteractive">互动内容 <span>6 类</span></button><button type="button" class="quiet" :aria-pressed="labView" :class="{active:labView}" :disabled="locked" @click="openLab">固定阅读</button></div>
 <StudioAssetRegistry v-if="registryView" :inventory="inventory" :busy="inventoryBusy" :error="inventoryError" @refresh="readInventory" @navigate="emit('navigate',$event)"/>
 <StudioInteractiveAssets v-if="interactiveView" />
 <StudioReadingLabManager v-if="labView" @busy="childBusy" @dirty="childDirty" @refresh="run(load)" @close="closeLab"/>
 <div v-if="!registryView&&!interactiveView&&!labView" class="catalog-toolbar">
  <input v-model="query" aria-label="搜索资产" @keydown.enter.prevent="databaseView&&searchDatabase()" placeholder="搜索标题、词库或 ID">
  <select v-model="kind" aria-label="类型"><option value="all">全部类型</option><option v-for="(label,value) in kindLabels" :key="value" :value="value">{{label}}</option></select>
  <select v-model="state" aria-label="状态"><option value="all">全部状态</option><option value="candidate">本机候选</option><option value="draft">待审核草稿</option><template v-if="!queue"><option value="published">已发布</option><option value="saved">已保存批次</option><option value="undone">已撤销批次</option><option v-if="databaseView" value="history">历史草稿</option></template></select>
  <select v-model="level" aria-label="等级"><option value="">全部等级</option><option v-for="l in ['A1','A2','B1','B2','C1','C2']" :key="l" :value="l">{{l}}</option></select>
  <button type="button" class="quiet" @click="resetFilters">清除筛选</button><button v-if="databaseView" type="button" :disabled="locked" @click="searchDatabase">搜索数据库</button>
 </div>
 <details v-if="!registryView&&!interactiveView&&!labView" class="catalog-extra"><summary>审核筛选<span v-if="reviewFilterCount"> · {{reviewFilterCount}}</span></summary><div class="catalog-toolbar">
  <select v-model="reviewStatus" aria-label="审核状态" :disabled="!databaseView&&!completeReviews"><option value="all">全部审核状态</option><option v-for="s in statuses" :key="s" :value="s">{{statusLabels[s]}}</option></select>
  <select v-model="priority" aria-label="优先级" :disabled="!databaseView&&!completeReviews"><option value="all">全部优先级</option><option v-for="p in priorities" :key="p" :value="p">{{priorityLabels[p]}}</option></select>
  <input v-model="tag" aria-label="分类标签" :disabled="!databaseView&&!completeReviews" placeholder="筛选分类标签">
 </div></details>
 <p v-if="!registryView&&!labView&&databasePending" class="catalog-warning" role="status">数据库筛选尚未应用或读取未完成。点击搜索数据库更新结果。</p>
 <p v-if="!registryView&&!labView&&reviewError" class="error" role="alert">审核元数据：{{reviewError}}</p><p v-else-if="!labView&&reviewReady&&!completeReviews" class="catalog-warning">资产版本已变化，请刷新资产以重新读取审核状态。</p>
 <div v-if="!registryView&&!interactiveView&&!labView" class="catalog-workspace" :class="{'with-detail':selectedReview||detail}">
  <div class="catalog-data">
   <div v-if="selectedKeys.length" class="catalog-bulk" aria-label="批量操作"><strong>已选 {{selectedKeys.length}} 项</strong><select v-model="batchPriority" aria-label="批量优先级" :disabled="!batchEnabled"><option v-for="p in priorities" :key="p" :value="p">{{priorityLabels[p]}}</option></select><button type="button" :disabled="!batchEnabled" @click="previewBatch">预览修改</button><button type="button" class="quiet" :disabled="locked" @click="clearSelection">取消选择</button></div>
   <StudioDialog v-if="batchPreview" title="批量修改预览" title-id="catalog-batch-title" :busy="locked" @dismiss="batchPreview=null"><strong>{{batchPreview.changed}} 项将修改 · {{batchPreview.items.length-batchPreview.changed}} 项保持原样</strong><ul class="catalog-batch-list"><li v-for="item in batchPreview.items" :key="item.key">{{selectedRows.find(row=>row.reviewKey===item.key)?.title||item.key}} · {{priorityLabels[item.from]}} → {{priorityLabels[item.to]}}</li></ul><template #actions><button type="button" class="quiet" :disabled="locked" @click="batchPreview=null">取消预览</button><button type="button" :disabled="!batchEnabled||!batchPreview.changed" @click="applyBatch">确认批量修改</button></template></StudioDialog>
   <LoadingSkeleton v-if="busy&&!remote&&!paged.length" layout="list" label="正在读取资产" />
   <div v-else class="catalog-scroll" tabindex="0" role="region" aria-label="资产表格，可横向滚动">
    <table class="catalog-table">
     <thead><tr><th scope="col" class="catalog-select"><input type="checkbox" aria-label="选择本页全部审核对象" :disabled="!batchEnabled||!selectable.length" :checked="selectable.length>0&&selectedKeys.length===selectable.length" :indeterminate="selectedKeys.length>0&&selectedKeys.length<selectable.length" @change="togglePage"></th><th scope="col">名称</th><th scope="col">类型</th><th scope="col">状态</th><th scope="col">等级</th><th scope="col">审核</th><th scope="col">优先级</th><th scope="col">来源</th><th scope="col">日期</th><th scope="col">操作</th></tr></thead>
     <tbody><tr v-for="row in paged" :key="row.key" :class="{'selected':selectedReview?.key===row.reviewKey&&!!row.reviewKey}" >
      <td class="catalog-select"><input v-if="row.reviewKey" type="checkbox" :aria-label="'选择：'+row.title" :disabled="!batchEnabled" :checked="selectedKeys.includes(row.reviewKey)" @change="toggleSelection(row.reviewKey)"></td><td><span class="catalog-name" :title="row.title+' · '+row.detail">{{row.title}}</span></td>
      <td>{{kindLabels[row.kind]}}</td><td>{{stateLabels[row.state]}}</td><td>{{row.level||'—'}}</td>
      <td><button v-if="row.reviewKey" type="button" class="quiet catalog-cell-action" :aria-label="'审核记录：'+row.title" :disabled="locked" @click="showReview(row)">{{reviewReady&&loadedReviewKeys.includes(row.reviewKey)?statusLabels[summary(row)?.status??'pending']:'查看'}}</button><span v-else>—</span></td>
      <td><select v-if="row.reviewKey&&reviewReady&&loadedReviewKeys.includes(row.reviewKey)" class="catalog-priority" :aria-label="'优先级：'+row.title" :value="summary(row)?.priority??'normal'" :disabled="!canEditPriority(row)" @change="editPriority(row,$event)"><option v-for="p in priorities" :key="p" :value="p">{{priorityLabels[p]}}</option></select><span v-else>—</span></td>
      <td>{{row.source==='local'?'本机':'数据库'}}</td><td :title="row.updatedAt||''">{{formatDate(row.updatedAt)}}</td>
      <td><RouterLink v-if="row.action==='reading'&&!locked" :to="{name:'reading',query:{document:row.id}}">打开阅读</RouterLink><button v-else type="button" class="quiet catalog-cell-action" :disabled="locked||row.action==='reading'||row.action==='bank'&&!banks.some(b=>b.id===row.id)" @click="open(row)">{{actionLabel(row)}}</button></td>
     </tr><tr v-if="!paged.length"><td colspan="10" class="catalog-empty">{{busy?'正在读取资产…':'当前范围没有匹配记录。'}}</td></tr></tbody>
    </table>
   </div>
   <div v-if="!registryView&&!interactiveView&&!labView" class="catalog-footer"><span v-if="databaseView">数据库匹配 {{databaseResult?.total??'—'}} 项 · 本页 {{paged.length}} 项</span><span v-else>已加载 {{rows.length}} 项 · 匹配 {{visible.length}} 项</span><StudioPagination :page="page" :pages="pages" :total="databaseView?(databaseResult?.total??0):visible.length" :disabled="locked||databasePending" @change="changePage"/></div>
  </div>
  <div v-if="selectedReview||detail" class="catalog-drawer" role="complementary" aria-label="资产详情">
   <section v-if="selectedReview"><div class="catalog-review-nav"><span v-if="reviewIndex>=0" class="catalog-review-position">{{reviewIndex+1}} / {{reviewSequence.length}}</span><button type="button" class="quiet" :disabled="locked||databasePending||!canReviewPrev" @click="moveReview(-1)">上一条审核</button><button type="button" class="quiet" :disabled="locked||databasePending||!canReviewNext" @click="moveReview(1)">下一条审核</button><button type="button" class="quiet" :disabled="locked" @click="closeReview">关闭审核记录</button></div><StudioReviewEditor :key="selectedReview.key" :target-key="selectedReview.key" :title="selectedReview.title" :disabled="disabled||busy" :can-advance="canReviewNext&&!databasePending" @busy="childBusy" @dirty="childDirty" @saved="receiveReview" @advance="moveReview(1)"/></section>
 <section v-if="detail" class="catalog-review"><div class="section-title"><h3>训练版本 V{{detail.version}} · {{detail.publishedAt?'已发布':'草稿'}}</h3><button type="button" class="quiet" :disabled="locked" @click="closeDetail">关闭</button></div>
  <template v-if="review?.candidate"><strong>{{review.candidate.title}} · {{detail.level}}</strong><article v-for="(q,i) in review.candidate.questions" :key="i"><p>{{i+1}}. {{q.prompt}}</p><p v-for="(option,j) in q.options" :key="j" :class="{correct:j===q.answer}">{{j+1}}. {{option}}{{j===q.answer?' · 正确答案':''}}</p><p class="sub">{{q.explanation}}</p></article>
  <template v-if="detail.isLatest&&!detail.publishedAt"><label class="catalog-confirm"><input type="checkbox" v-model="confirmed" :disabled="locked"> 已逐题核对题干、选项、答案及目标等级</label><button type="button" :disabled="locked||!confirmed" @click="publish">发布当前数据库草稿</button></template><p v-else-if="!detail.publishedAt" class="sub">已有更新版本，请刷新目录后审核最新草稿。</p></template><p v-else class="error">版本结构校验失败，请返回原创作资料修订。</p>
  <button v-if="assets.some(a=>a.id===detail?.assetId)" type="button" class="quiet" :disabled="locked" @click="emit('candidate',detail.assetId)">编辑关联本机候选</button>
 </section>

  </div>
 </div>
 <details v-if="!registryView&&!interactiveView&&!labView" class="catalog-scope"><summary>全库资产数量</summary>
  <p>按实体分别计数。历史、关联和子集存在重叠；不合计为覆盖率。固定内容与固定训练分开统计；本机候选与磁盘文件需要独立来源适配器。</p>
  <button type="button" class="quiet" :disabled="inventoryBusy" @click="readInventory">{{inventoryBusy?'读取中…':'读取全库数量'}}</button>
  <p v-if="inventoryError" role="alert" class="error">{{inventoryError}}</p>
  <template v-if="inventory">
   <p>统计时间：{{new Date(inventory.asOf).toLocaleString('zh-CN')}}{{inventoryError?'（上次成功读取）':''}}</p>
   <table class="inventory-table" aria-label="数据库资产数量"><thead><tr><th scope="col">数据库实体</th><th scope="col">记录数</th></tr></thead><tbody><tr v-for="row in inventory.database" :key="row.id"><td>{{row.label}}</td><td>{{row.total.toLocaleString('zh-CN')}}</td></tr></tbody></table>
   <table class="inventory-table" aria-label="固定内容数量"><thead><tr><th scope="col">固定内容</th><th scope="col">数量</th></tr></thead><tbody><tr v-for="row in inventory.fixedContent" :key="row.id"><td>{{row.label}}<small v-if="row.note"> · {{row.note}}</small></td><td>{{row.total.toLocaleString('zh-CN')}}</td></tr></tbody></table>
   <table class="inventory-table" aria-label="固定训练数量"><thead><tr><th scope="col">固定训练</th><th scope="col">题目数</th></tr></thead><tbody><tr v-for="row in inventory.fixedTraining" :key="row.id"><td>{{row.label}}</td><td>{{row.total.toLocaleString('zh-CN')}}</td></tr></tbody></table>
  </template>
 </details>
 <details class="catalog-scope"><summary>数据范围与版本说明</summary><p>全部资产与审核队列为本机及最近数据库记录（每类最多 {{remote?.limit??100}} 条）；数据库全量视图分页搜索全部故事、练习修订、CMS 发布阅读和建卡批次，历史草稿单独标记。审核记录绑定具体数据库版本或批次，审核与发布独立；本机候选与已发布版本分别展示。媒体和固定训练内容仍在各自模块管理。</p></details>
</section>
</template>
<style scoped>
.content-catalog{min-width:0;padding:12px;--catalog-border:#e2e5e9;--catalog-muted:#636b77;--catalog-accent:#4358c4;font-size:14px}
.catalog-heading{display:flex;align-items:center;justify-content:space-between;gap:8px;margin-bottom:8px}.catalog-heading h2{font-size:18px;margin:0;font-weight:600}
.catalog-views{display:flex;gap:12px;border-bottom:1px solid var(--catalog-border);margin-bottom:8px}
.catalog-views .quiet{border:0;border-radius:0;background:transparent;color:var(--catalog-muted);padding:8px 2px;border-bottom:2px solid transparent;font-size:14px}
.catalog-views .active{border-bottom-color:var(--catalog-accent);color:var(--catalog-accent);font-weight:600}
.catalog-views span{font-variant-numeric:tabular-nums;font-size:12px;color:var(--catalog-muted);margin-left:3px}
.catalog-toolbar{display:flex;align-items:center;gap:6px;flex-wrap:wrap;margin:6px 0}
.catalog-toolbar input,.catalog-toolbar select,.catalog-toolbar button,.catalog-heading button{min-width:0;width:auto;min-height:32px;box-sizing:border-box;padding:5px 8px;font-size:13px;border-radius:5px}
.catalog-toolbar input{flex:1 1 160px;max-width:300px}.catalog-toolbar select{flex:0 1 auto}
.catalog-extra,.catalog-scope{font-size:13px;color:var(--catalog-muted);margin:6px 0}.catalog-extra summary,.catalog-scope summary{cursor:pointer;width:fit-content}.catalog-scope p{margin:6px 0;line-height:1.5}
.inventory-table{border-collapse:collapse;width:100%;max-width:560px;margin:8px 0;font-size:13px}.inventory-table th,.inventory-table td{padding:6px 8px;border-bottom:1px solid var(--catalog-border);text-align:left}.inventory-table th:last-child,.inventory-table td:last-child{text-align:right;font-variant-numeric:tabular-nums}.inventory-table th{font-weight:500;background:#f7f8fa}
.catalog-warning{padding:7px 9px;border-left:2px solid #b98532;background:#b985320d;margin:6px 0;font-size:13px}
.catalog-workspace{display:grid;grid-template-columns:minmax(0,1fr);gap:12px;min-width:0}
.catalog-workspace.with-detail{grid-template-columns:minmax(0,1fr) minmax(360px,480px)}
.catalog-data,.catalog-drawer{min-width:0}.catalog-scroll{overflow-x:auto;max-width:100%;border:1px solid var(--catalog-border);border-radius:5px}
.catalog-table{border-collapse:separate;border-spacing:0;width:100%;min-width:900px;table-layout:fixed;text-align:left;font-size:13px}
.catalog-table th,.catalog-table td{height:36px;box-sizing:border-box;border-bottom:1px solid var(--catalog-border);padding:0 8px;white-space:nowrap;text-align:left;overflow:hidden;text-overflow:ellipsis}
.catalog-table th{height:32px;background:#f7f8fa;color:var(--catalog-muted);font-weight:500}
.catalog-table th:nth-child(1){width:36px}.catalog-table th:nth-child(2){width:23%}.catalog-table th:nth-child(3){width:7%}.catalog-table th:nth-child(4){width:13%}.catalog-table th:nth-child(5){width:6%}.catalog-table th:nth-child(6){width:10%}.catalog-table th:nth-child(7){width:10%}.catalog-table th:nth-child(8){width:8%}.catalog-table th:nth-child(9){width:10%}.catalog-table th:nth-child(10){width:96px}
.catalog-select input{width:15px!important;height:15px;margin:0;vertical-align:middle;accent-color:#5369d9}.catalog-bulk{display:flex;align-items:center;gap:8px;flex-wrap:wrap;padding:8px 0}.catalog-bulk select{width:auto;min-width:76px}.catalog-batch-list{max-height:240px;overflow:auto;margin:10px 0 0;padding-left:18px;font-size:13px;line-height:1.8}.catalog-review-nav{display:flex;align-items:center;gap:6px;flex-wrap:wrap}.catalog-review-nav button{font-size:12px;min-height:30px;padding:4px 7px}.catalog-review-position{color:var(--catalog-muted);font-size:12px;font-variant-numeric:tabular-nums;margin-right:auto}
.catalog-table th:last-child,.catalog-table td:last-child:not([colspan]){position:sticky;right:0;z-index:1;box-shadow:-1px 0 var(--catalog-border);background:#fff}
.catalog-table th:last-child{background:#f7f8fa;z-index:2}.catalog-table tbody tr:hover td:last-child:not([colspan]),.catalog-table tbody tr.selected td:last-child:not([colspan]){background:#f5f6fc}
.catalog-priority{width:100%;font-size:13px;min-height:28px;border:1px solid transparent;border-radius:4px;padding:2px 3px;background:transparent;cursor:pointer}
.catalog-priority:not(:disabled):hover,.catalog-priority:focus-visible{border-color:var(--catalog-border);background:#fff}
.catalog-priority:disabled{cursor:default;opacity:.65}
.catalog-name{font-weight:500;display:block;overflow:hidden;text-overflow:ellipsis}
.catalog-table tr:last-child td{border-bottom:0}.catalog-table tbody tr:hover,.catalog-table tbody tr.selected{background:#5268d80a}
.catalog-table .catalog-cell-action{background:transparent;border:0;color:var(--catalog-accent);padding:4px 0;font-size:13px;min-height:26px;text-align:left}.catalog-table a{color:var(--catalog-accent)}
.catalog-table .catalog-empty{text-align:center;height:80px;color:var(--catalog-muted)}
.catalog-footer{display:flex;align-items:center;justify-content:space-between;gap:8px;flex-wrap:wrap;font-size:12px;color:var(--catalog-muted);margin-top:8px}
.catalog-drawer{width:100%;max-width:100%;border-left:1px solid var(--catalog-border);padding:0 0 0 12px;overflow-wrap:anywhere;align-self:start}.catalog-drawer :deep(.review-editor){border:0;padding:0;margin:10px 0}.catalog-drawer :deep(h3){font-size:16px}
.catalog-review article{border-top:1px solid var(--catalog-border);padding:8px 0}.catalog-review .correct{font-weight:600}.catalog-confirm{display:flex!important;gap:8px;align-items:center}.catalog-confirm input{width:auto!important}
@media(max-width:1050px){.catalog-workspace.with-detail{grid-template-columns:minmax(0,1fr)}.catalog-drawer{border-left:0;border-top:1px solid var(--catalog-border);padding:12px 0 0}}
@media(max-width:620px){.content-catalog{padding:8px}.catalog-toolbar input{max-width:none}.catalog-table th,.catalog-table td{height:36px}}
</style>
