<script setup lang="ts">
import {computed,nextTick,onMounted,ref,watch} from 'vue';
import {useRoute} from 'vue-router';
import {weeklyReview,type WeeklyActivity,type WeeklyPlan,type WeeklyReading,type WeeklyTiming} from './weekly-review';
const props=defineProps<{plan:WeeklyPlan;activity:WeeklyActivity[];reading:WeeklyReading[]|null;timing:WeeklyTiming[]|null;stale:boolean}>();
const route=useRoute(),region=ref<HTMLElement|null>(null),open=ref(false);
function locate(){if(route.hash==='#weekly-learning-review'){open.value=true;void nextTick(()=>region.value?.scrollIntoView({block:'start'}))}}
onMounted(locate);watch(()=>route.hash,locate);
const report=computed(()=>weeklyReview(props.plan,props.activity,props.reading,props.timing));
const signed=(n:number)=>n>0?'+'+n:String(n);
const display=(n:number|null|undefined)=>n==null?'—':n.toLocaleString();
const rows=computed(()=>[
 {label:'速览学习日',recent:report.value.recent.activeDays,previous:report.value.previous.activeDays},
 {label:'累计处理词次',recent:report.value.recent.wordDays,previous:report.value.previous.wordDays},
 {label:'累计升星词次',recent:report.value.recent.promotedDays,previous:report.value.previous.promotedDays},
 {label:'累计暂缓词次',recent:report.value.recent.laterDays,previous:report.value.previous.laterDays},
 {label:'学习日均处理',recent:report.value.recent.perActiveDay,previous:report.value.previous.perActiveDay},
 {label:'速览有效计时（分钟）',recent:report.value.recent.timing?.samples?report.value.recent.timing.minutes:null,previous:report.value.previous.timing?.samples?report.value.previous.timing.minutes:null},
 {label:'有效阅读训练次数',recent:report.value.recent.readingAttempts,previous:report.value.previous.readingAttempts}
]);
</script>
<template>
<section id="weekly-learning-review" ref="region" class="weekly-review" aria-label="每周学习策略">
 <div class="weekly-heading"><div><h3>每周学习复盘与策略</h3><p class="sub">{{report.recent.start}} 至 {{report.recent.end}} · 完整七日</p></div><button class="quiet" type="button" :aria-expanded="open" @click="open=!open">{{open?'收起':'展开周复盘'}}</button></div>
 <template v-if="open">
  <p v-if="stale" class="sub" role="alert">当前为上次成功读取的记录；刷新成长看板后再核对策略。</p>
  <p v-if="report.change" class="sub">较前一完整七日：处理词次 {{signed(report.change.words)}} · 升星词次 {{signed(report.change.promoted)}} · 学习日 {{signed(report.change.activeDays)}}。</p>
  <p v-else class="sub">两段完整七日的服务端速览数据尚不齐全，暂不计算变化。</p>
  <div class="weekly-scroll"><table><thead><tr><th scope="col">指标</th><th scope="col">{{report.previous.start.slice(5)}}–{{report.previous.end.slice(5)}}</th><th scope="col">{{report.recent.start.slice(5)}}–{{report.recent.end.slice(5)}}</th></tr></thead><tbody><tr v-for="r in rows" :key="r.label"><th scope="row">{{r.label}}</th><td>{{display(r.previous)}}</td><td>{{display(r.recent)}}</td></tr></tbody></table></div>
  <p class="sub">北京时间，排除今天。同日词条去重后按日累计，跨日可能重复。升星词次属于自评事件；本地计时仅覆盖有记录的提交。阅读来自最近最多 200 次有效完成训练，旧样本可能不全，次数不能代表全部历史。</p>
  <div class="weekly-levels" v-if="report.recent.reading?.length"><strong>本期阅读训练等级</strong><span v-for="r in report.recent.reading" :key="r.level">{{r.level}} · {{r.attempts}} 次</span></div>
  <div class="weekly-strategy"><h4>下一阶段执行策略</h4><p>每日建议 {{plan.budget}} 词条 · {{plan.adaptive?'依据最近完整七日的 '+plan.priorDays+' 个学习日自适应':'学习样本不足，沿用初始预算'}}。今日剩余 {{plan.left}}。</p>
   <p v-if="report.time" class="sub">本浏览器上一完整七日有效计时 {{report.recent.timing?.samples}} 次，平均 {{report.recent.timing?.secondsPerAction?.toFixed(1)}} 秒。按当前全日预算及 20% 时间余量估计约 {{report.time.minutes}} 分钟，可分为约 {{report.time.batches}} 个不超过 30 分钟的时间窗口；实际组批随剩余预算调整。</p>
   <p v-else class="sub">上一完整七日需至少 10 次、累计 2 分钟计时才能估算时长；当前沿用速览小批试学。</p>
   <article v-for="p in report.priorities" :key="p.kind" class="weekly-task">
    <div v-if="p.kind==='review'"><strong>优先复现</strong><p class="sub">今日安排 {{p.count}} 个到期词条。</p></div>
    <div v-else-if="p.kind==='fresh'"><strong>持续积累</strong><p class="sub">今日安排 {{p.count}} 个新词候选。</p></div>
    <div v-else-if="p.kind==='cadence'"><strong>先提高学习连续性</strong><p class="sub">上期速览学习日少于 3 天，建议每天先完成一个 5–10 分钟批次。</p></div>
    <div v-else-if="p.kind==='fill'"><strong>补全词汇释义</strong><p class="sub">当前 {{p.count}} 个待学词条缺释义。</p></div>
    <div v-else-if="p.kind==='reading'"><strong>安排一次阅读训练</strong><p class="sub">现有样本中上期暂无有效完成记录，安排适合个人覆盖率的文章。</p></div>
    <div v-else><strong>保持当前节奏</strong><p class="sub">继续根据实际学习记录调整。</p></div>
    <RouterLink v-if="p.kind==='review'||p.kind==='fresh'||p.kind==='cadence'" :to="{name:'breadth',query:{minutes:p.kind==='cadence'?'5':'10'},hash:'#breadth-time'}">速览 →</RouterLink>
    <RouterLink v-else-if="p.kind==='fill'" :to="{name:'words',query:{mastery:'NEW',readiness:'missing'}}">补释义 →</RouterLink>
    <RouterLink v-else-if="p.kind==='reading'" :to="{name:'reading'}">阅读 →</RouterLink>
    <RouterLink v-else :to="{name:'progress',hash:'#learning-roadmap'}">路线 →</RouterLink>
   </article>
   <p class="sub">建议按当前数据生成，复现与新词共享每日词条预算。计时估算为参考，未自动修改目标、词汇星级或复习安排。</p>
  </div>
 </template>
</section>
</template>
<style scoped>
.weekly-review{display:grid;gap:10px;border-top:1px solid #8884;padding-top:14px;scroll-margin:16px}.weekly-heading,.weekly-task{display:flex;align-items:center;justify-content:space-between;gap:10px;flex-wrap:wrap}.weekly-review h3,.weekly-review h4,.weekly-review p{margin:0}.weekly-scroll{overflow-x:auto}.weekly-scroll table{width:100%;font-size:12px;border-collapse:collapse;text-align:right;font-variant-numeric:tabular-nums}.weekly-scroll th,.weekly-scroll td{padding:8px 5px;border-bottom:1px solid #8883;white-space:nowrap}.weekly-scroll th:first-child{text-align:left;font-weight:500}.weekly-levels{display:flex;gap:8px;flex-wrap:wrap;font-size:12px}.weekly-strategy{display:grid;gap:8px;padding:10px;border:1px solid #8883;border-radius:8px}.weekly-task{padding:8px 0;border-top:1px solid #8883}.weekly-task>div{flex:1;min-width:0}.weekly-task a{white-space:nowrap;font-size:13px}
</style>
