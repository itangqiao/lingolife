<script setup lang="ts">
import { ref } from 'vue';
import ReadingLab from '../components/ReadingLab.vue';
import LearningCenterTabs from '../../learning/components/LearningCenterTabs.vue';
import RouteBreadcrumbs from '../../../layouts/RouteBreadcrumbs.vue';
import {readingTabs} from '../../../routes/route-state';
const emit=defineEmits<{refresh:[]}>();
const lab=ref<InstanceType<typeof ReadingLab>|null>(null);
function allowLeave(){return lab.value?.allowLeave()??true}
function hasUnsavedWork(){return lab.value?.hasUnsavedWork()??false}
defineExpose({allowLeave,hasUnsavedWork});
</script>
<template>
  <main class="reading-page">
    <header><div><h1>信息获取训练</h1><p>快速抓取主旨、定位证据并记录阅读表现。</p><RouteBreadcrumbs/></div></header>
    <LearningCenterTabs :items="readingTabs" aria-label="阅读中心视图"/>
    <ReadingLab ref="lab" standalone @refresh="emit('refresh')" />
  </main>
</template>
