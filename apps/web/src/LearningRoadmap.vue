<script setup lang="ts">
import {computed,nextTick,onMounted,ref,watch} from 'vue';
import {useRoute} from 'vue-router';
import {examCoverage,type VocabularyBank,type CoverageWord} from './vocabulary-tags';
import {learningRoadmap,type RoadmapPlan,type RoadmapBand,type RoadmapReading,type RoadmapTask} from './learning-roadmap';
const props=defineProps<{plan:RoadmapPlan&{date:string;budget:number;processed:number;adaptive:boolean;priorDays:number};headwords:number;frequency?:{snapshotId:string;bands:RoadmapBand[]};banks:VocabularyBank[];words:CoverageWord[];wordsReady:boolean;reading:RoadmapReading|null;pace:{days:number;activeDays:number;perActiveDay:number|null}[]}>();
const exam=computed(()=>props.wordsReady?examCoverage(props.banks,props.words).rows:null);
const route=useRoute(),region=ref<HTMLElement|null>(null);
function locate(){if(route.hash==='#learning-roadmap')void nextTick(()=>region.value?.scrollIntoView({block:'start'}))}
onMounted(locate);watch(()=>route.hash,locate);
const roadmap=computed(()=>learningRoadmap(props.plan,props.headwords,props.frequency,exam.value,props.reading));
const pace7=computed(()=>props.pace.find(p=>p.days===7));
const expanded=ref(false);
const labels:Record<string,string>={'main-idea':'主旨',thesis:'观点',detail:'细节定位',evidence:'证据',inference:'推断',purpose:'目的',sequence:'顺序',cause:'因果',concession:'让步',counterargument:'反方',implication:'启示'};
function title(t:RoadmapTask){switch(t.kind){
 case 'review':return '复现到期词汇';case 'fresh':return '继续新词积累';case 'frequency':return '查看高频梯度 '+t.label;case 'exam':return '查看 '+t.label;case 'fill':return '补齐生词释义';case 'import':return '补充目标词库';case 'reading':return t.focus?'阅读训练 · '+(labels[t.focus]||t.focus):'开展阅读训练';default:return '当前暂无明确待办';
}}
function description(t:RoadmapTask){switch(t.kind){
 case 'review':return '今日建议复现 '+t.count+' 个词条，进入速览后按今日预算或时间组批。';
 case 'fresh':return '今日建议新学 '+t.count+' 个词条；仍使用同一每日预算。';
 case 'frequency':return '来源当前到期或新词可学 '+t.count+' 项，进入梯度查看并选择。';
 case 'exam':return '当前词库中 '+t.count+' 个生词；进入筛选查看实际释义。';
 case 'fill':return t.count+' 个生词缺少释义，可补充后纳入学习。';
 case 'import':return '按现有词头归并口径，距离万词目标尚缺 '+t.count+' 个可补充词头。';
 case 'reading':return t.focus?'最近每篇有效训练的此类题共错 '+t.count+' 题，进入信息获取训练查看材料。':'进入信息获取训练，建立词汇覆盖与理解成绩记录。';
 default:return '可刷新概览，或待暂缓词到期后继续。';
}}
function destination(t:RoadmapTask){switch(t.kind){
 case 'review':case 'fresh':return {name:'breadth'};
 case 'frequency':return {name:'breadth',query:t.query};
 case 'exam':case 'fill':return {name:'words',query:t.query};
 case 'import':return {name:'banks'};
 case 'reading':return {name:'reading'};
 default:return null;
}}
</script>
<template>
<section id="learning-roadmap" ref="region" class="roadmap" aria-label="万词突破动态学习路线">
 <div class="roadmap-heading"><div><h3>万词突破 · 下一步</h3><p class="sub">{{plan.date}} · 实时学习计划快照（北京时间）</p></div><span class="sub">{{plan.adaptive?'历史学习量自适应预算':'初始每日预算'}}</span></div>
 <div class="roadmap-metrics">
  <div><span>归并词头估计</span><strong>{{headwords.toLocaleString()}}</strong><small>目标 10,000 词头</small></div>
  <div><span>下一里程碑</span><strong>{{roadmap.next?.goal.toLocaleString()??'已达成'}}</strong><small v-if="roadmap.next">剩余 {{roadmap.next.remaining.toLocaleString()}} 词头</small></div>
  <div><span>今日剩余预算</span><strong>{{plan.left}}</strong><small>已处理 {{plan.processed}} / {{plan.budget}} 词条</small></div>
 </div>
 <progress :value="Math.min(headwords,10000)" :max="10000" aria-label="万词目标归并词头估计"></progress>
 <p class="sub" v-if="pace7?.perActiveDay!=null">近 7 天 {{pace7.activeDays}} 个活动日 · 学习日均处理 {{pace7.perActiveDay}} 词条。实际速度可在万词速览按时间预算组批。</p>
 <p class="sub" v-if="roadmap.budgetComplete">今日建议预算已完成，以下补库、阅读等任务可独立开展。</p>
 <div class="roadmap-primary"><div><span class="sub">首要任务</span><strong>{{title(roadmap.primary)}}</strong><p>{{description(roadmap.primary)}}</p></div><RouterLink v-if="destination(roadmap.primary)" :to="destination(roadmap.primary)!" class="roadmap-action">前往 →</RouterLink></div>
 <div v-if="roadmap.alternatives.length" class="roadmap-alternatives">
  <button type="button" class="quiet" :aria-expanded="expanded" @click="expanded=!expanded">{{expanded?'收起其他任务':'查看其他学习任务（'+roadmap.alternatives.length+'）'}}</button>
  <template v-if="expanded"><article v-for="t in roadmap.alternatives" :key="t.id"><div><strong>{{title(t)}}</strong><p class="sub">{{description(t)}}</p></div><RouterLink v-if="destination(t)" :to="destination(t)!">前往 →</RouterLink></article></template>
 </div>
 <p v-if="!wordsReady||!reading||!frequency" class="sub">部分证据未加载或暂无来源，相关建议暂缺。刷新成长看板后重新计算。</p>
 <p class="sub">词头为归并估计，今日预算为独立词条；词频与考试任务可能重叠，均使用已有学习入口，数量不相加。路线随实际记录刷新，所有任务均由你主动开始。</p>
</section>
</template>
<style scoped>
.roadmap{scroll-margin:16px;display:grid;gap:10px;margin:16px 0;padding:14px;border:1px solid #dce2f5;border-radius:10px;min-width:0}.roadmap-heading,.roadmap-primary,.roadmap-alternatives article{display:flex;align-items:center;justify-content:space-between;gap:12px;flex-wrap:wrap}.roadmap-heading h3,.roadmap p{margin:0}.roadmap-metrics{display:grid;grid-template-columns:repeat(3,minmax(0,1fr));gap:8px}.roadmap-metrics>div{display:grid;gap:5px;padding:9px;border:1px solid #8883;border-radius:8px;min-width:0;overflow-wrap:anywhere}.roadmap-metrics span,.roadmap-metrics small{font-size:12px}.roadmap-metrics strong{font-size:20px;font-variant-numeric:tabular-nums}.roadmap progress{width:100%;height:7px;accent-color:#5268d8}.roadmap-primary{background:#8597df15;padding:12px;border-radius:8px}.roadmap-primary>div{display:grid;gap:4px;flex:1;min-width:0}.roadmap-primary p{font-size:13px}.roadmap-action{background:#5268d8;color:white;padding:8px 14px;border-radius:6px;text-decoration:none;white-space:nowrap}.roadmap-alternatives{display:grid;gap:6px}.roadmap-alternatives>button{justify-self:start}.roadmap-alternatives article{border-top:1px solid #8883;padding:8px 0}.roadmap-alternatives article>div{flex:1;min-width:0}.roadmap-alternatives a{font-size:13px;color:#344dbb;white-space:nowrap}@media(max-width:480px){.roadmap-metrics{grid-template-columns:1fr}.roadmap-metrics>div{grid-template-columns:1fr auto}.roadmap-metrics small{grid-column:1/-1}}
</style>
