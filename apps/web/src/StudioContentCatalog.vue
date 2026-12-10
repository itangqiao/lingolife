<script setup lang="ts">
import LoadingSkeleton from './LoadingSkeleton.vue';
import {computed,onMounted,onBeforeUnmount,ref,watch} from 'vue';
import StudioReviewEditor from './StudioReviewEditor.vue';
import {statusLabels,priorityLabels,statuses,priorities,type Status,type Priority,type Review} from './studio-review-rules';
import {catalogRows,filterCatalog,filterReviews,kindLabels,stateLabels,type CatalogRow,type CatalogKind,type CatalogState,type CatalogRemote} from './studio-catalog';
import {decodeDraftCache,draftCacheKey,type DraftEntry} from './curation-drafts';
import type {CreationAsset,CreationLevel} from './studio-library';
import {reviewStudioCandidate} from './studio-candidate';
type Chapter=Parameters<typeof catalogRows>[3][number];
type ExerciseDetail={id:string;assetId:string;version:number;level:CreationLevel;publishedAt:string|null;isLatest:boolean;candidate:unknown};
const props=defineProps<{assets:CreationAsset[];chapters:Chapter[];banks:{id:string;name:string}[];localIssue:string;disabled:boolean}>();
const emit=defineEmits<{candidate:[id:string];bank:[id:string];chapter:[id:string,version?:number];busy:[value:boolean];dirty:[value:boolean];refresh:[ ]}>();
const remote=ref<CatalogRemote|null>(null),drafts=ref<DraftEntry[]>([]),localError=ref(''),error=ref(''),notice=ref(''),busy=ref(false);
const query=ref(''),kind=ref<CatalogKind|'all'>('all'),state=ref<CatalogState|'all'>('all'),level=ref(''),queue=ref(true),page=ref(1);
const detail=ref<ExerciseDetail|null>(null),confirmed=ref(false);
type Summary=Review&{targetKey:string;version:number;updatedAt:string};
const summaries=ref<Record<string,Summary>>({}),loadedReviewKeys=ref<string[]>([]),reviewReady=ref(false),reviewError=ref(''),reviewBusy=ref(false),reviewDirty=ref(false),selectedReview=ref<{key:string;title:string}|null>(null),reviewStatus=ref<Status|'all'>('all'),priority=ref<Priority|'all'>('all'),tag=ref('');
const rows=computed(()=>catalogRows(props.assets,drafts.value,props.banks,props.chapters,remote.value));
const completeReviews=computed(()=>reviewReady.value&&rows.value.every(row=>!row.reviewKey||loadedReviewKeys.value.includes(row.reviewKey)));
const visible=computed(()=>{const list=filterCatalog(rows.value,{query:query.value,kind:kind.value,state:state.value,level:level.value,queue:queue.value});return completeReviews.value?filterReviews(list,summaries.value,reviewStatus.value,priority.value,tag.value):list});
const pageSize=25,pages=computed(()=>Math.max(1,Math.ceil(visible.value.length/pageSize)));
const paged=computed(()=>visible.value.slice((page.value-1)*pageSize,page.value*pageSize));
const pending=computed(()=>rows.value.filter(r=>r.state==='draft').length);
const candidates=computed(()=>rows.value.filter(r=>r.state==='candidate').length);
const published=computed(()=>rows.value.filter(r=>r.state==='published').length);
const locked=computed(()=>props.disabled||busy.value||reviewBusy.value);
function childBusy(value:boolean){reviewBusy.value=value;emit('busy',value)}
function childDirty(value:boolean){reviewDirty.value=value;emit('dirty',value)}
function summary(row:CatalogRow){return row.reviewKey?summaries.value[row.reviewKey]:undefined}
function closeReview(){if(locked.value||reviewDirty.value&&!window.confirm('放弃尚未保存的审核修改？'))return false;selectedReview.value=null;childDirty(false);return true}
function showReview(row:CatalogRow){if(!row.reviewKey||locked.value||selectedReview.value?.key===row.reviewKey||!closeReview())return;selectedReview.value={key:row.reviewKey,title:row.title}}
function receiveReview(value:Summary|null){const key=selectedReview.value?.key;if(!key)return;const next={...summaries.value};if(value)next[key]=value;else delete next[key];summaries.value=next}
const review=computed(()=>detail.value?reviewStudioCandidate(JSON.stringify(detail.value.candidate),'exercise',detail.value.level):null);
watch([query,kind,state,level,queue,reviewStatus,priority,tag],()=>page.value=1);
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
async function loadReviews(){reviewReady.value=false;reviewError.value='';try{const keys=[...new Set(rows.value.flatMap(row=>row.reviewKey?[row.reviewKey]:[]))],all:Summary[]=[];for(let i=0;i<keys.length;i+=500)all.push(...await request<Summary[]>('/content-review/lookup',{keys:keys.slice(i,i+500)}));summaries.value=Object.fromEntries(all.map(r=>[r.targetKey,r]));loadedReviewKeys.value=keys;reviewReady.value=true}catch(e){reviewError.value=e instanceof Error?e.message:'审核记录读取失败'}}
async function load(){remote.value=await request<CatalogRemote>('/content-catalog');await loadReviews()}
async function refresh(){if(locked.value||!closeReview())return;readDrafts();await run(load);emit('refresh')}
function open(row:CatalogRow){
 if(locked.value||!closeReview())return;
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
<section class="panel content-catalog">
 <div class="section-title"><div><h2>内容资产与审核队列</h2><p class="sub">统一查看本机候选、词卡草稿和真实数据库版本；发布仍由各自审核流程控制。</p></div><button type="button" class="quiet" :disabled="locked" @click="refresh">刷新资产</button></div>
 <p v-if="localIssue" class="error" role="alert">{{localIssue}}</p><p v-if="localError" class="error" role="alert">{{localError}}</p><p v-if="error" class="error" role="alert">{{error}}</p><p v-if="notice" class="sub" role="status">{{notice}}</p>
 <p v-if="!remote" class="sub">{{busy?'数据库目录正在读取；当前仅显示已加载的本机资料和章节目录。':'数据库目录尚未读取成功；当前仅显示可用的本机资料和章节目录。'}}</p><p v-else-if="remote" class="sub">每类数据库记录最多显示 {{remote.limit}} 条，计数为当前加载范围。{{remote.limited?'部分记录超过加载上限。':''}}{{error?' 目录可能为上次成功读取的缓存。':''}}</p>
 <div class="catalog-metrics"><div><small>本机候选</small><strong>{{candidates}}</strong></div><div><small>待审核草稿</small><strong>{{pending}}</strong></div><div><small>已发布版本</small><strong>{{published}}</strong></div></div>
 <div class="row"><button type="button" class="quiet" :class="{active:queue}" @click="queue=true;state='all'">审核队列</button><button type="button" class="quiet" :class="{active:!queue}" @click="queue=false;state='all'">全部资产</button><span class="sub">共 {{visible.length}} 项</span></div>
 <div class="catalog-filters"><label>搜索<input v-model="query" placeholder="标题、词库、章节或 ID"></label><label>类型<select v-model="kind"><option value="all">全部</option><option v-for="(label,value) in kindLabels" :key="value" :value="value">{{label}}</option></select></label><label>状态<select v-model="state"><option value="all">全部</option><option value="candidate">本机候选</option><option value="draft">待审核草稿</option><template v-if="!queue"><option value="published">已发布</option><option value="saved">已保存批次</option><option value="undone">已撤销批次</option></template></select></label><label>等级<select v-model="level"><option value="">全部</option><option v-for="l in ['A1','A2','B1','B2','C1','C2']" :key="l" :value="l">{{l}}</option></select></label></div>
 <div class="catalog-filters"><label>审核状态<select v-model="reviewStatus" :disabled="!completeReviews"><option value="all">全部</option><option v-for="s in statuses" :key="s" :value="s">{{statusLabels[s]}}</option></select></label><label>优先级<select v-model="priority" :disabled="!completeReviews"><option value="all">全部</option><option v-for="p in priorities" :key="p" :value="p">{{priorityLabels[p]}}</option></select></label><label>分类标签<input v-model="tag" :disabled="!completeReviews" placeholder="雅思"></label></div><p v-if="reviewError" class="error" role="alert">审核元数据：{{reviewError}}</p><p v-else-if="reviewReady&&!completeReviews" class="sub">资产版本已变化，请刷新资产以重新读取审核状态。</p>
 <LoadingSkeleton v-if="busy&&!remote&&!paged.length" layout="list" label="正在读取资产" /><LoadingSkeleton v-else-if="busy" layout="lines" :rows="1" label="正在读取或更新资产，当前列表为已加载内容"/><p v-if="!paged.length&&!busy" class="sub">当前范围没有匹配记录。</p>
 <div class="catalog-list"><article v-for="row in paged" :key="row.key" class="catalog-row"><div><small>{{kindLabels[row.kind]}} · {{stateLabels[row.state]}}<span v-if="row.level"> · {{row.level}}</span> · {{row.source==='local'?'本机':'数据库'}}</small><strong>{{row.title}}</strong><p class="sub">{{row.detail}}<span v-if="row.updatedAt"> · {{new Date(row.updatedAt).toLocaleString('zh-CN')}}</span></p><p v-if="row.reviewKey&&reviewReady&&loadedReviewKeys.includes(row.reviewKey)" class="sub">{{statusLabels[summary(row)?.status??'pending']}} · {{priorityLabels[summary(row)?.priority??'normal']}}优先级<span v-if="summary(row)?.tags.length"> · {{summary(row)?.tags.join(' · ')}}</span></p></div><div class="row"><button v-if="row.reviewKey" type="button" class="quiet" :disabled="locked" @click="showReview(row)">审核记录</button><RouterLink v-if="row.action==='reading'" :to="{name:'reading',query:{document:row.id}}">打开阅读 →</RouterLink><button v-else type="button" class="quiet" :disabled="locked||row.action==='bank'&&!banks.some(b=>b.id===row.id)" @click="open(row)">{{row.action==='exercise'?'查看版本':row.action==='bank'?'词库建卡':row.action==='chapter'?'打开章节':'编辑候选'}}</button></div></article></div>
 <div class="row"><button type="button" class="quiet" :disabled="page<=1" @click="page--">上一页</button><span class="sub">{{page}} / {{pages}}</span><button type="button" class="quiet" :disabled="page>=pages" @click="page++">下一页</button></div>
 <section v-if="selectedReview"><button type="button" class="quiet" :disabled="locked" @click="closeReview">关闭审核记录</button><StudioReviewEditor :key="selectedReview.key" :target-key="selectedReview.key" :title="selectedReview.title" :disabled="disabled||busy" @busy="childBusy" @dirty="childDirty" @saved="receiveReview"/></section>
 <section v-if="detail" class="catalog-review"><div class="section-title"><h3>训练版本 V{{detail.version}} · {{detail.publishedAt?'已发布':'草稿'}}</h3><button type="button" class="quiet" :disabled="locked" @click="detail=null;confirmed=false">关闭</button></div>
  <template v-if="review?.candidate"><strong>{{review.candidate.title}} · {{detail.level}}</strong><article v-for="(q,i) in review.candidate.questions" :key="i"><p>{{i+1}}. {{q.prompt}}</p><p v-for="(option,j) in q.options" :key="j" :class="{correct:j===q.answer}">{{j+1}}. {{option}}{{j===q.answer?' · 正确答案':''}}</p><p class="sub">{{q.explanation}}</p></article>
  <template v-if="detail.isLatest&&!detail.publishedAt"><label class="catalog-confirm"><input type="checkbox" v-model="confirmed" :disabled="locked"> 已逐题核对题干、选项、答案及目标等级</label><button type="button" :disabled="locked||!confirmed" @click="publish">发布当前数据库草稿</button></template><p v-else-if="!detail.publishedAt" class="sub">已有更新版本，请刷新目录后审核最新草稿。</p></template><p v-else class="error">版本结构校验失败，请返回原创作资料修订。</p>
  <button v-if="assets.some(a=>a.id===detail?.assetId)" type="button" class="quiet" :disabled="locked" @click="emit('candidate',detail.assetId)">编辑关联本机候选</button>
 </section>
 <p class="sub">审核记录及标签绑定具体数据库版本或批次，本机候选与建卡草稿仍由原工具维护。审核状态与发布独立。候选收藏与发布版本是不同记录；本机候选的当前内容未自动判定为已发布。建卡批次、草稿按各自状态展示；未收录的媒体、固定训练目录仍由原模块管理。</p>
</section>
</template>
<style scoped>
.content-catalog .section-title,.content-catalog .row{flex-wrap:wrap;gap:8px}.catalog-metrics{display:grid;grid-template-columns:repeat(3,minmax(0,1fr));gap:8px;margin:12px 0}.catalog-metrics>div{border:1px solid #9994;border-radius:8px;padding:10px;display:grid;gap:4px}.catalog-metrics strong{font-size:24px}.catalog-filters{display:grid;grid-template-columns:minmax(0,2fr) repeat(3,minmax(0,1fr));gap:8px;margin:12px 0}.catalog-filters label{display:grid;gap:4px;font-size:13px}.catalog-filters input,.catalog-filters select{min-width:0;width:100%;box-sizing:border-box}.catalog-row{display:flex;justify-content:space-between;align-items:center;gap:10px;padding:12px 0;border-bottom:1px solid #9994}.catalog-row>div{display:grid;gap:4px;min-width:0;overflow-wrap:anywhere}.catalog-row p{margin:0}.catalog-row button,.catalog-row a{flex:none}.catalog-review{margin-top:16px;border:1px solid #9994;border-radius:8px;padding:12px}.catalog-review article{border-top:1px solid #9994;padding:8px 0}.catalog-review .correct{font-weight:600}.catalog-confirm{display:flex!important;gap:8px;align-items:center}.catalog-confirm input{width:auto!important}.content-catalog .active{border:1px solid #5268d8}@media(max-width:620px){.catalog-filters{grid-template-columns:1fr 1fr}.catalog-row{align-items:flex-start;flex-direction:column}}
</style>
