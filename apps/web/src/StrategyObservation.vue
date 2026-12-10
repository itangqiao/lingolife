<script setup lang="ts">
import {computed,ref,onMounted,onBeforeUnmount} from 'vue';
import {STRATEGY_OBSERVATION_KEY,decodeObservation,compareObservation,type ObservationMarker,type ObservationDay} from './learning-strategy-observation';
type Entry=ObservationMarker&{id:string;createdAt:string};
type Archive={items:Entry[];total:number;limit:number};
const props=defineProps<{rows:readonly ObservationDay[];asOf:string;stale:boolean}>();
const archive=ref<Archive|null>(null),selected=ref(''),legacy=ref<ObservationMarker|null>(null),date=ref(''),label=ref(''),error=ref(''),localError=ref(''),busy=ref(false),saving=ref(false);
let epoch=0;
const today=computed(()=>new Date(Date.parse(props.asOf)+8*3600000).toISOString().slice(0,10));
const first=computed(()=>props.rows[7]?.date??today.value);
const marker=computed(()=>archive.value?.items.find(r=>r.id===selected.value)??(selected.value==='local'?legacy.value:null));
const result=computed(()=>marker.value?compareObservation(props.rows,marker.value):null);
const legacySaved=computed(()=>!!legacy.value&&!!archive.value?.items.some(r=>r.date===legacy.value?.date&&r.label===legacy.value?.label));
function readLegacy(){try{const raw=localStorage.getItem(STRATEGY_OBSERVATION_KEY);legacy.value=decodeObservation(raw);localError.value=raw&&!legacy.value?'本机旧记录无法解析。':'';if(!selected.value&&legacy.value)selected.value='local'}catch{localError.value='本机旧观察记录不可读取。'}}
function onStorage(e:StorageEvent){if(e.key===null||e.key===STRATEGY_OBSERVATION_KEY)readLegacy()}
async function load(prefer?:string){
 if(busy.value)return;
 const token=++epoch;busy.value=true;error.value='';
 try{const r=await fetch('/api/vocabulary/reading/strategy-observations',{cache:'no-store'});if(!r.ok)throw Error('服务器策略档案读取失败');const next=await r.json() as Archive;if(token!==epoch)return;archive.value=next;
 const id=prefer??selected.value;selected.value=next.items.some(row=>row.id===id)?id:next.items[0]?.id??(legacy.value?'local':'');
 }catch(e){if(token===epoch)error.value=e instanceof Error?e.message:'读取失败'}finally{if(token===epoch)busy.value=false}
}
function toggle(e:Event){if((e.currentTarget as HTMLDetailsElement).open&&!archive.value)void load()}
async function save(input:ObservationMarker={date:date.value,label:label.value.trim()}){
 if(props.stale||busy.value||saving.value)return;
 const next=decodeObservation(JSON.stringify({version:1,...input}));
 if(!next||next.date<first.value||next.date>today.value){error.value='请输入有效的调整日期及80字以内的策略说明。';return}
 saving.value=true;error.value='';const token=epoch;
 try{const r=await fetch('/api/vocabulary/reading/strategy-observations',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify(next)});
 if(!r.ok)throw Error('服务器策略记录保存失败，可安全重试。');const item=await r.json() as Entry;if(token!==epoch)return;label.value='';await load(item.id)
 }catch(e){if(token===epoch)error.value=e instanceof Error?e.message:'保存失败'}finally{saving.value=false}
}
onMounted(()=>{date.value=today.value;readLegacy();window.addEventListener('storage',onStorage)});
onBeforeUnmount(()=>{epoch++;window.removeEventListener('storage',onStorage)});
const fmt=(n:number|null)=>n===null?'—':n+'%';
</script>
<template>
 <details class="observation" @toggle="toggle"><summary>策略实验档案</summary>
  <p class="sub">保存每次策略调整，比较调整日前后各7个完整北京时间学习日。调整当天单独排除。</p>
  <form class="observe-form" @submit.prevent="save()"><label>调整日期 <input type="date" v-model="date" :min="first" :max="today" required></label><label>策略说明 <input v-model="label" maxlength="80" required placeholder="例如：每天先复习10词"></label><button class="quiet" type="submit" :disabled="stale||busy||saving">新增观察</button></form>
  <div class="row"><button class="quiet" type="button" :disabled="busy||saving" @click="load()">刷新档案</button><span v-if="archive" class="sub">显示 {{archive.items.length}} / {{archive.total}} 份，最多最近 {{archive.limit}} 份</span></div>
  <div v-if="busy&&!archive" class="observation-skeleton" role="status" aria-label="读取策略档案"></div>
  <p v-if="error" class="sub" role="alert">{{error}}</p><p v-if="localError" class="sub">{{localError}}</p>
  <div v-if="legacy" class="row"><span class="sub">本机旧记录：{{legacy.date}} · {{legacy.label}}</span><button class="quiet" type="button" :disabled="stale||busy||saving||legacySaved||legacy.date<first||legacy.date>today" @click="save(legacy)">{{legacySaved?'已收录':'迁入服务器'}}</button></div>
  <label v-if="archive?.items.length||legacy">查看观察 <select v-model="selected"><option v-for="item in archive?.items??[]" :key="item.id" :value="item.id">{{item.date}} · {{item.label}}</option><option v-if="legacy" value="local">本机旧记录</option></select></label>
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
  <p class="sub">服务器追加保存日期及说明，重复提交同一日期与说明复用已有记录；本机旧记录保留。结果按当前365日趋势动态计算，较早观察可能超出范围。统计反映同期学习变化，可能受词汇难度、投入时间、库存和其他学习影响；不自动改变配额。</p>
 </details>
</template><style scoped>.observation{border-top:1px solid #8883;padding:8px 0}.observation summary{cursor:pointer;margin-bottom:8px}.observe-form{display:flex;flex-wrap:wrap;gap:8px;align-items:end}.observe-form label{display:grid;gap:3px}.observe-form input{max-width:100%}.observation table{width:100%;font-size:.85rem;text-align:left}.observation td,.observation th{padding:5px;border-bottom:1px solid #8883}.observation-skeleton{height:64px;border-radius:6px;background:#8882}.observation select{max-width:100%}</style>
