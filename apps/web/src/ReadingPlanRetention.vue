<script setup lang="ts">
import {ref,onBeforeUnmount,watch} from 'vue';
const props=defineProps<{planId:string;available:boolean}>();
type Row={days:number;windowDays:number;eligible:number;notDue:number;tested:number;correct:number;missed:number;awaiting:number;unobserved:number;rate:number|null};
type Reinforcement={failed:number;confirmed:number;pending:number;ready:number;eligible:number;waitingInterval:number;reviewedToday:number;needsMeaning:number;missing:number;batch:string[];batches:string[][];items:{id:string;text:string;days:number[];lastMiss:string;retestAt:string|null;status:'awaiting-retest'|'retested-miss'|'retested-success';availability:'ready'|'needs-meaning'|'missing';timing:'wait-interval'|'reviewed-today'|'eligible'}[]};
type Result={available:true;asOf:string;cohort:number;rows:Row[];reinforcement?:Reinforcement}|{available:false;reason:'active'|'legacy'};
const result=ref<Result|null>(null),loading=ref(false),error=ref(''),batchIndex=ref(0);let epoch=0;
async function load(){
 if(!props.available||loading.value)return;
 const id=props.planId,token=++epoch;loading.value=true;error.value='';
 try{const r=await fetch('/api/vocabulary/reading/plans/'+encodeURIComponent(id)+'/retention');const data=await r.json();if(!r.ok)throw Error(typeof data.message==='string'?data.message:'保持率查询失败');if(token===epoch&&id===props.planId){result.value=data;batchIndex.value=0}}
 catch(e){if(token===epoch)error.value=e instanceof Error?e.message:'保持率查询失败'}
 finally{if(token===epoch)loading.value=false}
}
function toggle(e:Event){if((e.currentTarget as HTMLDetailsElement).open&&!result.value)void load()}
watch(()=>props.planId,()=>{epoch++;result.value=null;loading.value=false;error.value='';batchIndex.value=0});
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
   <details v-if="result.reinforcement" class="reinforcement">
    <summary>易遗忘词汇补强 · {{result.reinforcement.pending}} 待间隔确认</summary>
    <p class="sub">历史失败 {{result.reinforcement.failed}} 词 · 后续间隔复测成功 {{result.reinforcement.confirmed}} · 待补强 {{result.reinforcement.pending}}（今日可补强 {{result.reinforcement.eligible}}、待满24小时 {{result.reinforcement.waitingInterval}}、今日已复习 {{result.reinforcement.reviewedToday}}、待补释义 {{result.reinforcement.needsMeaning}}、已不存在 {{result.reinforcement.missing}}）。</p>
    <div v-if="result.reinforcement.batches.length" class="reinforce-actions"><label v-if="result.reinforcement.batches.length>1">选择批次 <select v-model.number="batchIndex" :disabled="loading"><option v-for="(b,i) in result.reinforcement.batches" :key="i" :value="i">第 {{i+1}} 批 · {{b.length}} 词</option></select></label><RouterLink v-if="!loading&&result.reinforcement.batches[batchIndex]?.length" class="quiet" :to="{name:'practice',query:{reviewWords:result.reinforcement.batches[batchIndex]}}">开始今日定向补强 · {{result.reinforcement.batches[batchIndex].length}} 词 →</RouterLink></div>
    <p v-if="!result.reinforcement.failed" class="sub">暂无已观察到的延迟回忆失败。</p>
    <div v-for="w in result.reinforcement.items" :key="w.id" class="reinforce-row">
     <div><strong>{{w.text}}</strong><p class="sub">{{w.days.join(' / ')}} 天窗口首次失败 · {{w.status==='retested-success'?'间隔复测成功':w.status==='retested-miss'?'间隔复测仍失败':'待间隔复测'}}<template v-if="w.status!=='retested-success'&&w.availability==='ready'&&w.timing!=='eligible'"> · {{w.timing==='wait-interval'?'待满24小时':'今日已复习'}}</template></p></div>
     <div class="reinforce-actions">
      <RouterLink v-if="w.availability==='ready'&&w.status!=='retested-success'&&w.timing==='eligible'" :to="{name:'practice',query:{word:w.id}}">单词回忆</RouterLink>
      <RouterLink v-if="w.availability!=='missing'" :to="{name:'words',query:{profile:w.id}}">{{w.availability==='needs-meaning'?'补释义':'词条档案'}}</RouterLink>
      <RouterLink v-if="w.availability==='ready'" :to="{name:'reading-lab',query:{targets:w.text}}">语境重读</RouterLink>
      <span v-if="w.availability==='missing'" class="sub">词条已不存在</span>
     </div>
    </div>
    <p v-if="result.reinforcement.failed>result.reinforcement.items.length" class="sub">优先展示前20个词条；今日可补强词全部分组，每批最多10个。可选择任意批次，复习返回后刷新观察，已复习词自动让出批次位置。</p>
    <p class="sub">至少间隔24小时后，采用最新有效复习日的首次结果判断补强；当日重试不能抹掉历史首次失败。定向批次须距最近窗口首次失败至少24小时，并排除北京时间今日已复习的词。定向练习沿用现有词卡复习与排程，缺测词不加入失败队列。</p>
    <RouterLink :to="{name:'sprint',query:{pool:'reading'},hash:'#reading-vocabulary-pool'}">万词速览 · 阅读高价值词池 →</RouterLink>
   </details>
   <p class="sub">以各词确认认识时间为起点，按实际经过的24小时计算；每个7天窗口只采用首次复习结果。正确率分母为已测试词条，缺测不算遗忘；中间复习可能影响结果。观察独立于归档快照，刷新后更新。</p>
  </template>
  <p v-else-if="result" class="sub">此计划暂缺完整可核验的归档词条集合。</p>
 </template>
</details>
</template>
<style scoped>.retention{display:grid;gap:6px}.retention p{margin:4px 0}.retention-grid{display:grid;grid-template-columns:repeat(3,minmax(0,1fr));gap:6px}.retention-grid article{display:grid;gap:4px;padding:8px;border:1px solid #8883;border-radius:6px}.reinforcement{display:grid;gap:6px;padding:8px;background:#8881;border-radius:6px}.reinforce-row{display:flex;flex-wrap:wrap;justify-content:space-between;align-items:center;gap:8px;border-top:1px solid #8883;padding:6px 0}.reinforce-actions{display:flex;flex-wrap:wrap;gap:8px;font-size:12px}.retention-grid b{font-size:20px}.retention-grid progress{width:100%;height:6px}@media(max-width:700px){.retention-grid{grid-template-columns:1fr}}</style>
