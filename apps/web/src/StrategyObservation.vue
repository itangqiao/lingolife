<script setup lang="ts">
import {computed,ref,onMounted,onBeforeUnmount} from 'vue';
import {STRATEGY_OBSERVATION_KEY,decodeObservation,compareObservation,type ObservationMarker,type ObservationDay} from './learning-strategy-observation';
const props=defineProps<{rows:readonly ObservationDay[];asOf:string;stale:boolean}>();
const marker=ref<ObservationMarker|null>(null),date=ref(''),label=ref(''),error=ref('');
const today=computed(()=>new Date(Date.parse(props.asOf)+8*3600000).toISOString().slice(0,10));
const first=computed(()=>props.rows[7]?.date??today.value);
const result=computed(()=>marker.value?compareObservation(props.rows,marker.value):null);
function read(){try{const raw=localStorage.getItem(STRATEGY_OBSERVATION_KEY);marker.value=decodeObservation(raw);date.value=marker.value?.date??today.value;label.value=marker.value?.label??'';error.value=raw&&!marker.value?'旧观察记录无效，请重新设定。':''}catch{error.value='本机观察记录不可读取。'}}
function onStorage(e:StorageEvent){if(e.key===null||e.key===STRATEGY_OBSERVATION_KEY)read()}
function save(){
 if(props.stale)return;
 const next=decodeObservation(JSON.stringify({version:1,date:date.value,label:label.value.trim()}));
 if(!next||next.date<first.value||next.date>today.value){error.value='请输入有效的调整日期及80字以内的策略说明。';return}
 try{const raw=localStorage.getItem(STRATEGY_OBSERVATION_KEY),existing=decodeObservation(raw);
  if(raw&&(!existing||existing.date!==next.date||existing.label!==next.label)&&!window.confirm('替换本机原有观察记录？'))return;
  if(localStorage.getItem(STRATEGY_OBSERVATION_KEY)!==raw){read();error.value='记录已在其他标签页更新，请重新核对。';return}
  localStorage.setItem(STRATEGY_OBSERVATION_KEY,JSON.stringify({version:1,...next}));read();
 }catch{error.value='观察记录保存失败，原记录保留。'}
}
onMounted(()=>{read();window.addEventListener('storage',onStorage)});
onBeforeUnmount(()=>window.removeEventListener('storage',onStorage));
const fmt=(n:number|null)=>n===null?'—':n+'%';
</script>
<template>
 <details class="observation"><summary>策略调整观察</summary>
  <p class="sub">记录一次策略调整，比较调整日前后各7个完整北京时间学习日。调整当天单独排除。</p>
  <form class="observe-form" @submit.prevent="save"><label>调整日期 <input type="date" v-model="date" :min="first" :max="today" required></label><label>策略说明 <input v-model="label" maxlength="80" required placeholder="例如：每天先复习10词"></label><button class="quiet" type="submit" :disabled="stale">保存观察</button></form>
  <p v-if="error" class="sub" role="alert">{{error}}</p>
  <template v-if="marker&&result">
   <p class="sub">已保存：{{marker.date}} · {{marker.label}}</p>
   <p v-if="result.state==='unavailable'" class="sub">前置7日已超出可用趋势范围，请选择较近期的调整日期。</p>
   <template v-else>
    <p class="sub">调整前 {{result.beforeStart}} 至 {{result.beforeEnd}} · 调整后 {{result.afterStart}} 至 {{result.afterEnd}}</p>
    <p v-if="result.state==='waiting'" class="sub">调整后已覆盖 {{result.observedDays}} / 7 个完整日，等待窗口结束再比较。</p>
    <template v-else>
     <table><thead><tr><th>指标</th><th>调整前</th><th>调整后</th></tr></thead><tbody>
      <tr><td>活跃日</td><td>{{result.baseline.activeDays}}</td><td>{{result.followup.activeDays}}</td></tr>
      <tr><td>认识确认词次</td><td>{{result.baseline.promoted}}</td><td>{{result.followup.promoted}}</td></tr>
      <tr><td>复习词次</td><td>{{result.baseline.reviewed}}</td><td>{{result.followup.reviewed}}</td></tr>
      <tr><td>首次自评成功率</td><td>{{fmt(result.baseline.recallRate)}}</td><td>{{fmt(result.followup.recallRate)}}</td></tr>
     </tbody></table>
     <p v-if="!result.activityComparable||!result.recallComparable" class="sub">样本提示：两侧各至少3个活跃日、20次首次复习后才具备初步参考价值。</p>
    </template>
   </template>
  </template>
  <p class="sub">观察日期与说明仅保存在本浏览器。统计反映同期学习变化，可能受词汇难度、投入时间、库存和其他学习影响；不自动改变配额。</p>
 </details>
</template>
<style scoped>.observation{border-top:1px solid #8883;padding:8px 0}.observation summary{cursor:pointer;margin-bottom:8px}.observe-form{display:flex;flex-wrap:wrap;gap:8px;align-items:end}.observe-form label{display:grid;gap:3px}.observe-form input{max-width:100%}.observation table{width:100%;font-size:.85rem;text-align:left}.observation td,.observation th{padding:5px;border-bottom:1px solid #8883}</style>
