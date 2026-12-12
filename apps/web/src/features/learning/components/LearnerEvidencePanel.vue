<script setup lang="ts">
import { computed } from 'vue';
import type { LearnerEvidence } from '../model/learner-evidence';
const props=defineProps<{evidence:LearnerEvidence}>();
const segments=computed(()=>[
 {label:'精确 · 有认识记录',count:props.evidence.recognized,color:'#397f6a'},
 {label:'精确 · 标记生词',count:props.evidence.newTokens,color:'#c47e45'},
 {label:'推断 · 有认识记录',count:props.evidence.inferredRecognized,color:'#6c9bad'},
 {label:'推断 · 可能是生词',count:props.evidence.inferredNew,color:'#d4ae75'},
 {label:'记录冲突',count:props.evidence.conflicting,color:'#987fbc'},
 {label:'未评估',count:props.evidence.unassessed,color:'#a4aab4'}
]);
const labels={'new':'已标记生词','inferred-new':'推断可能是生词','conflicting':'记录冲突','unassessed':'未评估'};
const pct=(count:number)=>props.evidence.total?(count/props.evidence.total*100).toFixed(1):'0.0';
</script>
<template>
<div class="learner-evidence">
 <p class="sub">正文共 {{evidence.total}} 词次 · 精确词库记录覆盖 {{evidence.recordedPercent}}% · 加入推断后 {{evidence.estimatedRecordedPercent}}%</p>
 <div v-if="evidence.total" class="coverage-bar" role="img" :aria-label="segments.map(s=>s.label+' '+s.count+' 词次').join('，')"><i v-for="s in segments" :key="s.label" :style="{flex:s.count,background:s.color}"></i></div>
 <div class="coverage-grid"><div v-for="s in segments" :key="s.label"><span class="dot" :style="{background:s.color}"></span>{{s.label}} <strong>{{pct(s.count)}}%</strong></div></div>
 <p class="sub">{{evidence.notice}}</p>
 <h3>学习建议</h3><ul><li v-for="tip in evidence.recommendations" :key="tip">{{tip}}</li></ul>
 <details v-if="evidence.review.length"><summary>优先抽查词汇（最多 20 项）</summary><div v-for="w in evidence.review" :key="w.text+':'+w.kind+':'+(w.lemma||'')" class="review-row"><strong>{{w.text}}<template v-if="w.lemma"> → {{w.lemma}}</template></strong><span class="sub">{{w.count}} 次 · {{labels[w.kind]}}</span></div></details>
</div>
</template>
<style scoped>
.coverage-bar{display:flex;height:13px;border-radius:6px;overflow:hidden;margin:9px 0}.coverage-bar i{display:block;min-width:0}.coverage-grid{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:6px 10px;font-size:12px}.coverage-grid>div{display:flex;align-items:center;gap:5px;flex-wrap:wrap}.coverage-grid strong{margin-left:auto}.dot{width:8px;height:8px;border-radius:3px;flex:none}.learner-evidence h3{font-size:14px;margin:10px 0 5px}.learner-evidence ul{padding-left:20px;font-size:13px;line-height:1.6;margin:4px 0 12px}.review-row{display:flex;justify-content:space-between;gap:6px;padding:5px 0;border-bottom:1px solid #e5e8ef;flex-wrap:wrap}.learner-evidence summary{cursor:pointer;font-size:13px}
</style>
