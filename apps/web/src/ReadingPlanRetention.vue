<script setup lang="ts">
import {ref,onBeforeUnmount,watch} from 'vue';
const props=defineProps<{planId:string;available:boolean}>();
type Row={days:number;windowDays:number;eligible:number;notDue:number;tested:number;correct:number;missed:number;awaiting:number;unobserved:number;rate:number|null};
type Result={available:true;asOf:string;cohort:number;rows:Row[]}|{available:false;reason:'active'|'legacy'};
const result=ref<Result|null>(null),loading=ref(false),error=ref('');let epoch=0;
async function load(){
 if(!props.available||loading.value)return;
 const id=props.planId,token=++epoch;loading.value=true;error.value='';
 try{const r=await fetch('/api/vocabulary/reading/plans/'+encodeURIComponent(id)+'/retention');const data=await r.json();if(!r.ok)throw Error(typeof data.message==='string'?data.message:'保持率查询失败');if(token===epoch&&id===props.planId)result.value=data}
 catch(e){if(token===epoch)error.value=e instanceof Error?e.message:'保持率查询失败'}
 finally{if(token===epoch)loading.value=false}
}
function toggle(e:Event){if((e.currentTarget as HTMLDetailsElement).open&&!result.value)void load()}
watch(()=>props.planId,()=>{epoch++;result.value=null;loading.value=false;error.value=''});
onBeforeUnmount(()=>{epoch++});
</script>
<template>
<details class="retention" @toggle="toggle">
 <summary>7 / 14 / 30 天回忆保持观察</summary>
 <p v-if="!available" class="sub">此归档缺少完整词条集合，历史保持率暂不可核验。</p>
 <template v-else>
  <p v-if="loading" class="sub" role="status">正在核对复习记录…</p>
  <p v-if="error" class="sub" role="alert">{{error}}</p>
  <button type="button" class="quiet" :disabled="loading" @click="load">{{result?'刷新观察':'核对保持率'}}</button>
  <template v-if="result?.available">
   <p class="sub">归档确认认识 {{result.cohort}} 个关联词条 · 更新于 {{new Date(result.asOf).toLocaleString('zh-CN')}}。</p>
   <div class="retention-grid">
    <article v-for="r in result.rows" :key="r.days">
     <strong>{{r.days}}–{{r.days+r.windowDays-1}} 天</strong><b>{{r.rate===null?'—':r.rate+'%'}}</b>
     <progress :value="r.tested" :max="Math.max(1,r.eligible)" :aria-label="'已测试 '+r.tested+' / '+r.eligible"></progress>
     <p class="sub">成功 {{r.correct}} / 已测 {{r.tested}} · 到期 {{r.eligible}}</p>
     <p class="sub">未到期 {{r.notDue}} · 窗内待测 {{r.awaiting}} · 错过观察窗 {{r.unobserved}} · 回忆失败 {{r.missed}}</p>
    </article>
   </div>
   <p class="sub">以各词确认认识时间为起点，按实际经过的24小时计算；每个7天窗口只采用首次复习结果。正确率分母为已测试词条，缺测不算遗忘；中间复习可能影响结果。观察独立于归档快照，刷新后更新。</p>
  </template>
  <p v-else-if="result" class="sub">此计划暂缺完整可核验的归档词条集合。</p>
 </template>
</details>
</template>
<style scoped>.retention{display:grid;gap:6px}.retention p{margin:4px 0}.retention-grid{display:grid;grid-template-columns:repeat(3,minmax(0,1fr));gap:6px}.retention-grid article{display:grid;gap:4px;padding:8px;border:1px solid #8883;border-radius:6px}.retention-grid b{font-size:20px}.retention-grid progress{width:100%;height:6px}@media(max-width:700px){.retention-grid{grid-template-columns:1fr}}</style>
