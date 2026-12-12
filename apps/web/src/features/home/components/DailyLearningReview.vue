<script setup lang="ts">
import {computed,nextTick,onMounted,onBeforeUnmount,ref,watch} from 'vue';
import {useRoute} from 'vue-router';
import WeeklyLearningReview from './WeeklyLearningReview.vue';
import type {WeeklyPlan} from '../model/weekly-review';
import {dailyReview,type DailyActivity,type DailySnapshot,type DailyReading,type DailyBudget} from '../model/daily-review';
import {readTiming,TIMING_PREFIX,type TimingSample} from '../../../shared/learning/timing/breadth-timing';
const props=defineProps<{activity:DailyActivity[];snapshots:DailySnapshot[];reading:DailyReading[]|null;budget:DailyBudget&WeeklyPlan;revision:number;stale:boolean}>();
const route=useRoute(),region=ref<HTMLElement|null>(null);
const selected=ref(props.budget.date),timing=ref<TimingSample[]|null>(null),now=ref(Date.now());
const dates=computed(()=>[...new Set(props.activity.map(a=>a.date).concat(props.budget.date))].sort().reverse());
watch(()=>props.budget.date,(next,previous)=>{if(selected.value===previous||!dates.value.includes(selected.value))selected.value=next});
function refreshTiming(){now.value=Date.now();try{timing.value=readTiming(localStorage,now.value)}catch{timing.value=null}}
function onStorage(e:StorageEvent){if(e.key===null||e.key.startsWith(TIMING_PREFIX))refreshTiming()}
function locate(){if(route.hash==='#daily-learning-review')void nextTick(()=>region.value?.scrollIntoView({block:'start'}))}
onMounted(()=>{refreshTiming();locate();window.addEventListener('storage',onStorage)});
onBeforeUnmount(()=>window.removeEventListener('storage',onStorage));
watch(()=>props.revision,refreshTiming);watch(()=>route.hash,locate);
const review=computed(()=>dailyReview(selected.value,props.activity,props.snapshots,props.reading,timing.value,props.budget,now.value));
const signed=(v:number)=>v>0?'+'+v:v.toString();
</script>
<template>
<section id="daily-learning-review" ref="region" class="daily-review" aria-label="每日学习复盘">
 <div class="review-heading"><div><h3>每日学习复盘</h3><p class="sub">近 30 天 · 北京时间（UTC+8）</p></div><label>日期 <select v-model="selected"><option v-for="d in dates" :key="d" :value="d">{{d}}{{d===budget.date?' · 今日':''}}</option></select></label></div>
 <p v-if="stale" class="sub" role="alert">当前显示上次成功读取的服务端记录，请刷新成长看板后核对最新数据。</p>
 <div class="review-metrics"><div><span>实际处理词条</span><strong>{{review.activity?.words??'—'}}</strong><small>独立词条数</small></div><div><span>实际升星</span><strong>{{review.activity?.promoted??'—'}}</strong><small>NEW → PASSIVE</small></div><div><span>暂缓词条</span><strong>{{review.activity?.later??'—'}}</strong><small>与确认可重叠</small></div><div><span>有效速览计时</span><strong>{{review.timing?.samples?review.timing.minutes+' 分钟':'—'}}</strong><small>{{review.timing===null?'本地记录不可读取':review.timing.samples?review.timing.samples+' 次已计时提交':'暂无本地计时样本'}}</small></div></div>
 <p class="sub" v-if="review.activity">确认理解 {{review.activity.known}} 个词条 · 实际操作 {{review.activity.actions}} 次。同日独立词条去重，升星属于自评变化；确认、暂缓可能涉及同一词。有效计时只来自本浏览器成功提交的速览样本，不代表全部学习用时。</p>
 <div class="review-group"><h4>词汇量实际观测</h4><template v-if="review.snapshot"><div class="review-line"><span>归并词头估计</span><strong>{{review.snapshot.headwordEstimate.toLocaleString()}}</strong><span>已认识词形 {{review.snapshot.knownForms.toLocaleString()}}</span></div><p v-if="review.change" class="sub">{{review.change.from}} → {{review.change.to}} · 词头 {{signed(review.change.headwords)}} · 词形 {{signed(review.change.forms)}}。与上一同口径观测比较，间隔可能超过一天；包含导入、升降星及其他词库变化。</p><p v-else class="sub">暂无更早的同口径观测，暂不计算变化。</p></template><p v-else class="sub">当日暂无保存的词汇量快照。</p></div>
 <div class="review-group"><div class="review-heading"><h4>阅读表现</h4><RouterLink :to="{name:'reading'}">进入阅读 →</RouterLink></div><p v-if="review.reading===null" class="sub">阅读数据未成功读取。</p><p v-else-if="!review.reading.length" class="sub">现有阅读样本中当天暂无完成记录。</p><template v-else><p>有效完成 {{review.readingAttempts}} 次</p><div v-for="r in review.reading" :key="r.level" class="review-reading"><strong>{{r.level}}</strong><span>{{r.attempts}} 次</span><span>{{r.wpm===null?'暂无速度数据':r.wpm+' WPM'}}</span><span>正确率 {{r.accuracy}}%</span><span>每百词查词 {{r.lookupPer100}}</span></div></template><p class="sub">按等级分别展示最近最多 200 条有效完成训练的服务端分日统计，历史样本可能不完整；不跨等级合并速度或正确率。</p></div>
 <div v-if="review.budget" class="review-group"><div class="review-heading"><h4>当前学习计划</h4><RouterLink :to="{name:'growth',hash:'#learning-roadmap'}">动态学习路线 →</RouterLink></div><div class="review-line"><strong>{{review.budget.processed}} / {{review.budget.budget}} 词条</strong><span>剩余建议 {{review.budget.left}}</span></div><progress :value="Math.min(review.budget.processed,review.budget.budget)" :max="Math.max(1,review.budget.budget)" aria-label="当前每日建议预算"></progress><div class="review-line"><RouterLink :to="{name:'sprint'}">到期可复现 {{review.budget.due}} →</RouterLink><RouterLink :to="{name:'words',query:{mastery:'NEW',readiness:'missing'}}">待补释义 {{review.budget.missing}} →</RouterLink></div><p class="sub">当前预算为查询时的建议；历史预算没有独立存档，复盘过去日期只展示实际学习成果。</p></div>
 <p v-else class="sub">历史日期仅展示实际学习成果，历史预算未存档。</p>
 <WeeklyLearningReview :plan="budget" :activity="activity" :reading="reading" :timing="timing" :stale="stale" :revision="revision"/>
</section>
</template>
<style scoped>
.daily-review{scroll-margin:16px;display:grid;gap:10px;margin:16px 0;padding:14px;border:1px solid #dce2f5;border-radius:10px;min-width:0}.review-heading,.review-line{display:flex;align-items:center;justify-content:space-between;gap:8px;flex-wrap:wrap}.daily-review h3,.daily-review h4,.daily-review p{margin:0}.review-metrics{display:grid;grid-template-columns:repeat(4,minmax(0,1fr));gap:8px}.review-metrics>div{display:grid;gap:5px;padding:9px;border:1px solid #8883;border-radius:8px;min-width:0;overflow-wrap:anywhere}.review-metrics span,.review-metrics small{font-size:12px}.review-metrics strong{font-size:20px;font-variant-numeric:tabular-nums}.review-group{display:grid;gap:8px;padding-top:10px;border-top:1px solid #8883}.review-reading{display:flex;gap:8px;align-items:center;flex-wrap:wrap;font-size:13px;padding:6px 0}.daily-review progress{width:100%;height:7px;accent-color:#5268d8}.daily-review a{font-size:13px;color:#344dbb}@media(max-width:600px){.review-metrics{grid-template-columns:repeat(2,minmax(0,1fr))}}
</style>
