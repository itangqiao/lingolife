<script setup lang="ts">
import {ref,onBeforeUnmount} from 'vue';
import {useRouter} from 'vue-router';
const props=withDefaults(defineProps<{blocked?:boolean}>(),{blocked:false});
const router=useRouter();
type Summary={asOf:string;scope:{total:number;scanned:number;supported:number;legacy:number;limit:number;cohort:number};reinforcement:{failed:number;confirmed:number;pending:number;eligible:number;waitingInterval:number;reviewedToday:number;reviewCooldown:number;needsMeaning:number;missing:number;nextBatchAt:string|null;batch:string[];items:{id:string;text:string;timing:string;availability:string;status:string}[]}};
const data=ref<Summary|null>(null),loading=ref(false),error=ref('');let epoch=0;
async function load(){
 if(loading.value||props.blocked)return null;
 const token=++epoch;loading.value=true;error.value='';
 try{const r=await fetch('/api/vocabulary/reading/reinforcement');if(!r.ok)throw Error('补强计划暂不可用');const next=await r.json() as Summary;if(token===epoch){data.value=next;return next}return null}
 catch(e){if(token===epoch){data.value=null;error.value=e instanceof Error?e.message:'读取失败'}return null}
 finally{if(token===epoch)loading.value=false}
}
async function start(){
 if(props.blocked||loading.value)return;
 const latest=await load();
 if(!latest||props.blocked||!latest.reinforcement.batch.length)return;
 await router.push({name:'practice',query:{reviewWords:latest.reinforcement.batch}});
}
function toggle(e:Event){if((e.currentTarget as HTMLDetailsElement).open)void load()}
onBeforeUnmount(()=>{epoch++});
</script>
<template>
 <details class="global-reinforcement" @toggle="toggle">
  <summary><strong>阅读词汇补强</strong><span v-if="data&&!loading" class="sub">{{data.reinforcement.eligible}} 个可复习</span></summary>
  <p class="sub">独立于万词速览预算；优先处理实际回忆失败且已结束冷却的词。普通复习可能包含相同词条，开始前重新核对补强范围，完成后按数据库记录轮换。</p>
  <div v-if="loading" class="reinforcement-skeleton" role="status" aria-label="正在核对补强任务"><span></span><span></span></div>
  <p v-if="error" class="sub" role="alert">{{error}}</p>
  <template v-if="data&&!loading">
   <p class="sub">最近 {{data.scope.scanned}} / {{data.scope.total}} 份归档 · {{data.scope.supported}} 份有完整证据 · {{data.scope.cohort}} 个不同词条。<template v-if="data.scope.legacy"> {{data.scope.legacy}} 份旧归档缺完整证据。</template></p>
   <template v-if="data.scope.supported">
    <div class="metrics"><div><span>可复习</span><b>{{data.reinforcement.eligible}}</b></div><div><span>间隔或冷却</span><b>{{data.reinforcement.waitingInterval+data.reinforcement.reviewedToday+data.reinforcement.reviewCooldown}}</b></div><div><span>复测成功</span><b>{{data.reinforcement.confirmed}}</b></div></div>
    <p v-if="data.reinforcement.needsMeaning||data.reinforcement.missing" class="sub">待补释义 {{data.reinforcement.needsMeaning}} · 已不存在 {{data.reinforcement.missing}}</p>
    <button v-if="data.reinforcement.batch.length" type="button" :disabled="blocked||loading" @click="start">开始补强 {{data.reinforcement.batch.length}} 词</button>
    <p v-else-if="data.reinforcement.nextBatchAt" class="sub">下一词可复习：{{new Date(data.reinforcement.nextBatchAt).toLocaleString('zh-CN')}}</p>
    <p v-else class="sub">当前范围暂无可直接补强的词。</p>
   </template>
   <p v-else class="sub">完成并归档含词汇证据的阅读计划后，此处可核对延迟回忆失败。</p>
   <p class="sub">仅核查最近 {{data.scope.limit}} 份归档；更新于 {{new Date(data.asOf).toLocaleString('zh-CN')}}。</p>
  </template>
  <div class="row"><button type="button" class="quiet" :disabled="blocked||loading" @click="load">刷新补强</button><RouterLink :to="{name:'reading-lab'}">查看阅读计划 →</RouterLink></div>
 </details>
</template>
<style scoped>.global-reinforcement{padding:10px 0;border-top:1px solid #8883}.global-reinforcement summary{cursor:pointer}.global-reinforcement summary .sub{margin-left:8px}.metrics{display:grid;grid-template-columns:repeat(3,minmax(0,1fr));gap:6px}.metrics>div{display:grid;gap:4px;padding:8px;background:#8881;border-radius:6px}.metrics span{font-size:12px}.metrics b{font-size:20px}.reinforcement-skeleton{display:grid;gap:8px}.reinforcement-skeleton span{height:14px;border-radius:4px;background:#8882}.reinforcement-skeleton span:last-child{width:65%}</style>
