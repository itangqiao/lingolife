<script setup lang="ts">
import {computed} from 'vue';
import {senseCoverageHistory,type SenseObservation} from '../model/sense-coverage-history';
const props=defineProps<{history:readonly SenseObservation[]}>();
const report=computed(()=>senseCoverageHistory(props.history));
const signed=(n:number|null)=>n===null?'—':(n>0?'+':'')+n;
</script>
<template>
 <section class="sense-history" aria-label="义项覆盖率历史">
  <h3>义项覆盖率历史</h3>
  <p v-if="!report.latest" class="sub">暂无义项覆盖快照。旧词头快照保留原记录，后续实际观测将自动积累。</p>
  <template v-else>
   <p class="sub">最近观测 {{report.latest.date}} · {{report.points.length}} 个观测日<span v-if="report.unavailable"> · {{report.unavailable}} 条快照缺少有效义项数据</span></p>
   <div class="sense-summary"><div><strong>{{report.latest.coverage===null?'—':report.latest.coverage+'%'}}</strong><span>词条资料覆盖</span></div><div><strong>{{report.latest.senseKnown}} / {{report.latest.senseTotal}}</strong><span>自评理解及以上义项</span></div></div>
   <progress v-if="report.latest.recorded" :value="report.latest.wordsWithSenses" :max="report.latest.recorded" :aria-label="'已有义项词条 '+report.latest.wordsWithSenses+' / '+report.latest.recorded"/>
   <p class="sub">{{report.latest.wordsWithSenses}} / {{report.latest.recorded}} 个词条已有有效个人义项。</p>
   <details><summary>7 / 30 / 90 日阶段变化</summary>
    <div v-for="period in report.periods" :key="period.days" class="period">
     <strong>近 {{period.days}} 日</strong><span class="sub">{{period.observations}} 个观测日<span v-if="period.from"> · {{period.from}} 至 {{period.through}}</span></span>
     <p v-if="period.delta">有效义项 {{signed(period.delta.total)}} · 自评理解义项 {{signed(period.delta.known)}} · 已覆盖词条 {{signed(period.delta.covered)}} · 覆盖率 {{signed(period.delta.coverage)}}<span v-if="period.delta.coverage!==null"> 个百分点</span></p>
     <p v-else class="sub">至少需要两个不同日期的有效观测。</p>
    </div>
   </details>
   <details><summary>实际观测记录</summary><p v-for="p in [...report.points].reverse()" :key="p.date" class="sub">{{p.date}} · 资料覆盖 {{p.coverage===null?'—':p.coverage+'%'}}（{{p.wordsWithSenses}} / {{p.recorded}}）· 自评理解 {{p.senseKnown}} / {{p.senseTotal}} 义项</p></details>
  </template>
  <p class="sub">按最近观测日计算窗口，仅使用实际快照。新增词条、归档及降星均可能导致变化；资料覆盖与人工自评独立于阅读识别和实际理解能力。</p>
 </section>
</template>
<style scoped>
.sense-history{margin-block:18px}.sense-summary{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:10px;margin:12px 0}.sense-summary>div{display:flex;flex-direction:column;gap:4px}.sense-summary strong{font-size:1.3rem}.sense-summary span{font-size:.85rem}.sense-history progress{width:100%}.period{padding:8px 0;border-bottom:1px solid var(--line,#e5e7eb)}.period>span{margin-left:8px}.period p{margin:4px 0}.sense-history details{margin:10px 0}
</style>
