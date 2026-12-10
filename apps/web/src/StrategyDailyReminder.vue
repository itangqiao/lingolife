<script setup lang="ts">
import {ref,onMounted,onBeforeUnmount} from 'vue';
type Daily={asOf:string;today:string;active:number;ready:number;items:{id:string;date:string;label:string;observedDays:number}[]};
const emit=defineEmits<{review:[]}>();
const data=ref<Daily|null>(null),busy=ref(false),error=ref('');
let epoch=0;
async function load(){
 if(busy.value)return;
 const token=++epoch;busy.value=true;error.value='';
 try{const r=await fetch('/api/vocabulary/reading/strategy-observations/daily',{cache:'no-store'});if(!r.ok)throw Error('策略观察提醒读取失败');const next=await r.json() as Daily;if(token===epoch)data.value=next}
 catch(e){if(token===epoch)error.value=e instanceof Error?e.message:'读取失败'}
 finally{if(token===epoch)busy.value=false}
}
onMounted(()=>void load());onBeforeUnmount(()=>{epoch++});
</script>
<template>
 <div v-if="busy&&!data" class="strategy-daily-skeleton" role="status" aria-label="核对策略观察"></div>
 <aside v-else-if="error||data&&(data.active||data.ready)" class="strategy-daily" aria-label="策略观察提醒">
  <div class="row"><strong>策略观察</strong><button type="button" class="quiet" :disabled="busy" @click="load">刷新</button></div>
  <p v-if="error" role="alert" class="sub">{{error}}。<template v-if="data">以下为上次核对结果。</template></p>
  <template v-if="data">
   <p class="sub">{{data.today}} · 北京时间 · {{data.active}} 份观察中 · {{data.ready}} 份待归档</p>
   <p v-for="item in data.items" :key="item.id" class="sub strategy-label">{{item.label}} · 调整日 {{item.date}} · 后续完整学习日 {{item.observedDays}} / 7</p>
   <p v-if="data.active>data.items.length" class="sub">其余 {{data.active-data.items.length}} 份在实验档案中查看。</p>
   <p class="sub">按现有任务学习；观察日数仅表示日历窗口进度，实际成果按学习记录计算。</p>
   <button type="button" class="quiet" @click="emit('review')">查看长期分析 →</button>
  </template>
 </aside>
</template>
<style scoped>.strategy-daily{border-bottom:1px solid #8883;padding:8px 0;margin-bottom:8px}.strategy-daily .row{justify-content:space-between}.strategy-daily p{margin:4px 0}.strategy-label{overflow-wrap:anywhere}.strategy-daily-skeleton{height:40px;background:#8882;border-radius:6px;margin-bottom:8px}</style>
