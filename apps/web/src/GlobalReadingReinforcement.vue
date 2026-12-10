<script setup lang="ts">
import {ref,onBeforeUnmount,computed} from 'vue';
import {planJointLearning,type JointReview} from './joint-learning';
import {readReviewTiming,reviewPace} from './review-timing';
import {useRouter} from 'vue-router';
const props=withDefaults(defineProps<{blocked?:boolean;minutes?:number;reserveSprint?:boolean}>(),{blocked:false});
const router=useRouter();
type Summary={jointReview?:JointReview;reviewBudget?:{date:string;goal:number;processed:number;left:number;policy?:{mode:'baseline'|'focus'|'balanced'|'steady';activeDays:number;tested:number;correct:number;rate:number|null;median:number|null}};asOf:string;scope:{total:number;scanned:number;supported:number;legacy:number;limit:number;cohort:number};reinforcement:{failed:number;confirmed:number;pending:number;eligible:number;waitingInterval:number;reviewedToday:number;reviewCooldown:number;needsMeaning:number;missing:number;nextBatchAt:string|null;batch:string[];items:{id:string;text:string;timing:string;availability:string;status:string}[]}};
const data=ref<Summary|null>(null),loading=ref(false),error=ref('');let epoch=0;
const pace=ref(reviewPace([],Date.now())),timingUnavailable=ref(false);
function refreshPace(){try{pace.value=reviewPace(readReviewTiming(localStorage),Date.now());timingUnavailable.value=false}catch{pace.value=reviewPace([],Date.now());timingUnavailable.value=true}}
const joint=computed(()=>props.minutes!==undefined&&data.value?.jointReview&&data.value.reviewBudget?planJointLearning(props.minutes,!!props.reserveSprint,data.value.jointReview,data.value.reviewBudget.left,pace.value.seconds):null);
const recommendedBatch=computed(()=>data.value?.reinforcement.batch.slice(0,data.value.reviewBudget?.left??0)??[]);
async function load(){
 if(loading.value||props.blocked)return null;
 const token=++epoch;loading.value=true;error.value='';refreshPace();
 try{const r=await fetch('/api/vocabulary/reading/reinforcement');if(!r.ok)throw Error('补强计划暂不可用');const next=await r.json() as Summary;if(token===epoch){data.value=next;return next}return null}
 catch(e){if(token===epoch){data.value=null;error.value=e instanceof Error?e.message:'读取失败'}return null}
 finally{if(token===epoch)loading.value=false}
}
async function startJoint(){
 if(props.blocked||loading.value||props.minutes===undefined)return;
 const latest=await load();if(!latest?.jointReview||!latest.reviewBudget||props.blocked||props.minutes===undefined)return;
 const plan=planJointLearning(props.minutes,!!props.reserveSprint,latest.jointReview,latest.reviewBudget.left,pace.value.seconds);
 if(plan.ids.length)await router.push({name:'practice',query:{reviewWords:plan.ids}});
}
async function start(){
 if(props.blocked||loading.value)return;
 const latest=await load();
 if(!latest||props.blocked||!latest.reviewBudget)return;
 const ids=latest.reinforcement.batch.slice(0,latest.reviewBudget.left);
 if(ids.length)await router.push({name:'practice',query:{reviewWords:ids}});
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
   <p v-if="data.reviewBudget" class="sub">{{data.reviewBudget.date}} · 今日已复习 {{data.reviewBudget.processed}} / {{data.reviewBudget.goal}} 个不同词条 · 推荐剩余 {{data.reviewBudget.left}} 词。各入口实际 review 记录合计，重复作答按词去重。</p>
   <p v-if="data.reviewBudget?.policy" class="sub">近7个完整学习日：{{data.reviewBudget.policy.activeDays}} 个活跃日 · 首次回忆 {{data.reviewBudget.policy.tested}} 次<template v-if="data.reviewBudget.policy.rate!==null"> · 自评成功率 {{data.reviewBudget.policy.rate}}%</template>。{{data.reviewBudget.policy.mode==='baseline'?'至少3个活跃日且30次回忆后启用个人配额。':data.reviewBudget.policy.mode==='focus'?'降低单日复习负担，集中巩固。':data.reviewBudget.policy.mode==='balanced'?'按近期学习量稳步安排。':'按近期学习量安排，最多30词。'}} 新词预算保持独立。</p>
   <p v-if="data.reviewBudget&&!data.reviewBudget.left" class="sub">今日推荐复习量已完成，优先继续积累新词；仍可从练习中心手动复习。</p>
   <section v-if="joint" class="joint-plan">
    <strong>本次联合任务 · {{joint.total}} 分钟</strong>
    <p class="sub">新词速览预留 {{joint.sprintMinutes}} 分钟；复习可用 {{joint.reviewMinutes}} 分钟。补强 {{joint.reinforcement}} 词、常规到期 {{joint.regular}} 词，合计 {{joint.ids.length}} 个不同的已认识词，按{{joint.secondsPerWord}}秒/词{{pace.measured?'（本机实测样本与缓冲）':'（初始试学估计）'}}约 {{joint.estimatedReviewMinutes.toFixed(1)}} 分钟。</p>
    <div class="row"><RouterLink v-if="joint.sprintMinutes&&!blocked" :to="{name:'sprint',query:{minutes:String(joint.sprintMinutes)},hash:'#breadth-time'}">进入预留速览 →</RouterLink><button v-if="joint.ids.length" type="button" :disabled="blocked||loading" @click="startJoint">开始联合复习 {{joint.ids.length}} 词</button></div>
    <p v-if="joint.unusedReviewMinutes>0" class="sub">余下约 {{joint.unusedReviewMinutes.toFixed(1)}} 分钟可用于阅读。每次点击重新核对候选；这是本次建议分配，实际复习时间和新词数量以学习记录为准。</p>
    <p class="sub">近7天本机 {{pace.samples}} 个不同词条有效计时样本，累计 {{pace.minutes}} 分钟。{{timingUnavailable?'本机样本暂不可读取。':pace.measured?'使用较慢四分位耗时加20%缓冲。':'至少10个不同词且累计120秒后使用个人估计。'}}计时仅覆盖词卡作答前台活动，实际总用时仍可能更长。</p>
    <p class="sub">常规复习覆盖全部个人词库的已认识词；风险词冷却期间暂缓进入本联合批次。独立速览、普通复习和补强仍可使用。</p>
   </section>
   <p class="sub">最近 {{data.scope.scanned}} / {{data.scope.total}} 份归档 · {{data.scope.supported}} 份有完整证据 · {{data.scope.cohort}} 个不同词条。<template v-if="data.scope.legacy"> {{data.scope.legacy}} 份旧归档缺完整证据。</template></p>
   <template v-if="data.scope.supported">
    <div class="metrics"><div><span>可复习</span><b>{{data.reinforcement.eligible}}</b></div><div><span>间隔或冷却</span><b>{{data.reinforcement.waitingInterval+data.reinforcement.reviewedToday+data.reinforcement.reviewCooldown}}</b></div><div><span>复测成功</span><b>{{data.reinforcement.confirmed}}</b></div></div>
    <p v-if="data.reinforcement.needsMeaning||data.reinforcement.missing" class="sub">待补释义 {{data.reinforcement.needsMeaning}} · 已不存在 {{data.reinforcement.missing}}</p>
    <button v-if="recommendedBatch.length" type="button" :disabled="blocked||loading" @click="start">开始补强 {{recommendedBatch.length}} 词</button>
    <p v-else-if="data.reinforcement.batch.length&&data.reviewBudget&&!data.reviewBudget.left" class="sub">剩余待补强词可在下一学习日继续。</p>
    <p v-else-if="data.reinforcement.nextBatchAt" class="sub">下一词可复习：{{new Date(data.reinforcement.nextBatchAt).toLocaleString('zh-CN')}}</p>
    <p v-else class="sub">当前范围暂无可直接补强的词。</p>
   </template>
   <p v-else class="sub">完成并归档含词汇证据的阅读计划后，此处可核对延迟回忆失败。</p>
   <p class="sub">仅核查最近 {{data.scope.limit}} 份归档；更新于 {{new Date(data.asOf).toLocaleString('zh-CN')}}。</p>
  </template>
  <div class="row"><button type="button" class="quiet" :disabled="blocked||loading" @click="load">刷新补强</button><RouterLink :to="{name:'reading-lab'}">查看阅读计划 →</RouterLink></div>
 </details>
</template>
<style scoped>.global-reinforcement{padding:10px 0;border-top:1px solid #8883} .joint-plan{display:grid;gap:6px;padding:8px;background:#8881;border-radius:6px}.joint-plan p{margin:0}.global-reinforcement summary{cursor:pointer}.global-reinforcement summary .sub{margin-left:8px}.metrics{display:grid;grid-template-columns:repeat(3,minmax(0,1fr));gap:6px}.metrics>div{display:grid;gap:4px;padding:8px;background:#8881;border-radius:6px}.metrics span{font-size:12px}.metrics b{font-size:20px}.reinforcement-skeleton{display:grid;gap:8px}.reinforcement-skeleton span{height:14px;border-radius:4px;background:#8882}.reinforcement-skeleton span:last-child{width:65%}</style>
