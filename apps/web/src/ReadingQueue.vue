<script setup lang="ts">
import {computed,onMounted,onBeforeUnmount,ref} from 'vue';
import {decodeQueue,queueStatus,selfReport,readingQueueKey,type Queue,type QueueRow,type QueueEvidence} from './reading-queue';
const props=defineProps<{disabled:boolean}>();
const emit=defineEmits<{open:[row:QueueRow]}>();
const queue=ref<Queue|null>(null),evidence=ref<QueueEvidence[]>([]),loading=ref(false),error=ref(''),storageError=ref(''),checked=ref(false);
let raw:string|null=null,epoch=0,disposed=false;
const statuses=computed(()=>queue.value?queueStatus(queue.value,evidence.value):[]);
const completed=computed(()=>statuses.value.filter(r=>r.status!=='pending').length);
const next=computed(()=>statuses.value.find(r=>r.status==='pending'));
const labels={lab:'专项阅读',story:'主线故事',document:'个人读物'};
function restore(){
 epoch++;loading.value=false;checked.value=false;evidence.value=[];storageError.value='';error.value='';
 try{raw=localStorage.getItem(readingQueueKey);queue.value=decodeQueue(raw)}catch(e){queue.value=null;storageError.value=e instanceof Error?e.message:'无法读取本地计划'}
 if(queue.value)void refresh();
}
function persist(q:Queue|null){
 try{
  if(localStorage.getItem(readingQueueKey)!==raw){restore();throw Error('计划已在其他页面更新，请重新操作')}
  const next=q?JSON.stringify(q):null;
  if(next===null)localStorage.removeItem(readingQueueKey);else localStorage.setItem(readingQueueKey,next);
  raw=next;queue.value=q;storageError.value='';return true;
 }catch(e){storageError.value=e instanceof Error?e.message:'本地保存失败';return false}
}
function save(plan:{budget:number;minutes?:number;rows:readonly Omit<QueueRow,'selfReportedAt'>[]}){
 if(props.disabled||loading.value||!plan.rows.length)return;
 if((queue.value||raw!==null)&&!window.confirm('替换当前浏览器保存的阅读计划？既有学习记录保留。'))return;
 const q:Queue={version:1,id:crypto.randomUUID(),createdAt:new Date().toISOString(),budget:plan.budget,minutes:plan.minutes??null,rows:plan.rows.map(r=>({id:r.id,title:r.title,level:r.level,kind:r.kind,tokens:r.tokens,coverage:r.coverage,added:r.added,selfReportedAt:null}))};
 try{decodeQueue(JSON.stringify(q))}catch(e){storageError.value=e instanceof Error?e.message:'计划无法保存';return}
 if(persist(q)){evidence.value=[];checked.value=false;void refresh()}
}
async function refresh(){
 const q=queue.value;if(!q||loading.value)return;
 const token=++epoch;loading.value=true;error.value='';checked.value=false;
 try{
  const r=await fetch('/api/vocabulary/reading/queue/evidence',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({createdAt:q.createdAt,items:q.rows.map(({kind,id})=>({kind,id}))})});
  const data=await r.json();if(!r.ok)throw Error(typeof data.message==='string'?data.message:'完成记录核对失败');
  if(!disposed&&token===epoch&&queue.value?.id===q.id){evidence.value=data.items;checked.value=true}
 }catch(e){if(!disposed&&token===epoch){evidence.value=[];error.value=e instanceof Error?e.message:'完成记录核对失败'}}
 finally{if(!disposed&&token===epoch)loading.value=false}
}
function report(r:QueueRow,done:boolean){
 if(!queue.value||props.disabled||loading.value)return;
 if(done&&!window.confirm('确认已实际读完该材料？此项记录为本机自评。'))return;
 persist(selfReport(queue.value,r.kind,r.id,done?new Date().toISOString():null));
}
function clear(){
 if(props.disabled||loading.value||!window.confirm('清除本机阅读计划？既有学习记录保留。'))return;
 if(persist(null)){epoch++;evidence.value=[];checked.value=false;error.value=''}
}
function storage(e:StorageEvent){if(e.key===readingQueueKey||e.key===null)restore()}
onMounted(()=>{restore();window.addEventListener('storage',storage)});
onBeforeUnmount(()=>{disposed=true;epoch++;window.removeEventListener('storage',storage)});
defineExpose({save});
</script>
<template>
<section v-if="queue||storageError" class="reading-queue" aria-label="已保存阅读计划">
 <p v-if="storageError" class="sub" role="alert">{{storageError}}</p>
 <button v-if="storageError&&!queue" type="button" class="quiet" :disabled="disabled" @click="clear">清除损坏的本机计划</button>
 <template v-if="queue">
  <header><div><strong>我的阅读计划</strong><p class="sub">本机保存 · {{new Date(queue.createdAt).toLocaleString('zh-CN')}} · {{queue.budget}} 词<template v-if="queue.minutes"> / {{queue.minutes}} 分钟</template></p></div><button type="button" class="quiet" :disabled="disabled||loading" @click="refresh">{{loading?'核对中…':'刷新完成记录'}}</button></header>
  <progress :value="completed" :max="queue.rows.length" :aria-label="'已确认 '+completed+' 项'"></progress>
  <p class="sub">{{completed}} / {{queue.rows.length}} 项已确认<template v-if="!checked"> · 数据库记录尚未成功核对</template></p>
  <p v-if="error" class="sub" role="alert">{{error}}</p>
  <button v-if="next" type="button" :disabled="disabled||loading" @click="emit('open',next.row)">继续下一项 · {{next.row.title}}</button>
  <p v-else-if="checked" class="sub" role="status">本轮计划已全部确认。</p>
  <article v-for="(x,i) in statuses" :key="x.row.kind+':'+x.row.id">
   <div><strong>{{i+1}}. {{x.row.title}}</strong><p class="sub">{{labels[x.row.kind]}} · {{x.row.level||'未标级'}} · {{x.row.tokens}} 词 · 预计新增 {{x.row.added}}</p><p class="sub">{{x.status==='recorded'?'数据库完成记录':x.status==='self'?'本机自评完成':checked?'待完成':'待核对'}}<template v-if="x.record?.total"> · 理解题 {{x.record.correct}}/{{x.record.total}}</template><template v-if="x.record?.seconds"> · 已记录 {{x.record.seconds}} 秒</template></p></div>
   <div class="queue-actions"><button type="button" class="quiet" :disabled="disabled||loading" @click="emit('open',x.row)">阅读 →</button><button v-if="x.row.kind!=='lab'&&x.status!=='recorded'" type="button" class="quiet" :disabled="disabled||loading" @click="report(x.row,x.status!=='self')">{{x.status==='self'?'撤销自评':'自评读完'}}</button></div>
  </article>
  <p class="sub">计划保存于当前浏览器；数据库完成记录只核对保存之后的新记录。故事重读及普通导入文章可自评。专项训练未提交时仍需重新开启，个人读物继续使用原有阅读位置。自评不会写入学习历史或改变掌握度。</p>
  <button type="button" class="quiet clear-queue" :disabled="disabled||loading" @click="clear">清除本机计划</button>
 </template>
</section>
</template>
<style scoped>.reading-queue{display:grid;gap:8px;border:1px solid #8884;padding:10px;border-radius:8px}.reading-queue header,.reading-queue article{display:flex;align-items:center;justify-content:space-between;gap:8px;flex-wrap:wrap}.reading-queue article{border-top:1px solid #8883;padding:8px 0}.reading-queue article>div:first-child{flex:1;min-width:0;overflow-wrap:anywhere}.reading-queue p{margin:3px 0}.reading-queue progress{width:100%;height:8px}.queue-actions{display:flex;flex-wrap:wrap;gap:4px}.clear-queue{justify-self:start}</style>
