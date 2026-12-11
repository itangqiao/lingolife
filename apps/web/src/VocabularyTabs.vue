<script setup lang="ts">
import {useRoute} from 'vue-router';
import {vocabularyTabs} from './route-state';
const route=useRoute();
</script>
<template>
<nav class="vocabulary-tabs" aria-label="词汇中心视图">
  <RouterLink v-for="item in vocabularyTabs" :key="item.page" :to="{name:item.page}" :aria-current="route.name===item.page?'page':undefined" :class="{active:route.name===item.page}">{{item.label}}</RouterLink>
</nav>
</template>
<style scoped>
.vocabulary-tabs{display:flex;gap:24px;align-items:center;border-bottom:1px solid #e3e7ee;margin:0 0 18px;overflow-x:auto}
.vocabulary-tabs a{display:block;flex:none;text-decoration:none;padding:10px 2px 11px;border-bottom:2px solid transparent;color:#59677a;font-weight:550;white-space:nowrap;font-size:15px}
.vocabulary-tabs a.active{border-color:#5268d8;color:#344dbb;font-weight:650}
.vocabulary-tabs a:focus-visible{outline:2px solid #5268d8;outline-offset:-3px;border-radius:3px}
@media(max-width:600px){.vocabulary-tabs{gap:18px}}
</style>
