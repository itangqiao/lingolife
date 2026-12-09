<script setup lang="ts">
import VocabularyMilestones from './VocabularyMilestones.vue';
</script>
<template>
  <main class="progress-page">
    <header><div><h1>万词成长</h1><p>观察接受性词汇与信息获取能力的长期变化。</p></div><RouterLink :to="{name:'progress'}">返回学习进度</RouterLink></header>
    <VocabularyMilestones />
  </main>
</template>
