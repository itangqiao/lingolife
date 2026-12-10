<script setup lang="ts">
import {ref,onMounted,onBeforeUnmount} from 'vue';
type Status='done'|'partial'|'skipped';
const statusLabels:Record<Status,string>={done:'已按策略执行',partial:'部分执行',skipped:'今日未执行'};
type Daily={asOf:string;today:string;active:number;ready:number;items:{id:string;date:string;label:string;observedDays:number;canReport:boolean;todayStatus:Status|null}[]};
const emit=defineEmits<{review:[]}>();
const data=ref<Daily|null>(null),busy=ref(false),error=ref(''),saving=ref(false);
const reportError=ref('');
let epoch=0;
async function load(){
 if(busy.value)return;
 const token=++epoch;busy.value=true;error.value='';
 try{const r=await fetch('/api/vocabulary/reading/strategy-observations/daily',{cache:'no-store'});if(!r.ok)throw Error('策略观察提醒读取失败');const next=await r.json() as Daily;if(token===epoch){data.value=next;reportError.value=''}}
 catch(e){if(token===epoch)error.value=e instanceof Error?e.message:'读取失败'}
 finally{if(token===epoch)busy.value=false}
}
async function report(item:Daily['items'][number],status:Status){
 if(!data.value||busy.value||saving.value||error.value||!item.canReport||item.todayStatus)return;
 const today=data.value.today;
 if(!window.confirm('确认记录 '+today+'：'+statusLabels[status]+'？本次反馈将保留。'))return;
 const token=epoch;saving.value=true;reportError.value='';
 try{const r=await fetch('/api/vocabulary/reading/strategy-observations/'+encodeURIComponent(item.id)+'/execution',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({date:today,status})});
 if(!r.ok)throw Error('反馈未确认，请刷新核对后重试。');if(token!==epoch)return;
 if(data.value?.today===today)data.value={...data.value,items:data.value.items.map(row=>row.id===item.id?{...row,todayStatus:status}:row)};
 }catch(e){if(token===epoch)reportError.value=e instanceof Error?e.message:'反馈保存失败'}finally{if(token===epoch)saving.value=false}
}
onMounted(()=>void load());onBeforeUnmount(()=>{epoch++});
</script>
<template>
 <div v-if="busy&&!data" class="strategy-daily-skeleton" role="status" aria-label="核对策略观察"></div>
 <aside v-else-if="error||data&&(data.active||data.ready)" class="strategy-daily" aria-label="策略观察提醒">
  <div class="row"><strong>策略观察</strong><button type="button" class="quiet" :disabled="busy||saving" @click="load">刷新</button></div>
  <p v-if="error" role="alert" class="sub">{{error}}。<template v-if="data">以下为上次核对结果。</template></p>
  <template v-if="data">
   <p class="sub">{{data.today}} · 北京时间 · {{data.active}} 份观察中 · {{data.ready}} 份待归档</p>
   <div v-for="item in data.items" :key="item.id" class="strategy-label">
    <p class="sub">{{item.label}} · 调整日 {{item.date}} · 后续完整学习日 {{item.observedDays}} / 7</p>
    <p v-if="item.todayStatus" class="sub">今日自评：{{statusLabels[item.todayStatus]}}</p>
    <div v-else-if="item.canReport" class="row"><button v-for="status in (['done','partial','skipped'] as const)" :key="status" type="button" class="quiet" :disabled="busy||saving||!!error" @click="report(item,status)">{{statusLabels[status]}}</button></div>
   </div>
   <p v-if="reportError" class="sub" role="alert">{{reportError}}</p>
   <p v-if="data.active>data.items.length" class="sub">其余 {{data.active-data.items.length}} 份在实验档案中查看。</p>
   <p class="sub">按现有任务学习；每日执行反馈为自评，调整日排除，每个后续观察日仅确认一次。实际成果按学习记录计算。</p>
   <button type="button" class="quiet" @click="emit('review')">查看长期分析 →</button>
  </template>
 </aside>
</template>
<style scoped>.strategy-daily{border-bottom:1px solid #8883;padding:8px 0;margin-bottom:8px}.strategy-daily .row{justify-content:space-between}.strategy-daily p{margin:4px 0}.strategy-label{overflow-wrap:anywhere}.strategy-daily-skeleton{height:40px;background:#8882;border-radius:6px;margin-bottom:8px}</style>
