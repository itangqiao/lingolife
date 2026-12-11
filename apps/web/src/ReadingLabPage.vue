<script setup lang="ts">
import { ref } from 'vue';
import ReadingLab from './ReadingLab.vue';
import LearningCenterTabs from './LearningCenterTabs.vue';
import {readingTabs} from './route-state';
const emit=defineEmits<{refresh:[]}>();
const lab=ref<InstanceType<typeof ReadingLab>|null>(null);
function allowLeave(){return lab.value?.allowLeave()??true}
function hasUnsavedWork(){return lab.value?.hasUnsavedWork()??false}
defineExpose({allowLeave,hasUnsavedWork});
</script>
<template>
  <main class="reading-page">
    <header><h1>阅读中心</h1></header>
    <LearningCenterTabs :items="readingTabs" aria-label="阅读中心视图"/>
    <ReadingLab ref="lab" standalone @refresh="emit('refresh')" />
  </main>
</template>
