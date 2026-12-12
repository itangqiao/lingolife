<script setup lang="ts">
import VocabularyMilestones from '../components/VocabularyMilestones.vue';
import RouteBreadcrumbs from '../../../layouts/RouteBreadcrumbs.vue';
import { useVocabulary } from '../../vocabulary/store/vocabulary-state';
const {banks,allWords,loaded,error,run,refresh}=useVocabulary();
const refreshWords=()=>void run(refresh);
</script>
<template>
  <main class="progress-page">
    <header><div><h1>万词成长</h1><p>观察接受性词汇与信息获取能力的长期变化。</p></div><RouteBreadcrumbs/></header>
    <p v-if="error" class="notice error" role="alert">词库刷新失败，部分数据可能是上次读取的。{{error}} <button class="quiet" @click="refreshWords">重试</button></p>
    <VocabularyMilestones :banks="banks" :words="allWords" :words-ready="loaded" @refresh-words="refreshWords"/>
  </main>
</template>
