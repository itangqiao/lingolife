<script setup lang="ts">
import {ref,watch,onBeforeUnmount} from 'vue';
import {type ArchivedJointPlan} from './joint-history';
import {summarizeJointProgress,type JointProgress} from './joint-progress';
const props=defineProps<{history:readonly ArchivedJointPlan[];server?:boolean}>();
const selected=ref(''),loading=ref(false),error=ref(''),result=ref<ReturnType<typeof summarizeJointProgress>|null>(null),truncated=ref(false);
let epoch=0;
function reset(){epoch++;loading.value=false;result.value=null;error.value='';truncated.value=false;selected.value=''}
watch(()=>props.history,reset);
onBeforeUnmount(()=>{epoch++});
async function load(e:Event){
 reset();const id=(e.target as HTMLSelectElement).value;selected.value=id;
 const entry=props.history.find(h=>h.plan.since===id);if(!entry)return;
 const token=++epoch;loading.value=true;
 try{
  const q=new URLSearchParams({since:entry.plan.since,ids:JSON.stringify(entry.plan.ids),until:entry.until});
  const response=await fetch(props.server?'/api/vocabulary/reading/joint-plan/progress?'+new URLSearchParams({since:entry.plan.since}):'/api/vocabulary/reading/joint-progress?'+q,{cache:'no-store'});
  if(!response.ok)throw Error(props.server?'服务器历史观察暂不可用，请刷新计划后重试。':'本机历史观察仅支持最近31天。');
  const next=await response.json() as JointProgress;
  if(token===epoch){result.value=summarizeJointProgress(entry.plan,next,[],[]);truncated.value=next.truncated}
 }catch(e){if(token===epoch)error.value=e instanceof Error?e.message:'历史查询失败'}
 finally{if(token===epoch)loading.value=false}
}
</script>
<template>
 <details v-if="history.length" class="joint-history"><summary>历史联合计划 · {{history.length}} 份</summary>
  <label>查看计划 <select :value="selected" @change="load"><option value="">选择历史计划</option><option v-for="h in history" :key="h.plan.since" :value="h.plan.since">{{new Date(h.plan.since).toLocaleString('zh-CN')}} · {{h.plan.total}} 分钟</option></select></label>
  <p v-if="loading" aria-busy="true" class="history-skeleton" aria-label="正在核对历史记录"></p>
  <p v-if="error" class="sub" role="alert">{{error}}</p>
  <template v-if="result"><p class="sub">速览处理 {{result.sprintWords}} 词 · 认识确认 {{result.promoted}} 词 · 目标复习 {{result.reviewed}} 词 · 首次成功 {{result.correct}} 词。<template v-if="truncated">速览仅核查前2000条操作。</template></p></template>
  <p class="sub">{{server?'服务器':'本机'}}保留最近30份替换计划。<template v-if="server">保留范围内支持跨设备查看，包括31天以前的计划。</template>观察截止于替换时间或原学习日结束（较早者），数据按需查询；不汇总为专属会话收益。</p>
 </details>
</template>
<style scoped>.joint-history{padding:6px 0}.joint-history summary{cursor:pointer;margin-bottom:8px}.joint-history select{max-width:100%}.history-skeleton{height:14px;background:#8882;border-radius:4px}</style>
