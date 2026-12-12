<script setup lang="ts">
import {ref,onBeforeUnmount} from 'vue';
type Group={kind:'sprint'|'mixed'|'review';plans:number;activePlans:number;minutes:number;sprintTarget:number;sprintCompleted:number;promoted:number;reviewTarget:number;reviewed:number;correct:number;sprintCompletion:number|null;reviewCompletion:number|null;recallRate:number|null};
type Comparison={asOf:string;from:string;total:number;scanned:number;limit:number;groups:Group[]};
const data=ref<Comparison|null>(null),busy=ref(false),error=ref('');
const labels={sprint:'仅速览目标',mixed:'速览 + 复习目标',review:'仅复习目标'};
let epoch=0;
async function load(){
 if(busy.value)return;
 const token=++epoch;busy.value=true;error.value='';
 try{const r=await fetch('/api/vocabulary/reading/joint-plan/comparison',{cache:'no-store'});if(!r.ok)throw Error('历史策略对比暂不可用');const next=await r.json() as Comparison;if(token===epoch)data.value=next}
 catch(e){if(token===epoch)error.value=e instanceof Error?e.message:'读取失败'}
 finally{if(token===epoch)busy.value=false}
}
function toggle(e:Event){if((e.currentTarget as HTMLDetailsElement).open&&!data.value)void load()}
const percent=(value:number|null)=>value===null?'—':value+'%';
onBeforeUnmount(()=>{epoch++});
</script>
<template>
 <details class="strategy-comparison" @toggle="toggle"><summary>历史计划策略对比</summary>
  <div class="row"><span class="sub">最近90天已归档计划</span><button type="button" class="quiet" :disabled="busy" @click="load">刷新</button></div>
  <div v-if="busy&&!data" class="strategy-skeleton" role="status" aria-label="正在核对历史计划"></div><p v-if="error" class="sub" role="alert">{{error}}</p>
  <template v-if="data">
   <p class="sub">观察 {{data.scanned}} / {{data.total}} 份 · 最多最近 {{data.limit}} 份；按已保存的目标组成分组。</p>
   <div v-for="g in data.groups" :key="g.kind" class="strategy-row">
    <div class="row"><strong>{{labels[g.kind]}}</strong><span class="sub">{{g.activePlans}} / {{g.plans}} 份有记录</span></div>
    <p v-if="!g.plans" class="sub">暂无该类历史计划。</p>
    <template v-else>
     <p class="sub">速览目标完成 {{percent(g.sprintCompletion)}} · 观察认识确认 {{g.promoted}} 词次</p>
     <p class="sub">复习目标完成 {{percent(g.reviewCompletion)}}（{{g.reviewed}} / {{g.reviewTarget}}） · 首次回忆成功 {{percent(g.recallRate)}}（{{g.correct}} / {{g.reviewed}}）</p>
     <p v-if="g.plans<5||g.reviewed<20" class="sub">样本较少，暂不据此调整策略。</p>
    </template>
   </div>
   <p class="sub">按计划观察区间核对实际记录，速览完成量逐计划封顶后汇总；无目标或无复测显示未知。包含期间其他入口的学习，计划长度、难度和选词可能不同；仅用于描述性对比，不自动改动配额。</p>
  </template>
 </details>
</template>
<style scoped>.strategy-comparison{border-top:1px solid #8883;padding:8px 0}.strategy-comparison summary{cursor:pointer;margin-bottom:8px}.strategy-comparison .row{justify-content:space-between;flex-wrap:wrap}.strategy-row{padding:8px 0;border-top:1px solid #8883}.strategy-row p{margin:4px 0}.strategy-skeleton{height:72px;background:#8882;border-radius:6px}</style>
