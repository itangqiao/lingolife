<script setup lang="ts">
import LearningCenterTabs from '../../learning/components/LearningCenterTabs.vue';
import {vocabularyTabs} from '../../../routes/route-state';
</script>
<template><LearningCenterTabs :items="vocabularyTabs" aria-label="词汇中心视图"/></template>
