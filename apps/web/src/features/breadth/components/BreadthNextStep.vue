<script setup lang="ts">
import {computed,onBeforeUnmount,ref,watch} from 'vue';
import {nextLearningStep,type SpecialtyTarget} from '../../learning/model/continuous-learning';
const props=defineProps<{blocked:boolean;statusError:boolean;wordTarget:number|null;revision:string;minutes:number;estimatedMinutes:number|null}>();
const emit=defineEmits<{words:[];specialty:[kind:'sense'|'collocation'];retry:[]}>();
const specialties=ref<SpecialtyTarget[]|null>(null),error=ref(''),loading=ref(false);
let epoch=0;
async function load(){
 if(props.blocked||props.statusError||props.wordTarget!==0)return;
 const current=++epoch;specialties.value=null;error.value='';loading.value=true;
 try{
  const r=await fetch('/api/vocabulary/breadth/schedule');
  if(!r.ok)throw Error('无法读取专项建议');
  const data=await r.json() as {specialties:SpecialtyTarget[]};
  if(!Array.isArray(data.specialties)||data.specialties.some(s=>!['sense','collocation'].includes(s.kind)||!Number.isSafeInteger(s.target)||s.target<0||!Number.isSafeInteger(s.due)||s.due<0))throw Error('专项计划格式无效');
  if(current===epoch)specialties.value=data.specialties;
 }catch(e){if(current===epoch)error.value=e instanceof Error?e.message:'专项读取失败'}
 finally{if(current===epoch)loading.value=false}
}
watch(()=>[props.blocked,props.statusError,props.wordTarget,props.revision],()=>{
 epoch++;loading.value=false;specialties.value=null;error.value='';
 if(!props.blocked&&!props.statusError&&props.wordTarget===0)void load();
},{immediate:true});
onBeforeUnmount(()=>{epoch++});
const step=computed(()=>nextLearningStep({blocked:props.blocked,statusError:props.statusError,wordTarget:props.wordTarget,specialties:specialties.value,specialtyError:!!error.value}));
</script>
<template>
<section class="next-flow" data-breadth-detail aria-label="下一步学习">
 <div class="flow-heading"><strong>接下来学什么</strong><span class="sub">沿用最新学习预算</span></div>
 <template v-if="step.kind==='blocked'"><p class="sub" role="status">正在保存或进行专项学习，完成后更新建议。</p></template>
 <template v-else-if="step.kind==='retryWords'"><p class="sub">词汇计划暂不可用，刷新后重新安排。</p><button type="button" class="quiet" @click="emit('retry')">刷新词汇状态</button></template>
 <template v-else-if="step.kind==='words'"><strong>继续 {{step.count}} 个词条</strong><p class="sub">本批时间预算 {{minutes}} 分钟 · 到期优先。{{estimatedMinutes===null?'计时样本不足，采用小批试学。':'预计有效计时 '+estimatedMinutes+' 分钟。'}}</p><button type="button" @click="emit('words')">开始下一推荐批次 →</button><RouterLink :to="{name:'reading',hash:'#reading-lab'}">先去 i+1 阅读</RouterLink></template>
 <template v-else-if="step.kind==='loading'"><p class="sub" role="status">{{loading?'正在查询义项与搭配学习预算…':'准备查询专项任务…'}}</p></template>
 <template v-else-if="step.kind==='retrySpecialties'"><p class="sub" role="alert">{{error}}。可重试，或直接进入阅读。</p><button type="button" class="quiet" @click="load">重试专项计划</button><RouterLink :to="{name:'reading',hash:'#reading-lab'}">进入 i+1 阅读</RouterLink></template>
 <template v-else-if="step.kind==='specialty'"><strong>{{step.specialty==='sense'?'具体义项':'搭配与固定表达'}} · {{step.count}} 项</strong><p class="sub">当前词头时间策略暂无推荐批次；专项使用独立预算，其中 {{step.due}} 项到期。</p><button type="button" @click="emit('specialty',step.specialty)">开始推荐专项 →</button><RouterLink :to="{name:'reading',hash:'#reading-lab'}">先去 i+1 阅读</RouterLink></template>
 <template v-else><strong>进入 i+1 阅读</strong><p class="sub">当前词头时间策略及专项计划暂无推荐批次，可转入文章阅读和理解训练。</p><RouterLink class="flow-link" :to="{name:'reading',hash:'#reading-lab'}">查看匹配文章 →</RouterLink></template>
 <RouterLink v-if="step.kind!=='blocked'" :to="{name:'home'}" class="flow-home">结束本次学习 · 返回首页</RouterLink>
 <p class="sub">开始前重新读取实际预算与可学内容。每批由你主动确认，时间为独立批次预算。</p>
</section>
</template>
<style scoped>
.next-flow{display:grid;gap:8px;padding:12px;border:1px solid #8884;border-radius:8px;margin-top:10px}.next-flow p{margin:0}.next-flow button,.next-flow a{justify-self:start}.flow-heading{display:flex;align-items:center;justify-content:space-between;gap:8px;flex-wrap:wrap}.next-flow .flow-link{background:#5268d8;color:white;text-decoration:none;padding:8px 12px;border-radius:6px}.flow-home{font-size:12px;color:inherit}
</style>
