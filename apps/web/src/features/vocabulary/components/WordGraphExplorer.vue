<script setup lang="ts">
import {ref} from 'vue';
import VocabularyGraphPanel from './VocabularyGraphPanel.vue';
const props=defineProps<{word:string;disabled?:boolean;revision?:number}>();
const expanded=ref(false);
</script>
<template>
 <section class="word-graph-explorer">
  <div v-if="!expanded" class="explorer-entry"><div><strong>关联词汇探索</strong><p class="sub">词族、已确认派生、语义辨析、义项与搭配。</p></div><button type="button" class="quiet" :disabled="disabled" :aria-label="'展开 '+props.word+' 的知识图谱'" @click="expanded=true">探索 →</button></div>
  <VocabularyGraphPanel v-else :key="word" :initial-word="word" :revision="revision" :allow-practice="false" embedded @back="expanded=false"/>
 </section>
</template>
<style scoped>
.word-graph-explorer{min-width:0;padding:10px 0;border-top:1px solid #e3e7ee}.explorer-entry{display:flex;align-items:center;justify-content:space-between;gap:10px}.explorer-entry p{margin:4px 0}.explorer-entry button{flex-shrink:0}.word-graph-explorer :deep(.graph-controls input){min-width:0}.word-graph-explorer :deep(.graph-branches){grid-template-columns:1fr;padding-top:12px}.word-graph-explorer :deep(.graph-branches::before),.word-graph-explorer :deep(.graph-branches::after),.word-graph-explorer :deep(.branch::before){display:none}
</style>
