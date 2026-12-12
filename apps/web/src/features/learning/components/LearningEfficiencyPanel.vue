<script setup lang="ts">
import {computed,onMounted,onBeforeUnmount,ref} from 'vue';
import {readTiming,summarizeTiming,TIMING_PREFIX,type TimingSample} from '../../../shared/learning/timing/breadth-timing';
import {paceEfficiency,readingEfficiency,repeatedCoverage,type PaceRow,type ReadingSample,type ReadingSeries} from '../model/learning-efficiency';
const props=defineProps<{pace:PaceRow[];reading:{recent:ReadingSample[];coverageSeries:ReadingSeries[]}|null}>();
const period=ref(7),level=ref('B1'),strategy=ref('full');
const timingRows=ref<TimingSample[]>([]),timingReadError=ref(false),timingNow=ref(Date.now());
function refreshTiming(){try{timingNow.value=Date.now();timingRows.value=readTiming(localStorage,timingNow.value);timingReadError.value=false}catch{timingReadError.value=true}}
function onStorage(e:StorageEvent){if(e.key===null||e.key.startsWith(TIMING_PREFIX))refreshTiming()}
onMounted(()=>{refreshTiming();window.addEventListener('storage',onStorage)});onBeforeUnmount(()=>window.removeEventListener('storage',onStorage));
const timed=computed(()=>summarizeTiming(timingRows.value,timingNow.value,period.value));
const breadth=computed(()=>{const row=props.pace.find(p=>p.days===period.value);return row?paceEfficiency(row):null});
const measured=computed(()=>props.reading?readingEfficiency(props.reading.recent,props.reading.coverageSeries,level.value,strategy.value):null);
const repeated=computed(()=>repeatedCoverage(props.reading?.coverageSeries??[]).filter(r=>level.value==='all'||r.level===level.value));
const showAll=ref(false);
const fmt=(value:number|null,unit='')=>value===null?'—':value.toLocaleString('zh-CN')+unit;
const signed=(value:number)=> (value>0?'+':'')+value.toFixed(1);
</script>
<template>
 <section class="efficiency-panel" aria-label="学习投入与产出">
  <div class="eff-heading"><div><h3>学习投入与产出</h3><p class="sub">真实提交记录、去重升星和阅读计时。</p></div><RouterLink :to="{name:'sprint'}">继续积累 →</RouterLink></div>
  <div class="eff-heading"><h4>万词速览</h4><div class="eff-tabs" role="group" aria-label="速览统计周期"><button v-for="p in [7,30]" :key="p" type="button" :class="{selected:period===p}" :aria-pressed="period===p" @click="period=p">近 {{p}} 天</button></div></div>
  <template v-if="breadth">
   <div class="eff-metrics">
    <div><span>投入 · 提交操作</span><strong>{{breadth.actions.toLocaleString()}}</strong><small>{{breadth.activeDays}} / {{breadth.days}} 个学习日</small></div>
    <div><span>产出 · 去重升星</span><strong>{{breadth.uniquePromoted.toLocaleString()}}</strong><small>去重处理 {{breadth.uniqueWords}} 词</small></div>
    <div><span>每百个处理词的升星数</span><strong>{{fmt(breadth.uniqueYield,'%')}}</strong><small>实际升星事件 {{breadth.promotionEvents}} 次</small></div>
    <div><span>每百次操作的升星事件</span><strong>{{fmt(breadth.promotionYield,'%')}}</strong><small>学习日均处理 {{fmt(breadth.perActiveDay)}} 词</small></div>
   </div>
   <p v-if="!breadth.actions" class="sub">本周期尚无速览提交记录。</p><p class="sub">含当日的北京时间窗口；7 天与 30 天重叠。升星为 NEW → PASSIVE 的实际事件，属于自评，含确认原本认识的词。下方计时样本仅包含本浏览器新记录的成功提交，历史操作仍保留在上方统计。</p>
  </template><p v-else class="sub">暂无此周期数据。</p>
  <div class="eff-heading"><h4>速览计时 · 本浏览器</h4><button type="button" class="quiet" @click="refreshTiming">刷新</button></div><p v-if="timingReadError" class="sub" role="alert">本地计时数据不可读取。</p><template v-else><div class="eff-metrics"><div><span>有计时的操作</span><strong>{{timed.samples}}</strong><small>仅成功提交样本</small></div><div><span>估计有效时间</span><strong>{{fmt(timed.minutes,' 分钟')}}</strong><small>按成功提交日归属</small></div><div><span>样本内实际升星</span><strong>{{timed.promoted}}</strong><small>去重 {{timed.uniquePromoted}} 词</small></div><div><span>每小时升星事件</span><strong>{{fmt(timed.perHour)}}</strong><small>至少 5 次且累计 1 分钟才计算</small></div></div><p class="sub">只累计前台有焦点且近期有操作的速览时间；连续 60 秒无操作暂停，后台、长调度间隔与提交等待时间排除。失败或重放提交、未完成操作、少于 1 秒或超出 1 小时的区间不纳入样本。数据仅在当前浏览器保留约 31 天，不代表全部学习时长、长期记忆保持率或实际净增长。</p></template>
  <div class="eff-heading"><h4>阅读信息获取效率</h4><RouterLink :to="{name:'reading'}">进入阅读训练 →</RouterLink></div>
  <template v-if="reading">
   <div class="eff-filters"><label>等级 <select v-model="level"><option value="all">全部等级（混合样本）</option><option v-for="l in ['A1','A2','B1','B2','C1','C2']" :key="l">{{l}}</option></select></label><label>方式 <select v-model="strategy"><option value="full">全文阅读</option><option value="skim">略读主旨</option><option value="scan">扫读定位</option><option value="all">全部方式</option></select></label></div>
   <template v-if="measured">
    <div class="eff-metrics">
     <div><span>有效计时</span><strong>{{fmt(measured.minutes,' 分钟')}}</strong><small>{{measured.timed}} / {{measured.attempts}} 次有计时及词数</small></div>
     <div><span>阅读速度</span><strong>{{fmt(measured.wpm,' WPM')}}</strong><small>计时样本 {{measured.tokens}} 词次</small></div>
     <div><span>客观题正确率</span><strong>{{fmt(measured.accuracy,'%')}}</strong><small>{{measured.correct}} / {{measured.total}} 题</small></div>
     <div><span>每百词查词</span><strong>{{fmt(measured.lookupPer100)}}</strong><small>{{measured.lookupSamples}} 次有查词及词数记录</small></div>
    </div>
    <p v-if="!measured.attempts" class="sub">最近记录中没有该等级和方式的训练，切换筛选或完成一次训练后刷新。</p>
   </template>
   <p class="sub">只使用接口最近 20 条有效完成训练；阅读时长为用户主动计时，速度按总词次 / 总时长计算，重复文章仍计作训练。比较速度时应固定等级与训练方式，并同时检查正确率。各指标的有效样本可能不同。</p>
   <div class="eff-heading"><h4>固定文章的覆盖变化</h4><span class="sub">{{repeated.length}} 个可比较版本</span></div>
   <p v-if="!repeated.length" class="sub">该等级暂无同一正文版本的重复训练记录。</p>
   <article v-for="r in (showAll?repeated:repeated.slice(0,5))" :key="r.key" class="eff-repeat"><div><strong>{{r.title}}</strong><p class="sub">{{r.level}} · {{r.attempts}} 次 · 精确 {{r.before}}% → {{r.after}}%</p></div><div class="eff-delta" :class="{positive:r.delta>0,negative:r.delta<0}">{{signed(r.delta)}}<small> 个百分点</small></div></article>
   <button v-if="repeated.length>5" type="button" class="quiet" @click="showAll=!showAll">{{showAll?'收起':'查看全部 '+repeated.length+' 个版本'}}</button>
   <p class="sub">使用成长接口最近 200 条已完成训练的有效版本快照；同等级筛选，包含各训练方式。覆盖变化可能来自熟词导入、学习、降星等操作，不能单独归因于速览投入。</p>
  </template><p v-else class="sub">阅读统计尚未加载。</p>
 </section>
</template>
<style scoped>
.efficiency-panel{display:grid;gap:12px;border:1px solid #e3e7ee;border-radius:10px;padding:16px;margin:16px 0}.eff-heading{display:flex;gap:10px;justify-content:space-between;align-items:center;flex-wrap:wrap}.eff-heading h3,.eff-heading h4,.eff-heading p{margin:0}.eff-heading h4{font-size:14px}.eff-heading a{color:#344dbb;font-size:13px}.eff-tabs,.eff-filters{display:flex;gap:6px;align-items:center;flex-wrap:wrap}.eff-tabs button{background:#f2f4f8;color:#475675;font-size:12px;padding:7px 10px}.eff-tabs button.selected{background:#e4e9fc;color:#344dbb}.eff-filters label{display:flex;gap:6px;align-items:center;font-size:12px;margin:0}.eff-filters select{padding:6px 8px}.eff-metrics{display:grid;grid-template-columns:repeat(4,minmax(0,1fr));gap:8px}.eff-metrics>div{display:grid;gap:6px;padding:10px;border:1px solid #e3e7ee;border-radius:8px;min-width:0;overflow-wrap:anywhere}.eff-metrics span,.eff-metrics small{font-size:12px;color:#59677a}.eff-metrics strong{font-size:22px;font-variant-numeric:tabular-nums;color:#27344a}.eff-repeat{display:flex;justify-content:space-between;gap:10px;align-items:center;padding:8px 0;border-bottom:1px solid #e3e7ee;overflow-wrap:anywhere}.eff-repeat p{margin:4px 0}.eff-delta{font-size:16px;font-weight:600;text-align:right;white-space:nowrap}.eff-delta small{font-size:11px;font-weight:400}.eff-delta.positive{color:#287658}.eff-delta.negative{color:#a55750}.efficiency-panel>p{margin:0;font-size:12px;line-height:1.6}@media(max-width:740px){.eff-metrics{grid-template-columns:repeat(2,minmax(0,1fr))}}@media(max-width:480px){.efficiency-panel{padding:10px}.eff-metrics strong{font-size:18px}}
</style>
