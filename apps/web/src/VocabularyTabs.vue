<script setup lang="ts">
import LearningCenterTabs from './LearningCenterTabs.vue';
import {vocabularyTabs} from './route-state';
</script>
<template><LearningCenterTabs :items="vocabularyTabs" aria-label="词汇中心视图"/></template>
