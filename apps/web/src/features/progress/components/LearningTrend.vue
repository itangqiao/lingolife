<script setup lang="ts">
import {ref,computed,onMounted,onBeforeUnmount,watch} from 'vue';
import BreadthRetention from '../../breadth/components/BreadthRetention.vue';
import JointStrategyComparison from '../../learning/components/JointStrategyComparison.vue';
import {learningBottlenecks} from '../../learning/model/learning-bottlenecks';
import {trendBars} from '../model/learning-trend-chart';
import StrategyObservation from '../../learning/components/StrategyObservation.vue';
type Day={date:string;processed:number;promoted:number;reviewed:number;correct:number};
type Timing={events:number;timed:number;milliseconds:number;successes:number;coverage:number|null;activeMinutes:number|null;secondsPerEvent:number|null;eventsPerHour:number|null;successesPerHour:number|null};
type Period={timing?:{breadth:Timing;review:Timing};days:number;processed:number;promoted:number;reviewed:number;correct:number;activeDays:number;recallRate:number|null;promotionsPerActiveDay:number|null};
type Trend={asOf:string;through:string;rows:Day[];periods:Period[]};
const props=defineProps<{entry?:boolean}>();
const region=ref<HTMLDetailsElement|null>(null);
const data=ref<Trend|null>(null),busy=ref(false),error=ref(''),range=ref(30);
let epoch=0;
const period=computed(()=>data.value?.periods.find(p=>p.days===range.value));
const rows=computed(()=>data.value?.rows.slice(-range.value)??[]);
const bars=computed(()=>trendBars(rows.value,range.value===365?7:1));
const peak=computed(()=>Math.max(1,...bars.value.map(r=>r.promoted)));
const bottlenecks=computed(()=>data.value?learningBottlenecks(data.value.rows,data.value.periods.find(p=>p.days===7)?.timing):[]);
async function load(){
 if(busy.value)return;
 const token=++epoch;busy.value=true;error.value='';
 try{const r=await fetch('/api/vocabulary/reading/learning-trend',{cache:'no-store'});if(!r.ok)throw Error('学习趋势暂不可用');const next=await r.json() as Trend;if(token===epoch)data.value=next}
 catch(e){if(token===epoch)error.value=e instanceof Error?e.message:'读取失败'}
 finally{if(token===epoch)busy.value=false}
}
function toggle(e:Event){if((e.currentTarget as HTMLDetailsElement).open&&!data.value)void load()}
function openEntry(){if(props.entry&&region.value){region.value.open=true;if(!data.value)void load()}}
onMounted(openEntry);watch(()=>props.entry,openEntry);
onBeforeUnmount(()=>{epoch++});
</script>
<template>
 <details ref="region" class="learning-trend" @toggle="toggle"><summary>长期学习趋势</summary>
  <div class="row trend-controls"><label>观察范围 <select v-model.number="range"><option v-for="n in [7,30,90,365]" :key="n" :value="n">最近{{n}}天</option></select></label><button type="button" class="quiet" :disabled="busy" @click="load">刷新</button></div>
  <div v-if="busy&&!data" class="trend-skeleton" role="status" aria-label="正在读取学习趋势"></div><p v-if="error" class="sub" role="alert">{{error}}</p>
  <template v-if="period&&data">
   <p class="sub">截至 {{data.through}}（北京时间完整学习日） · {{period.activeDays}} / {{period.days}} 个活跃日</p>
   <div class="trend-metrics"><div><span>认识确认</span><strong>{{period.promoted}}</strong></div><div><span>复习词次</span><strong>{{period.reviewed}}</strong></div><div><span>首次回忆成功率</span><strong>{{period.recallRate===null?'—':period.recallRate+'%'}}</strong></div></div>
   <div class="trend-chart" :aria-label="range===365?'每7日认识确认词次':'每日认识确认词次'" role="img"><div v-for="bar in bars" :key="bar.start" :title="bar.start+(bar.days>1?' 至 '+bar.end:'')+'：'+bar.promoted+'词次'" class="trend-bar" :style="{height:Math.max(1,bar.promoted/peak*100)+'%'}"></div></div><p v-if="range===365" class="sub">年度图表按每7个连续日汇总，最早一组可能不足7天；完整周期统计仍按365天计算。</p>
   <p class="sub">累计速览 {{period.processed}} 词次 · 每活跃日认识确认 {{period.promotionsPerActiveDay??'—'}} 词。回忆成功率来自 {{period.reviewed}} 次首次词卡自评。</p>
   <details v-if="period.timing" class="timing-details"><summary>有效学习效率 · 服务器计时</summary>
    <div v-for="item in [{label:'词头速览',stats:period.timing.breadth,success:'认识确认'},{label:'词卡复习',stats:period.timing.review,success:'自评成功'}]" :key="item.label" class="timing-item">
     <strong>{{item.label}}</strong>
     <p class="sub">有效时长 {{item.stats.activeMinutes??'—'}} 分钟 · 计时 {{item.stats.timed}} / {{item.stats.events}} 次（{{item.stats.coverage===null?'—':item.stats.coverage+'%'}}）</p>
     <p class="sub">平均 {{item.stats.secondsPerEvent??'—'}} 秒/次 · {{item.stats.eventsPerHour??'—'}} 次/小时 · {{item.success}} {{item.stats.successesPerHour??'—'}} 次/小时</p>
     <p v-if="item.stats.eventsPerHour===null" class="sub">至少5条有效计时且累计1分钟后显示每小时速率。</p>
    </div>
    <p class="sub">只用有计时的事件计算速率，重复操作按事件计数；未同步记录与其他学习活动不计入时长。不同设备同时学习时，累计时长可能重叠。计时覆盖偏低时速率代表部分样本。</p>
   </details>
   <p class="sub">按词条及学习日去重，跨日重复计数；认识确认是 NEW→PASSIVE 的记录词次，与净词汇增长、长期记忆保持率分别统计。空白日期表示暂无相关记录，当前日尚未纳入。</p>
  </template>
  <details v-if="bottlenecks.length" class="bottlenecks"><summary>近期学习瓶颈 · {{bottlenecks[0].title}}</summary>
   <p class="sub">固定比较最近两个完整7日窗口，与上方图表范围独立。</p>
   <div v-for="item in bottlenecks" :key="item.kind" class="bottleneck"><strong>{{item.title}}</strong><p class="sub">{{item.detail}}</p></div>
   <p class="sub">初始提示规则：活跃日少于3日；至少20次首次复习且成功率低于60%；两周均至少3个活跃日、前周至少20次认识确认且日均下降超过30%；至少20次操作且计时覆盖低于50%。仅用于发现可能的学习限制，不自动改变配额。</p>
  </details>
  <BreadthRetention/>
  <JointStrategyComparison/>
  <StrategyObservation v-if="data" :rows="data.rows" :as-of="data.asOf" :stale="busy||!!error"/>
 </details>
</template>
<style scoped>.learning-trend{padding:8px 0;border-top:1px solid #8883}.learning-trend summary{cursor:pointer;margin-bottom:8px}.trend-controls{justify-content:space-between}.trend-metrics{display:grid;grid-template-columns:repeat(3,minmax(0,1fr));gap:6px}.trend-metrics>div{display:grid;gap:4px;padding:8px;border-radius:6px;background:#8881}.trend-metrics span{font-size:12px}.trend-metrics strong{font-size:20px}.trend-chart{height:60px;display:flex;gap:1px;align-items:flex-end;margin:8px 0}.trend-bar{flex:1;min-width:0;background:#5268d8;border-radius:2px 2px 0 0}.trend-skeleton{height:90px;background:#8882;border-radius:6px}.timing-details{margin:8px 0}.timing-item{padding:8px 0;border-top:1px solid #8882}.timing-item p{margin:4px 0}.bottlenecks{border-top:1px solid #8883;padding:8px 0}.bottleneck{padding:6px 0}.bottleneck p{margin:3px 0}</style>
