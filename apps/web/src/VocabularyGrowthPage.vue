<script setup lang="ts">
import VocabularyMilestones from './VocabularyMilestones.vue';
import RouteBreadcrumbs from './RouteBreadcrumbs.vue';
import { useVocabulary } from './vocabulary-state';
const {banks,allWords,loaded,run,refresh}=useVocabulary();
const refreshWords=()=>void run(refresh);
</script>
<template>
  <main class="progress-page">
    <header><div><h1>万词成长</h1><p>观察接受性词汇与信息获取能力的长期变化。</p></div><RouteBreadcrumbs/></header>
    <VocabularyMilestones :banks="banks" :words="allWords" :words-ready="loaded" @refresh-words="refreshWords"/>
  </main>
</template>
