<script setup lang="ts">
import {ref,onBeforeUnmount} from 'vue';
type Row={days:number;cohort:number;eligible:number;tested:number;correct:number;missed:number;awaiting:number;unobserved:number;notDue:number;rate:number|null;coverage:number|null};
type Report={asOf:string;from:string;windowDays:number;rows:Row[]};
const data=ref<Report|null>(null),busy=ref(false),error=ref('');
let epoch=0;
async function load(){
 if(busy.value)return;
 const token=++epoch;busy.value=true;error.value='';
 try{const r=await fetch('/api/vocabulary/reading/breadth-retention',{cache:'no-store'});if(!r.ok)throw Error('延迟回忆观察暂不可用');const next=await r.json() as Report;if(token===epoch)data.value=next}
 catch(e){if(token===epoch)error.value=e instanceof Error?e.message:'读取失败'}
 finally{if(token===epoch)busy.value=false}
}
function toggle(e:Event){if((e.currentTarget as HTMLDetailsElement).open&&!data.value)void load()}
onBeforeUnmount(()=>{epoch++});
</script>
<template>
 <details class="breadth-retention" @toggle="toggle"><summary>延迟回忆观察 · 7 / 14 / 30 天</summary>
  <div class="row"><span class="sub">最近90天速览升星词条</span><button class="quiet" type="button" :disabled="busy" @click="load">刷新</button></div>
  <div v-if="busy&&!data" class="retention-skeleton" role="status" aria-label="正在核对延迟回忆"></div><p v-if="error" role="alert" class="sub">{{error}}</p>
  <template v-if="data">
   <p class="sub">观察词条 {{data.rows[0]?.cohort??0}} 个 · 每个词最近一次认识确认后，按实际经过天数核对首条词卡回忆。</p>
   <div v-for="r in data.rows" :key="r.days" class="retention-row">
    <div class="row"><strong>{{r.days}}–{{r.days+data.windowDays}} 天（不含终点）</strong><strong>{{r.rate===null?'暂无复测':r.rate+'%'}}</strong></div>
    <progress :value="r.correct" :max="Math.max(1,r.tested)" :aria-label="r.days+'天已复测成功比例'"></progress>
    <p class="sub">成功 {{r.correct}} · 失败 {{r.missed}} · 已复测 {{r.tested}} / {{r.eligible}} · 覆盖率 {{r.coverage===null?'—':r.coverage+'%'}}</p>
    <p class="sub">等待复测 {{r.awaiting}} · 窗口已过未观察 {{r.unobserved}} · 尚未到期 {{r.notDue}}<template v-if="r.tested>0&&r.tested<20"> · 样本较少</template></p>
   </div>
   <p class="sub">成功率仅针对实际复测的自评结果，未复测保持未知；期间可能存在其他学习与重复接触，不能据此推断无复习条件下的记忆保持率。重复升星采用最新起点，三个窗口可能包含相同词条。</p>
  </template>
 </details>
</template>
<style scoped>.breadth-retention{border-top:1px solid #8883;padding:8px 0}.breadth-retention summary{cursor:pointer;margin-bottom:8px}.breadth-retention .row{justify-content:space-between;flex-wrap:wrap}.retention-row{display:grid;gap:4px;padding:8px 0;border-top:1px solid #8883}.retention-row p{margin:0}.retention-row progress{width:100%}.retention-skeleton{height:72px;background:#8882;border-radius:6px}</style>
