<script setup lang="ts">
import {computed,ref} from 'vue';
import {useRoute,useRouter} from 'vue-router';
import ReadingQueue from './ReadingQueue.vue';
import type {QueueRow} from '../model/reading-queue';
type PlanRow={id:string;title:string;level:string|null;kind:'lab'|'story'|'document';tokens:number;coverage:number;added:number;repeated:number;newTargets:number;examples:string[]};
export type ReadingPlan={budget:number;level:'core'|'all';minCoverage:number;scopeCount:number;eligibleCount:number;tokens:number;distinctReady:number;repeated:number;coveredTargets:string[];rows:PlanRow[]};
export type TimedPlan=ReadingPlan&{minutes:number;estimatedReadingSeconds:number;reservedSeconds:number};
export type TimePlanning={pace:{source:'observed'|'fallback';samples:number;seconds:number;accuracy:number|null;measuredWpm:number|null;planningWpm:number;readingShare:number;from:string;asOf:string};plans:TimedPlan[]};
const props=defineProps<{plans:ReadingPlan[];timePlanning?:TimePlanning|null;targeted:boolean;disabled:boolean}>();
const emit=defineEmits<{start:[id:string];reopenDocument:[id:string]}>();
const route=useRoute(),router=useRouter();
const savedQueue=ref<InstanceType<typeof ReadingQueue>|null>(null);
const expanded=ref(false),budget=ref(2000),level=ref<'core'|'all'>('core'),coverage=ref(95);
const budgetMode=ref<'words'|'time'>('words'),minutes=ref(10);
const timePlan=computed(()=>props.timePlanning?.plans.find(p=>p.minutes===minutes.value&&p.level===level.value&&p.minCoverage===coverage.value));
const plan=computed(()=>budgetMode.value==='time'&&props.timePlanning?timePlan.value:props.plans.find(p=>p.budget===budget.value&&p.level===level.value&&p.minCoverage===coverage.value));
const labels={lab:'专项阅读',story:'主线故事',document:'个人读物'};
function open(r:PlanRow|QueueRow){
 if(props.disabled)return;
 if(r.kind==='lab'){emit('start',r.id);return}
 const to=r.kind==='story'?{name:'story',params:{destination:'reading'},query:{level:r.level,chapter:r.id}}:{name:'reading',query:{document:r.id}};
 if(r.kind==='document'&&route.name==='reading'&&router.resolve(to).fullPath===route.fullPath){emit('reopenDocument',r.id);return}
 void router.push(to);
}
</script>
<template>
<section class="portfolio" aria-label="阅读组合推荐">
 <header><div><strong>阅读组合推荐</strong><p class="sub">按新增覆盖去重，控制一轮阅读量</p></div><button type="button" class="quiet" :aria-expanded="expanded" @click="expanded=!expanded">{{expanded?'收起':'规划阅读组合'}}</button></header>
 <ReadingQueue ref="savedQueue" :disabled="disabled" @open="open"/>
 <template v-if="expanded">
  <div v-if="timePlanning" class="controls" role="group" aria-label="预算方式"><button type="button" class="quiet" :aria-pressed="budgetMode==='words'" @click="budgetMode='words'">按词数</button><button type="button" class="quiet" :aria-pressed="budgetMode==='time'" @click="budgetMode='time'">按时间</button></div>
  <div class="controls"><label v-if="budgetMode==='time'&&timePlanning">学习时段 <select v-model.number="minutes"><option v-for="m in [5,10,20,30]" :key="m" :value="m">{{m}} 分钟</option></select></label><label v-else>正文词数预算 <select v-model.number="budget"><option :value="1000">1,000词</option><option :value="2000">2,000词</option><option :value="4000">4,000词</option></select></label><label>等级范围 <select v-model="level"><option value="core">A2–B2</option><option value="all">全部（含未标级）</option></select></label><label>最低词形覆盖 <select v-model.number="coverage"><option :value="95">95% · i+1</option><option :value="90">90% · 挑战</option></select></label></div>
  <p class="sub">{{targeted?'在当前目标词精确命中且完成价值统计的各类语料中规划。':'在当前专项阅读目录中规划；输入目标词可纳入已检索的故事与个人读物。'}} 单篇不拆分，最多6份；以新增待学词形覆盖为主，重复复现单独计数。正文词数预算独立于实际用时。</p>
  <div v-if="budgetMode==='time'&&timePlanning" class="pace-summary"><strong>{{timePlanning.pace.source==='observed'?'个人速度估计':'保守默认速度'}} · {{timePlanning.pace.planningWpm}} 词/分钟</strong><p class="sub">最近30日最多60次全文阅读，去重后 {{timePlanning.pace.samples}} 篇有效样本；至少3篇且累计5分钟才使用实测速度。<template v-if="timePlanning.pace.measuredWpm!==null"> 实测 {{timePlanning.pace.measuredWpm}} 词/分钟 · 理解正确率 {{timePlanning.pace.accuracy}}%。正确率低于80%时按实测速度的75%规划。</template><template v-else> 当前使用60词/分钟默认值。</template></p><p v-if="timePlan" class="sub">正文预算 {{timePlan.budget}} 词 · 预计正文阅读 {{Math.ceil(timePlan.estimatedReadingSeconds/60)}} 分钟 · 预留 {{Math.round(timePlan.reservedSeconds/60*10)/10}} 分钟用于查词与理解题。速度来源为专项全文阅读，其他语料耗时仅作参考。</p></div>
  <template v-if="plan">
   <div class="metrics"><div><span>计划正文</span><b>{{plan.tokens.toLocaleString()}} / {{plan.budget.toLocaleString()}}</b></div><div><span>不同待学词形</span><b>{{plan.distinctReady}}</b></div><div><span>跨材料重复词形次</span><b>{{plan.repeated}}</b></div><div><span>不同指定目标</span><b>{{plan.coveredTargets.length}}</b></div></div>
   <p class="sub">范围内符合初始90%覆盖和4000词上限 {{plan.scopeCount}} 份 · 满足当前预算、难度及待学/目标条件 {{plan.eligibleCount}} 份。</p>
   <p v-if="!plan.rows.length" class="sub">当前条件暂无合适的组合，可调整词数预算、等级或覆盖率，也可继续万词速览。</p>
   <article v-for="(r,i) in plan.rows" :key="r.kind+':'+r.id"><div><strong>{{i+1}}. {{r.title}}</strong><p class="sub">{{labels[r.kind]}} · {{r.level||'未标级'}} · {{r.tokens}}词 · 覆盖 {{r.coverage}}%</p><p>新增待学 {{r.added}} · 重复 {{r.repeated}}<template v-if="targeted"> · 新增目标 {{r.newTargets}}</template></p><p v-if="r.examples.length" class="sub">{{r.examples.join(' · ')}}<template v-if="r.added>r.examples.length"> …</template></p></div><button type="button" class="quiet" :disabled="disabled" @click="open(r)">阅读 →</button></article>
   <button v-if="plan.rows.length" type="button" :disabled="disabled" @click="savedQueue?.save(plan)">保存为阅读计划</button>
   <p v-if="plan.coveredTargets.length" class="sub">组合覆盖目标：{{plan.coveredTargets.join(' · ')}}</p>
  </template>
  <p class="sub">启发式组合使用当前词库及已核验语料，估计阅读机会。刷新目录会重新计算；实际阅读及掌握度由原有学习记录决定。</p>
 </template>
</section>
</template>
<style scoped>.portfolio{display:grid;gap:8px;border:1px solid #8884;border-radius:8px;padding:10px;margin:10px 0}.pace-summary{padding:8px;background:#8881;border-radius:6px}.controls button[aria-pressed=true]{outline:2px solid currentColor;outline-offset:-2px}.portfolio header,.portfolio article,.controls{display:flex;justify-content:space-between;align-items:center;gap:8px;flex-wrap:wrap}.portfolio p{margin:4px 0}.controls{justify-content:flex-start}.controls label{display:grid;gap:4px;flex:1;min-width:130px}.metrics{display:grid;grid-template-columns:repeat(4,minmax(0,1fr));gap:6px}.metrics>div{display:grid;gap:4px;padding:8px;background:#8881;border-radius:6px;overflow-wrap:anywhere}.metrics span{font-size:12px}.portfolio article{border-top:1px solid #8883;padding:8px 0}.portfolio article>div{flex:1;min-width:0;overflow-wrap:anywhere}@media(max-width:640px){.metrics{grid-template-columns:repeat(2,minmax(0,1fr))}}</style>
