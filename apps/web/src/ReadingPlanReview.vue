<script setup lang="ts">
import {computed} from 'vue';
import ReadingPlanRetention from './ReadingPlanRetention.vue';
import {reviewReadingPlan,type ReviewInput} from './reading-plan-review';
const props=defineProps<{input:ReviewInput}>();
const r=computed(()=>reviewReadingPlan(props.input));
const vocabulary=computed(()=>props.input.vocabulary);
const percent=(n:number|null)=>n===null?'—':n+'%';
const duration=(s:number|null)=>s===null?'—':Math.floor(s/60)+'分'+s%60+'秒';
</script>
<template>
<div class="plan-review">
 <div class="review-metrics">
  <div><span>确认完成率</span><b>{{percent(r.completion)}}</b><small>记录 {{r.recorded}} · 自评 {{r.self}} · 待完成 {{r.pending}}</small></div>
  <div><span>计划阅读量</span><b>{{r.plannedTokens}} / {{r.budgetTokens}} 词</b><small>确认材料 {{r.recordedPlannedTokens+r.selfPlannedTokens}} 计划词次</small></div>
  <div><span>已有计时记录</span><b>{{duration(r.observedSeconds)}}</b><small>{{r.timed}} / {{r.planned}} 项有计时</small></div>
  <div><span>理解题正确率</span><b>{{percent(r.accuracy)}}</b><small>{{r.graded}} 项 · {{r.correct}} / {{r.questions}} 题</small></div>
 </div>
 <p class="sub">已确认材料的计划词数：数据库记录 {{r.recordedPlannedTokens}}，自评 {{r.selfPlannedTokens}}。实际记录正文词数 {{r.actualTokens??'—'}}（{{r.tokenSamples}} / {{r.recorded}} 项）。</p>
 <p v-if="r.budgetSeconds!==null" class="sub">时段预算 {{duration(r.budgetSeconds)}} · {{r.exceedsBudget?'已记录时间超过预算':'已记录时间仅反映有计时的完成记录，完整时段用时待核实'}}。</p>
 <p class="sub">专项阅读计时 {{r.labTimed?duration(r.labSeconds):'—'}}（{{r.labTimed}} 项）；正式读物活跃计时 {{r.studioTimed?duration(r.studioSeconds):'—'}}（{{r.studioTimed}} 项）。全文阅读速度 {{r.fullWpm===null?'—':r.fullWpm+' 词/分钟'}}（{{r.fullSamples}} 项）。</p>
 <p class="sub">计划预计不同待学词形 {{r.plannedAdded}}；已确认材料对应计划新增量 {{r.recordedAdded+r.selfAdded}}。此值沿用组合生成时的边际覆盖分配，阅读实际顺序变化时仅供参考。</p>
 <p v-if="r.labLexicalSamples||r.studioLookupSamples" class="sub">专项训练查词 {{r.labLexicalSamples?r.lookupForms:'—'}} · 收藏 {{r.labLexicalSamples?r.captureForms:'—'}}（{{r.labLexicalSamples}} 项，按会话词形数求和）；正式读物查词点击 {{r.studioLookupSamples?r.studioClicks:'—'}}（{{r.studioLookupSamples}} 项）。这些是操作记录，词汇掌握变化需另行核对。</p>
 <p v-else class="sub">该计划暂无可用查词与收藏计数。</p>
 <details class="lexical-progress"><summary>查词后的真实学习证据</summary>
  <template v-if="vocabulary">
   <p class="sub">已完成专项 {{vocabulary.sessions}} 篇 · 不同查词词形 {{vocabulary.total}} · 已核查 {{vocabulary.checked}} · 可关联个人词条 {{vocabulary.linked}} 个。<template v-if="vocabulary.checked<vocabulary.total"> 单次核查上限200词形。</template></p>
   <div class="review-metrics"><div><span>查词后确认认识</span><b>{{vocabulary.promoted}}</b></div><div><span>认识后回忆成功</span><b>{{vocabulary.recalled}}</b></div><div><span>回忆后表达含词</span><b>{{vocabulary.expressed}}</b></div></div>
   <p class="sub">仅在计划期内核验专项查词会话对应的个人词条，跨篇去重；认识确认须有速览 NEW→PASSIVE 记录，回忆为复习成功，表达为后续聊天、故事或人生场景输入含词。按严格先后顺序计数，无法据此确认阅读的独立因果效果或表达正确性。</p>
   <p v-if="!vocabulary.items.length" class="sub">当前范围暂无符合顺序的认识确认记录。</p>
   <p v-for="w in vocabulary.items" :key="w.id" class="sub"><RouterLink :to="{name:'words',query:{q:w.text,profile:w.id}}">{{w.text}}</RouterLink> · 已确认认识<template v-if="w.recallAt"> · 回忆成功</template><template v-if="w.outputAt"> · 表达含词</template></p>
   <p v-if="vocabulary.promoted>vocabulary.items.length" class="sub">仅展示前20个词条，汇总计数覆盖全部已核查关联词。</p>
  </template>
  <p v-else class="sub">旧归档未保存此类证据，无法回填当时的学习收益。</p>
 </details>
 <ReadingPlanRetention v-if="input.archivedAt" :plan-id="input.queue.id" :available="!!input.retentionAvailable"/>
 <p v-else class="sub">归档后可跟踪确认认识词条的7／14／30天回忆表现。</p>
 <p class="sub">仅统计计划期间每份材料选中的一次完成证据，历史归档保持原快照。计时范围因来源而异，重复阅读、未完成训练及查词答题等完整投入仍可能缺失。</p>
</div>
</template>
<style scoped>.plan-review{display:grid;gap:6px;padding:8px 0}.review-metrics{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:6px}.review-metrics>div{display:grid;gap:4px;padding:8px;background:#8881;border-radius:6px;min-width:0;overflow-wrap:anywhere}.review-metrics span,.review-metrics small{font-size:12px}.review-metrics b{font-size:16px}.plan-review p{margin:0}</style>
