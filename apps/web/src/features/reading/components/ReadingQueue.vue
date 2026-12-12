<script setup lang="ts">
import {computed,onMounted,onBeforeUnmount,ref} from 'vue';
import ReadingPlanReview from './ReadingPlanReview.vue';
import {reviewHistoryPage,type VocabularyProgress} from '../model/reading-plan-review';
import {decodeQueue,queueStatus,readingQueueKey,type Queue,type QueueRow,type QueueEvidence} from '../model/reading-queue';
const props=defineProps<{disabled:boolean}>();
const emit=defineEmits<{open:[row:QueueRow]}>();
type PlanView={queue:Queue;revision:number;archivedAt:string|null;evidence:QueueEvidence[];asOf:string;vocabulary?:VocabularyProgress|null;retentionAvailable?:boolean};
type Plans={active:PlanView|null;history:PlanView[];page:number;pageSize:number;total:number};
const data=ref<Plans|null>(null),legacy=ref<Queue|null>(null),loading=ref(false),ready=ref(false),error=ref(''),storageError=ref(''),historyOpen=ref(false);
let disposed=false,legacyRaw:string|null=null;
const active=computed(()=>data.value?.active??null),queue=computed(()=>active.value?.queue??null);
const historySummary=computed(()=>reviewHistoryPage(data.value?.history??[]));
const statuses=computed(()=>active.value?queueStatus(active.value.queue,active.value.evidence):[]);
const completed=computed(()=>statuses.value.filter(r=>r.status!=='pending').length);
const next=computed(()=>statuses.value.find(r=>r.status==='pending'));
const labels={lab:'专项阅读',story:'主线故事',document:'个人读物'};
const unavailable=computed(()=>props.disabled||loading.value||!ready.value);
const pageCount=computed(()=>Math.max(1,Math.ceil((data.value?.total??0)/(data.value?.pageSize??10))));
function readLegacy(){
 storageError.value='';legacy.value=null;
 try{legacyRaw=localStorage.getItem(readingQueueKey);legacy.value=decodeQueue(legacyRaw)}catch(e){storageError.value=e instanceof Error?e.message:'无法读取旧计划'}
}
async function request<T>(path='',body?:unknown):Promise<T>{
 const r=await fetch('/api/vocabulary/reading/plans'+path,body===undefined?undefined:{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify(body)});
 const result=await r.json();if(!r.ok)throw Error(typeof result.message==='string'?result.message:'阅读计划请求失败');return result;
}
async function load(page=1){
 const result=await request<Plans>('?page='+page);
 if(!disposed){data.value=result;ready.value=true}
}
async function run(fn:()=>Promise<void>){
 if(loading.value||disposed)return;
 loading.value=true;error.value='';
 try{await fn()}catch(e){if(!disposed){error.value=e instanceof Error?e.message:'阅读计划操作失败';ready.value=false}}
 finally{if(!disposed)loading.value=false}
}
function refresh(page=data.value?.page??1){void run(()=>load(page))}
function expected(){return active.value?{id:active.value.queue.id,revision:active.value.revision}:null}
function save(plan:{budget:number;minutes?:number;rows:readonly Omit<QueueRow,'selfReportedAt'>[]}){
 if(unavailable.value){error.value='请先成功刷新数据库计划';return}
 if(!plan.rows.length)return;
 if(active.value&&!window.confirm('归档当前计划并保存新计划？既有学习记录保留。'))return;
 const q:Queue={version:1,id:crypto.randomUUID(),createdAt:new Date().toISOString(),budget:plan.budget,minutes:plan.minutes??null,rows:plan.rows.map(r=>({id:r.id,title:r.title,level:r.level,kind:r.kind,tokens:r.tokens,coverage:r.coverage,added:r.added,selfReportedAt:null}))};
 const previous=expected();
 void run(async()=>{await request('',{queue:q,legacy:false,expected:previous});await load()});
}
function importLegacy(){
 const q=legacy.value,raw=legacyRaw;if(!q||unavailable.value)return;
 if(!window.confirm(active.value?'导入旧浏览器计划，并归档当前活动计划？已存在的旧计划只确认导入，不重新激活。':'导入旧浏览器计划？保留原计划时间和自评记录。'))return;
 const previous=expected();
 void run(async()=>{
  const result=await request<{id:string}>('',{queue:q,legacy:true,expected:previous});
  if(result.id===q.id){try{if(localStorage.getItem(readingQueueKey)===raw)localStorage.removeItem(readingQueueKey)}catch{ /* server acknowledgement preserves the plan */ }}
  if(!disposed)readLegacy();await load();
 });
}
function report(r:QueueRow,done:boolean){
 const a=active.value;if(!a||unavailable.value||r.kind==='lab')return;
 if(done&&!window.confirm('确认已实际读完该材料？此项保存为自评完成。'))return;
 void run(async()=>{await request('/'+encodeURIComponent(a.queue.id)+'/report',{revision:a.revision,kind:r.kind,id:r.id,done});await load(data.value?.page??1)});
}
function archive(){
 const a=active.value;if(!a||unavailable.value||!window.confirm('归档当前计划并冻结完成记录？历史计划仍可查看。'))return;
 void run(async()=>{await request('/'+encodeURIComponent(a.queue.id)+'/archive',{revision:a.revision});await load()});
}
function historyStatus(h:PlanView){return queueStatus(h.queue,h.evidence)}
function confirmed(h:PlanView){return historyStatus(h).filter(x=>x.status!=='pending').length}
function storage(e:StorageEvent){if(e.key===readingQueueKey||e.key===null)readLegacy()}
function visible(){if(!document.hidden&&!props.disabled&&!loading.value)refresh()}
onMounted(()=>{readLegacy();refresh();window.addEventListener('storage',storage);document.addEventListener('visibilitychange',visible)});
onBeforeUnmount(()=>{disposed=true;window.removeEventListener('storage',storage);document.removeEventListener('visibilitychange',visible)});
defineExpose({save});
</script>
<template>
<section class="reading-queue" aria-label="阅读计划">
 <header><strong>我的阅读计划</strong><button type="button" class="quiet" :disabled="disabled||loading" @click="refresh()">{{loading?'核对中…':'刷新计划'}}</button></header>
 <p v-if="error" class="sub" role="alert">{{error}} · 请刷新后继续。</p>
 <p v-if="storageError" class="sub" role="alert">旧浏览器计划读取失败：{{storageError}}。原数据保留。</p>
 <div v-if="legacy" class="legacy"><p class="sub">检测到旧浏览器计划 · {{legacy.rows.length}} 项。导入后保留原计划时间及自评；确认数据库保存后才移除本机副本。</p><button type="button" class="quiet" :disabled="unavailable" @click="importLegacy">导入旧计划</button></div>
 <p v-if="ready&&!queue" class="sub">暂无活动计划，可从下方推荐组合保存一轮阅读任务。</p>
 <template v-if="queue">
  <p class="sub">数据库保存 · {{new Date(queue.createdAt).toLocaleString('zh-CN')}} · {{queue.budget}} 词<template v-if="queue.minutes"> / {{queue.minutes}} 分钟</template></p>
  <progress :value="completed" :max="queue.rows.length" :aria-label="'已确认 '+completed+' 项'"></progress>
  <p class="sub">{{completed}} / {{queue.rows.length}} 项已确认<template v-if="!ready"> · 上次核对结果，当前状态待刷新</template></p>
  <button v-if="next" type="button" :disabled="unavailable" @click="emit('open',next.row)">继续下一项 · {{next.row.title}}</button>
  <p v-else-if="ready" class="sub" role="status">本轮计划已全部确认。</p>
  <article v-for="(x,i) in statuses" :key="x.row.kind+':'+x.row.id">
   <div><strong>{{i+1}}. {{x.row.title}}</strong><p class="sub">{{labels[x.row.kind]}} · {{x.row.level||'未标级'}} · {{x.row.tokens}} 词 · 预计新增 {{x.row.added}}</p><p class="sub">{{x.status==='recorded'?'数据库完成记录':x.status==='self'?'自评完成':'待完成'}}<template v-if="x.record?.total"> · 理解题 {{x.record.correct}}/{{x.record.total}}</template><template v-if="x.record?.seconds"> · 已记录 {{x.record.seconds}} 秒</template></p></div>
   <div class="queue-actions"><button type="button" class="quiet" :disabled="unavailable" @click="emit('open',x.row)">阅读 →</button><button v-if="x.row.kind!=='lab'&&x.status!=='recorded'" type="button" class="quiet" :disabled="unavailable" @click="report(x.row,x.status!=='self')">{{x.status==='self'?'撤销自评':'自评读完'}}</button></div>
  </article>
  <p class="sub">自评记录独立于学习历史与词汇掌握度；专项训练仍需提交理解题。</p>
  <details v-if="active"><summary>本轮执行复盘</summary><ReadingPlanReview :input="active"/></details>
  <button type="button" class="quiet clear-queue" :disabled="unavailable" @click="archive">归档当前计划</button>
 </template>
 <button v-if="data&&data.total" type="button" class="quiet history-toggle" :aria-expanded="historyOpen" @click="historyOpen=!historyOpen">历史计划 · {{data.total}} 份 {{historyOpen?'收起':'查看'}}</button>
 <template v-if="historyOpen&&data">
  <p class="sub">本页 {{historySummary.plans}} 份归档 · 确认完成 {{historySummary.completion??'—'}}%（数据库 {{historySummary.recorded}} / {{historySummary.planned}} 项，自评 {{historySummary.self}} 项） · 理解题 {{historySummary.questions?historySummary.accuracy+'%':'—'}}（{{historySummary.correct}}/{{historySummary.questions}} 题） · 全文阅读 {{historySummary.fullWpm===null?'—':historySummary.fullWpm+' 词/分钟'}}（{{historySummary.fullSamples}} 项）。</p>
  <details v-for="h in data.history" :key="h.queue.id"><summary>{{new Date(h.queue.createdAt).toLocaleDateString('zh-CN')}} · {{confirmed(h)}} / {{h.queue.rows.length}} 项 · {{h.queue.budget}} 词<template v-if="h.queue.minutes"> / {{h.queue.minutes}} 分钟</template></summary><p class="sub">归档于 {{h.archivedAt?new Date(h.archivedAt).toLocaleString('zh-CN'):'—'}} · 完成记录已冻结</p><p v-for="x in historyStatus(h)" :key="x.row.kind+':'+x.row.id" class="sub">{{x.row.title}} · {{x.status==='recorded'?'数据库记录':x.status==='self'?'自评':'未完成'}}<template v-if="x.record?.total"> · {{x.record.correct}}/{{x.record.total}}</template><template v-if="x.record?.seconds"> · {{x.record.seconds}} 秒</template></p><ReadingPlanReview :input="h"/></details>
  <div v-if="pageCount>1" class="queue-actions"><button type="button" class="quiet" :disabled="unavailable||data.page<=1" @click="refresh(data.page-1)">上一页</button><span class="sub">{{data.page}} / {{pageCount}}</span><button type="button" class="quiet" :disabled="unavailable||data.page>=pageCount" @click="refresh(data.page+1)">下一页</button></div>
 </template>
</section>
</template>
<style scoped>.reading-queue{display:grid;gap:8px;border:1px solid #8884;padding:10px;border-radius:8px}.reading-queue header,.reading-queue article{display:flex;align-items:center;justify-content:space-between;gap:8px;flex-wrap:wrap}.reading-queue article{border-top:1px solid #8883;padding:8px 0}.reading-queue article>div:first-child{flex:1;min-width:0;overflow-wrap:anywhere}.reading-queue p{margin:3px 0}.reading-queue progress{width:100%;height:8px}.queue-actions{display:flex;align-items:center;flex-wrap:wrap;gap:4px}.clear-queue,.history-toggle{justify-self:start}.legacy,.reading-queue details{padding:8px;background:#8881;border-radius:6px}</style>
