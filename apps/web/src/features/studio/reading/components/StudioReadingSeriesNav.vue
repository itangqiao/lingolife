<script setup lang="ts">
import {onMounted,ref} from 'vue';
import type {seriesReadingIndex} from '../model/studio-series-rules';
const props=defineProps<{documentId:string;disabled:boolean}>();
const emit=defineEmits<{navigate:[id:string]}>();
type Report=ReturnType<typeof seriesReadingIndex>&{id:string;title:string;level:string|null};
const report=ref<Report|null>(null),busy=ref(false),error=ref('');
async function load(){if(busy.value)return;busy.value=true;error.value='';try{const r=await fetch('/api/reading/'+encodeURIComponent(props.documentId)+'/studio-series');if(!r.ok)throw Error('章节目录读取失败');report.value=await r.json()}catch(e){error.value=e instanceof Error?e.message:'章节目录读取失败'}finally{busy.value=false}}
onMounted(load);
function go(id:string|null){if(id&&id!==props.documentId&&!props.disabled&&!busy.value)emit('navigate',id)}
</script>
<template>
<section v-if="report||error" class="panel chapter-nav"><div class="series-head"><div><h2>{{report?.title||'连续阅读课程'}}</h2><p v-if="report" class="sub">{{report.level}} · 已出版 {{report.published}} / {{report.chapters.length}} 章 · 有答题记录 {{report.answered}} 章</p></div><button type="button" class="quiet" :disabled="busy||disabled" @click="load">{{busy?'读取中…':'刷新目录及进度'}}</button></div><p v-if="error" class="sub" role="alert">{{error}}</p><template v-if="report"><div class="chapter-list" aria-label="连续阅读课程目录"><button v-for="c in report.chapters" :key="c.ordinal" type="button" class="quiet" :aria-current="c.current?'page':undefined" :disabled="disabled||busy||!c.documentId||c.documentId===documentId" @click="go(c.documentId)">第 {{c.ordinal+1}} 章 · {{c.documentTitle||c.title}} · {{!c.documentId?'待出版':c.latestAnswered?'当前版本已答题':c.answered?'旧版已答题':'待答题'}}<span v-if="c.current&&c.documentId!==documentId"> · 打开新版</span></button></div><p class="sub">各章显示最新正式出版版本；答题记录按章节去重，保留旧版历史。已答题与已掌握独立统计。</p></template></section>
</template>
<style scoped>.series-head{display:flex;align-items:flex-start;justify-content:space-between;gap:12px;flex-wrap:wrap}.chapter-list{display:flex;flex-wrap:wrap;gap:8px;margin:10px 0}.chapter-list button{white-space:normal;text-align:left}</style>
