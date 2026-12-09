<script setup lang="ts">
import { ref } from 'vue';
import ReadingLab from './ReadingLab.vue';
import RouteBreadcrumbs from './RouteBreadcrumbs.vue';
const emit=defineEmits<{refresh:[]}>();
const lab=ref<InstanceType<typeof ReadingLab>|null>(null);
function allowLeave(){return lab.value?.allowLeave()??true}
function hasUnsavedWork(){return lab.value?.hasUnsavedWork()??false}
defineExpose({allowLeave,hasUnsavedWork});
</script>
<template>
  <main class="reading-page">
    <header><div><h1>信息获取训练</h1><p>练习快速理解长文、定位证据并记录真实阅读表现。</p></div><RouteBreadcrumbs/></header>
    <ReadingLab ref="lab" standalone @refresh="emit('refresh')" />
  </main>
</template>
