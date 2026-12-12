<script setup lang="ts">
import {ref,watch,onMounted,onBeforeUnmount} from 'vue';
import GlobalReadingReinforcement from '../../reading/components/GlobalReadingReinforcement.vue';
type Specialty={kind:'sense'|'collocation';adaptive:boolean;activeDays:number;priorItems:number;goal:number;processed:number;confirmed:number;deferred:number;left:number;available:number;due:number;target:number;familiarFresh?:number};
type Plan={date:string;asOf:string;word:{goal:number;processed:number;left:number;available:number;due:number;target:number};specialties:Specialty[]};
const props=defineProps<{blocked:boolean;revision:string;reinforcementEntry?:boolean}>();
const emit=defineEmits<{word:[];specialty:[kind:'sense'|'collocation']}>();
const plan=ref<Plan|null>(null),open=ref(false),busy=ref(false),error=ref('');
let pending=false,disposed=false,timer:ReturnType<typeof setTimeout>|undefined;
async function load(){
 if(disposed)return;
 if(busy.value){pending=true;return}
 busy.value=true;error.value='';
 try{const r=await fetch('/api/vocabulary/breadth/schedule');if(!r.ok)throw Error('无法读取每日计划');const next=await r.json() as Plan;if(!disposed)plan.value=next}
 catch(e){if(!disposed)error.value=e instanceof Error?e.message:'读取失败'}
 finally{busy.value=false;if(pending){pending=false;requestRefresh()}}
}
function requestRefresh(){
 if(timer!==undefined)clearTimeout(timer);
 if(!open.value||props.blocked||disposed)return;
 timer=setTimeout(()=>{if(open.value&&!props.blocked&&!disposed)void load()},250);
}
function onVisible(){if(document.visibilityState==='visible')requestRefresh()}
watch(()=>[props.blocked,props.revision],requestRefresh);
watch(()=>props.reinforcementEntry,entry=>{if(entry&&!open.value){open.value=true;void load()}},{immediate:true});
onMounted(()=>document.addEventListener('visibilitychange',onVisible));
onBeforeUnmount(()=>{disposed=true;if(timer!==undefined)clearTimeout(timer);document.removeEventListener('visibilitychange',onVisible)});
function toggle(){open.value=!open.value;if(open.value)void load()}
</script>
<template><section class="panel daily-schedule" data-breadth-detail><div class="row"><h2>今日联合学习计划</h2><button class="quiet" :aria-expanded="open" @click="toggle">{{open?'收起':'展开计划'}}</button></div><template v-if="open"><p class="sub">词头、义项和搭配分别使用独立自适应预算；专项初始20/10项，近7个完整日内至少3个有效学习日后按实际处理量调整。到期优先；义项新卡优先安排已认识且有书面词频前一万排名的词头，再补充其他有效义项。独立短语计入词头预算。全部均为可调整的建议，手动学习仍可继续。</p><div class="row"><button class="quiet" :disabled="busy" @click="load">刷新计划</button><span v-if="plan" class="sub">{{plan.date}}（UTC+8）· {{new Date(plan.asOf).toLocaleString()}} 更新</span></div><p v-if="busy" role="status">计算中…</p><p v-if="error" class="notice error" role="alert">{{error}}</p><template v-if="plan"><div class="task"><div class="row"><strong>词头与独立短语</strong><span>{{plan.word.processed}} / {{plan.word.goal}} 项</span></div><progress :value="Math.min(plan.word.processed,plan.word.goal)" :max="plan.word.goal"></progress><p class="sub">高价值池可学 {{plan.word.available}} · 到期 {{plan.word.due}} · 本次建议 {{plan.word.target}}</p><button :disabled="blocked||busy||!!error||!plan.word.target" @click="emit('word')">开始词头学习</button></div><div v-for="s in plan.specialties" :key="s.kind" class="task"><div class="row"><strong>{{s.kind==='sense'?'具体义项':'搭配与固定表达'}}</strong><span>{{s.processed}} / {{s.goal}} 项</span></div><progress :value="Math.min(s.processed,s.goal)" :max="s.goal"></progress><p class="sub">{{s.adaptive?'依据近7日的 '+s.activeDays+' 个学习日 / '+s.priorItems+' 项日内去重操作':'学习日不足3天，使用初始预算'}}</p><p class="sub">已确认 {{s.confirmed}} · 已暂缓 {{s.deferred}} · 可学 {{s.available}}（到期 {{s.due}}） · 本次建议 {{s.target}}</p><p v-if="s.kind==='sense'&&s.familiarFresh" class="sub">本次建议包含 {{s.familiarFresh}} 项熟悉高频词头的新义项（词头排名及自评依据）。</p><button :disabled="blocked||busy||!!error||!s.target" @click="emit('specialty',s.kind)">开始{{s.kind==='sense'?'义项':'搭配'}}专项</button></div><p class="sub">确认与暂缓按当天独立项目计数，二者可能重叠。计划为查询时的建议，开始批次时重新校验；专项历史从本功能上线后记录。展开计划后，批次结束、资料更新或返回页面时自动刷新；仍可手动刷新。</p></template><GlobalReadingReinforcement :blocked="blocked" :entry="reinforcementEntry"/></template></section></template>
<style scoped>.daily-schedule,.task{display:grid;gap:8px}.daily-schedule h2,.daily-schedule p{margin:0}.task{border-top:1px solid #8883;padding:10px 0;justify-items:start}.task .row{width:100%;justify-content:space-between;flex-wrap:wrap}.task progress{width:100%;accent-color:#5268d8}</style>
