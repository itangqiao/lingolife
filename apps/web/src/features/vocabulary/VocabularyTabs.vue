<script setup lang="ts">
import LearningCenterTabs from '../learning/LearningCenterTabs.vue';
import {vocabularyTabs} from '../../app/route-state';
</script>
<template><LearningCenterTabs :items="vocabularyTabs" aria-label="词汇中心视图"/></template>
