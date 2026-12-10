<script setup lang="ts">
export type CorpusValue={tokens:number;exactPercent:number;withFormsPercent:number;newTypes:number;newOccurrences:number;newTypesPer1000:number;newOccurrencesPer1000:number;unassessed:number;targetTypes:number;targetOccurrences:number;targetOccurrencesPer1000:number;fit:'growth'|'easy'|'hard'};
defineProps<{value:CorpusValue|null|undefined;showFit?:boolean}>();
const fit={growth:'i+1 区间',easy:'词汇负担较低',hard:'词汇负担较高'};
</script>
<template>
 <div v-if="value" class="corpus-value"><p><template v-if="showFit">含推定词形覆盖 <b>{{value.withFormsPercent}}%</b> · {{fit[value.fit]}} · </template>{{value.tokens.toLocaleString()}} 词 · 待学词形 <b>{{value.newTypes}}</b> 个，{{value.newOccurrences}} 词次</p><p class="sub">每千词 {{value.newTypesPer1000}} 个不同待学词形 / {{value.newOccurrencesPer1000}} 待学词次<template v-if="value.targetTypes"> · 目标表达 {{value.targetOccurrencesPer1000}} 次/千词</template> · 未评估 {{value.unassessed}} 词次</p></div>
 <p v-else class="sub">暂无完整学习价值统计（正文过长、预算限制或无有效词形）。</p>
</template>
<style scoped>.corpus-value{margin:5px 0;font-size:13px;overflow-wrap:anywhere}.corpus-value p{margin:3px 0}</style>
