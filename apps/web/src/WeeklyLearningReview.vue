<script setup lang="ts">
import {computed,nextTick,onMounted,onBeforeUnmount,ref,watch} from 'vue';
import {useRoute} from 'vue-router';
import {weeklyReview,type WeeklyActivity,type WeeklyPlan,type WeeklyReading,type WeeklyTiming} from './weekly-review';
const props=defineProps<{plan:WeeklyPlan;activity:WeeklyActivity[];reading:WeeklyReading[]|null;timing:WeeklyTiming[]|null;stale:boolean;revision?:number}>();
const route=useRoute(),region=ref<HTMLElement|null>(null),open=ref(false);
function locate(){if(route.hash==='#weekly-learning-review'){open.value=true;void nextTick(()=>region.value?.scrollIntoView({block:'start'}))}}
onMounted(locate);watch(()=>route.hash,locate);
const report=computed(()=>weeklyReview(props.plan,props.activity,props.reading,props.timing));
type Timing={events:number;timed:number;milliseconds:number;activeMinutes:number|null;coverage:number|null};
type ServerWeek={start:string;end:string;days:number;reviewed:number;correct:number;recallRate:number|null;timing:{breadth:Timing;review:Timing}};
type ServerReport={asOf:string;through:string;recent:ServerWeek;previous:ServerWeek};
const server=ref<ServerReport|null>(null),serverBusy=ref(false),serverError=ref('');
let epoch=0;
const evidence=computed(()=>{const d=server.value,r=report.value;if(!d||d.recent.days!==7||d.previous.days!==7||d.recent.start!==r.recent.start||d.recent.end!==r.recent.end||d.previous.start!==r.previous.start||d.previous.end!==r.previous.end)return null;return d});
async function loadServer(){const token=++epoch;serverBusy.value=true;serverError.value='';try{const r=await fetch('/api/vocabulary/reading/weekly-review',{cache:'no-store'});if(!r.ok)throw Error('服务器周复盘暂不可用');const next=await r.json() as ServerReport;if(token===epoch){server.value=next;if(!evidence.value)serverError.value='学习日已变化，请刷新成长看板。'}}catch(e){if(token===epoch){server.value=null;serverError.value=e instanceof Error?e.message:'读取失败'}}finally{if(token===epoch)serverBusy.value=false}}
watch([open,()=>props.revision,()=>props.plan.date],([expanded])=>{if(expanded)void loadServer();else{epoch++;serverBusy.value=false;server.value=null}});
onBeforeUnmount(()=>{epoch++});
const serverTime=computed(()=>{const t=evidence.value?.recent.timing.breadth;if(!t||t.timed<10||t.milliseconds<120000||!props.plan.budget)return null;const seconds=t.milliseconds/t.timed/1000,minutes=Math.ceil(props.plan.budget*seconds/60/.8);return {seconds,minutes,batches:Math.ceil(minutes/30),samples:t.timed}});
const lowRecall=computed(()=>{const w=evidence.value?.recent;return !serverBusy.value&&!serverError.value&&!props.stale&&!!w&&w.reviewed>=20&&w.correct/w.reviewed<.6});
const percent=(n:number|null|undefined)=>n==null?'—':n+'%';
const signed=(n:number)=>n>0?'+'+n:String(n);
const display=(n:number|null|undefined)=>n==null?'—':n.toLocaleString();
const rows=computed(()=>[
 {label:'速览学习日',recent:report.value.recent.activeDays,previous:report.value.previous.activeDays},
 {label:'累计处理词次',recent:report.value.recent.wordDays,previous:report.value.previous.wordDays},
 {label:'累计升星词次',recent:report.value.recent.promotedDays,previous:report.value.previous.promotedDays},
 {label:'累计暂缓词次',recent:report.value.recent.laterDays,previous:report.value.previous.laterDays},
 {label:'学习日均处理',recent:report.value.recent.perActiveDay,previous:report.value.previous.perActiveDay},
 {label:'本机速览计时（分钟）',recent:report.value.recent.timing?.samples?report.value.recent.timing.minutes:null,previous:report.value.previous.timing?.samples?report.value.previous.timing.minutes:null},
 {label:'服务器速览计时（分钟）',recent:evidence.value?.recent.timing.breadth.activeMinutes,previous:evidence.value?.previous.timing.breadth.activeMinutes},
 {label:'服务器复习计时（分钟）',recent:evidence.value?.recent.timing.review.activeMinutes,previous:evidence.value?.previous.timing.review.activeMinutes},
 {label:'首次复习词次',recent:evidence.value?.recent.reviewed,previous:evidence.value?.previous.reviewed},
 {label:'首次自评成功率（%）',recent:evidence.value?.recent.recallRate,previous:evidence.value?.previous.recallRate},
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
  <div class="weekly-heading"><span v-if="serverBusy" class="sub" role="status">正在核对服务器学习证据</span><span v-else-if="serverError" class="sub" role="alert">{{serverError}}</span><span v-else-if="evidence" class="sub">跨设备学习记录已读取</span><button class="quiet" type="button" :disabled="serverBusy" @click="loadServer">刷新跨设备数据</button></div>
  <div class="weekly-scroll"><table><thead><tr><th scope="col">指标</th><th scope="col">{{report.previous.start.slice(5)}}–{{report.previous.end.slice(5)}}</th><th scope="col">{{report.recent.start.slice(5)}}–{{report.recent.end.slice(5)}}</th></tr></thead><tbody><tr v-for="r in rows" :key="r.label"><th scope="row">{{r.label}}</th><td>{{display(r.previous)}}</td><td>{{display(r.recent)}}</td></tr></tbody></table></div>
  <p class="sub">北京时间，排除今天。同日词条去重后按日累计，跨日可能重复。升星词次属于自评事件；本地计时仅覆盖有记录的提交。阅读来自最近最多 200 次有效完成训练，旧样本可能不全，次数不能代表全部历史。</p>
  <p v-if="evidence" class="sub">服务器计时覆盖：速览 {{percent(evidence.previous.timing.breadth.coverage)}} → {{percent(evidence.recent.timing.breadth.coverage)}}；复习 {{percent(evidence.previous.timing.review.coverage)}} → {{percent(evidence.recent.timing.review.coverage)}}。本机与服务器计时可能重叠，分别展示，不相加。首次复习按每天每词的首条 review 自评统计，与长期记忆保持率独立。</p>
  <div class="weekly-levels" v-if="report.recent.reading?.length"><strong>本期阅读训练等级</strong><span v-for="r in report.recent.reading" :key="r.level">{{r.level}} · {{r.attempts}} 次</span></div>
  <div class="weekly-strategy"><h4>下一阶段执行策略</h4><p>每日建议 {{plan.budget}} 词条 · {{plan.adaptive?'依据最近完整七日的 '+plan.priorDays+' 个学习日自适应':'学习样本不足，沿用初始预算'}}。今日剩余 {{plan.left}}。</p>
   <p v-if="serverTime&&!serverBusy&&!serverError&&!stale" class="sub">跨设备上一完整七日有效速览计时 {{serverTime.samples}} 次，平均 {{serverTime.seconds.toFixed(1)}} 秒。按当前全日预算与20%时间余量估计约 {{serverTime.minutes}} 分钟，可分为 {{serverTime.batches}} 个不超过30分钟的时间窗口。</p>
   <p v-else-if="report.time" class="sub">本浏览器上一完整七日有效计时 {{report.recent.timing?.samples}} 次，平均 {{report.recent.timing?.secondsPerAction?.toFixed(1)}} 秒。按当前全日预算及 20% 时间余量估计约 {{report.time.minutes}} 分钟，可分为约 {{report.time.batches}} 个不超过 30 分钟的时间窗口；实际组批随剩余预算调整。</p>
   <p v-else class="sub">上一完整七日需至少 10 次、累计 2 分钟计时才能估算时长；当前沿用速览小批试学。</p>
   <article v-if="lowRecall" class="weekly-task"><div><strong>提高遗忘词补强优先级</strong><p class="sub">本期首次回忆成功 {{evidence?.recent.correct}} / {{evidence?.recent.reviewed}} 词次，低于60%。先核对已有补强建议，同时保留新词积累时间。</p></div><RouterLink :to="{name:'sprint'}">学习计划 →</RouterLink></article>
   <article v-for="p in report.priorities" :key="p.kind" class="weekly-task">
    <div v-if="p.kind==='review'"><strong>优先复现</strong><p class="sub">今日安排 {{p.count}} 个到期词条。</p></div>
    <div v-else-if="p.kind==='fresh'"><strong>持续积累</strong><p class="sub">今日安排 {{p.count}} 个新词候选。</p></div>
    <div v-else-if="p.kind==='cadence'"><strong>先提高学习连续性</strong><p class="sub">上期速览学习日少于 3 天，建议每天先完成一个 5–10 分钟批次。</p></div>
    <div v-else-if="p.kind==='fill'"><strong>补全词汇释义</strong><p class="sub">当前 {{p.count}} 个待学词条缺释义。</p></div>
    <div v-else-if="p.kind==='reading'"><strong>安排一次阅读训练</strong><p class="sub">现有样本中上期暂无有效完成记录，安排适合个人覆盖率的文章。</p></div>
    <div v-else><strong>保持当前节奏</strong><p class="sub">继续根据实际学习记录调整。</p></div>
    <RouterLink v-if="p.kind==='review'||p.kind==='fresh'||p.kind==='cadence'" :to="{name:'sprint',query:{minutes:p.kind==='cadence'?'5':'10'},hash:'#breadth-time'}">速览 →</RouterLink>
    <RouterLink v-else-if="p.kind==='fill'" :to="{name:'words',query:{mastery:'NEW',readiness:'missing'}}">补释义 →</RouterLink>
    <RouterLink v-else-if="p.kind==='reading'" :to="{name:'reading'}">阅读 →</RouterLink>
    <RouterLink v-else :to="{name:'growth',hash:'#learning-roadmap'}">路线 →</RouterLink>
   </article>
   <p class="sub">建议按当前数据生成，复现与新词共享每日词条预算。计时估算为参考，未自动修改目标、词汇星级或复习安排。</p>
  </div>
 </template>
</section>
</template>
<style scoped>
.weekly-review{display:grid;gap:10px;border-top:1px solid #8884;padding-top:14px;scroll-margin:16px}.weekly-heading,.weekly-task{display:flex;align-items:center;justify-content:space-between;gap:10px;flex-wrap:wrap}.weekly-review h3,.weekly-review h4,.weekly-review p{margin:0}.weekly-scroll{overflow-x:auto}.weekly-scroll table{width:100%;font-size:12px;border-collapse:collapse;text-align:right;font-variant-numeric:tabular-nums}.weekly-scroll th,.weekly-scroll td{padding:8px 5px;border-bottom:1px solid #8883;white-space:nowrap}.weekly-scroll th:first-child{text-align:left;font-weight:500}.weekly-levels{display:flex;gap:8px;flex-wrap:wrap;font-size:12px}.weekly-strategy{display:grid;gap:8px;padding:10px;border:1px solid #8883;border-radius:8px}.weekly-task{padding:8px 0;border-top:1px solid #8883}.weekly-task>div{flex:1;min-width:0}.weekly-task a{white-space:nowrap;font-size:13px}
</style>
