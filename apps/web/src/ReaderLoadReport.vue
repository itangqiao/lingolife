<script setup lang="ts">
type Report={status:'high-load'|'limited-evidence'|'within-budget';total:number;knownPercent:number;newPercent:number;inferredKnownPercent:number;inferredNewPercent:number;unrecordedPercent:number;unassessedPercent:number;conflictingPercent:number;uncertainPercent:number;lexical:{atOrBelowPercent:number;abovePercent:number;mixedPercent:number;unlistedPercent:number};flags:{highNew:boolean;highGrade:boolean;missing:boolean};budget:{mode:string;targetLimit:number;maxNew:number;maxUncertain:number;reduced:boolean};measuredAt:string};
defineProps<{report:Report}>();
const statuses={'high-load':'建议先预习','limited-evidence':'学习证据有限','within-budget':'在当前建议负担内'};
</script>
<template>
<details class="panel load-report">
 <summary><strong>生成时阅读负担</strong> · {{statuses[report.status]}}</summary>
 <p class="sub">{{new Date(report.measuredAt).toLocaleString('zh-CN')}} 的全库掌握度快照 · {{report.total}} 词次</p>
 <div class="load-bar" aria-hidden="true"><span class="known" :style="{flex:report.knownPercent}"></span><span class="new" :style="{flex:report.newPercent}"></span><span class="uncertain" :style="{flex:report.uncertainPercent}"></span></div>
 <div class="load-metrics"><div><strong>{{report.knownPercent}}%</strong><small>精确已认识</small></div><div><strong>{{report.newPercent}}%</strong><small>已标记生词</small></div><div><strong>{{report.uncertainPercent}}%</strong><small>待核查 / 推断</small></div></div>
 <p class="sub">推断认识 {{report.inferredKnownPercent}}% · 推断生词 {{report.inferredNewPercent}}% · 未收录 {{report.unrecordedPercent}}% · 未评估 {{report.unassessedPercent}}% · 冲突 {{report.conflictingPercent}}%</p>
 <h3>CEFR 词头参考</h3>
 <p>目标级别内 {{report.lexical.atOrBelowPercent}}% · 高于目标 {{report.lexical.abovePercent}}% · 等级跨界 {{report.lexical.mixedPercent}}% · 无精确参考 {{report.lexical.unlistedPercent}}%</p>
 <p v-if="report.flags.highNew">已标记生词词次超过本模式 {{report.budget.maxNew}}% 建议值。可先使用阅读词汇雷达预习。</p>
 <p v-if="report.flags.highGrade">仅有高于目标级别参考的词次超过 2%，建议人工检查词义和难度。</p>
 <p v-if="report.flags.missing">个人学习记录或精确等级参考不足，当前匹配结果无法充分支持难度判断。</p>
 <p v-if="report.budget.reduced" class="sub">上一章超出建议负担，本章已减少计划目标词数量。</p>
 <p class="sub">精确词形与推断分开；词头等级和个人认识记录仅提供线索。此处为历史快照，当前覆盖可在阅读词汇雷达重新分析；句法及实际义项仍需审核。</p>
</details>
</template>
<style scoped>
.load-report summary{cursor:pointer}.load-bar{display:flex;height:9px;border-radius:8px;overflow:hidden;background:#8882}.load-bar .known{background:#679782}.load-bar .new{background:#c99757}.load-bar .uncertain{background:#a4a8ad}.load-metrics{display:grid;grid-template-columns:repeat(3,minmax(0,1fr));gap:8px;margin:12px 0}.load-metrics div{display:grid;gap:4px}.load-metrics strong{font-size:20px}.load-metrics small{color:inherit;opacity:.8}
</style>
