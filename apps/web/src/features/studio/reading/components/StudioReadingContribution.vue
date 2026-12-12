<script setup lang="ts">
import {ref,watch,computed} from 'vue';
import type {CreationLevel} from '../../catalog/model/studio-library';
import type {ContributionReport} from '../model/studio-reading-contribution-rules';
const props=defineProps<{level:CreationLevel;disabled:boolean}>();
const emit=defineEmits<{busy:[value:boolean]}>();
type Report=ContributionReport&{level:CreationLevel;publicationLimited:boolean;eventLimited:boolean;scannedEvents:number;notice:string};
const opened=ref(false),busy=ref(false),error=ref(''),report=ref<Report|null>(null);
const locked=computed(()=>busy.value||props.disabled);
watch(()=>props.level,()=>{report.value=null;error.value=''});
async function load(){if(locked.value)return;busy.value=true;emit('busy',true);error.value='';report.value=null;const level=props.level;try{const response=await fetch('/api/cms/story/reading/contribution?level='+encodeURIComponent(level),{headers:{'X-Lingo-Local-Studio':'1'}});const body=await response.json();if(!response.ok)throw Error(Array.isArray(body.message)?body.message.join('；'):body.message||'读取失败');if(level===props.level&&body.level===level)report.value=body}catch(e){error.value=e instanceof Error?e.message:'读取失败'}finally{busy.value=false;emit('busy',false)}}
</script>
<template>
<section class="contribution"><div class="section-title"><div><strong>阅读词汇成长追踪 · {{level}}</strong><p class="sub">从真实查词记录观察后续词汇状态变化。</p></div><button type="button" class="quiet" :disabled="locked" @click="opened=!opened">{{opened?'收起':'查看词汇成长'}}</button></div>
<template v-if="opened"><button type="button" class="quiet" :disabled="locked" @click="load">{{busy?'读取中…':'读取贡献证据'}}</button><p v-if="error" class="error" role="alert">{{error}}</p><template v-if="report">
<div class="contribution-stats"><div><span class="sub">实际查阅不同词条</span><strong>{{report.summary.lookedUp}}</strong></div><div><span class="sub">查词时标记生词</span><strong>{{report.summary.baselineNew}}</strong></div><div><span class="sub">上述生词当前认识</span><strong>{{report.summary.recognizedNow}}</strong></div><div><span class="sub">原缺释义现已补全</span><strong>{{report.summary.meaningFilledNow}}</strong></div></div>
<p class="sub">理解自评 {{report.summary.selfUnderstood}} 个不同词条 · 扫描 {{report.scannedEvents}} 个事件<span v-if="report.publicationLimited||report.eventLimited"> · 达到扫描上限，统计为部分样本</span></p>
<p v-if="!report.scannedEvents" class="sub">暂缺可关联的新阅读事件；完成实际查词后逐步积累。</p>
<details v-if="report.summary.examples.length"><summary>当前认识的原生词示例</summary><p v-for="w in report.summary.examples" :key="w.wordId" class="sub">{{w.text}} · 首次记录 {{new Date(w.firstLookup).toLocaleDateString('zh-CN')}} · {{w.from}} → {{w.to}}</p></details>
<details><summary>按出版文章查看（{{report.articles.length}} 篇）</summary><article v-for="a in report.articles" :key="a.documentId" class="contribution-row"><strong>{{a.title}}</strong><p class="sub">计划词 {{a.targetCount}} · 答题 {{a.attempts}} 次 · 查阅 {{a.lookedUp}} 个词 · 原生词 {{a.baselineNew}} · 当前认识 {{a.recognizedNow}} · 理解自评 {{a.selfUnderstood}}</p><RouterLink :to="{name:'reading',query:{document:a.documentId}}">查看阅读材料</RouterLink></article></details>
<p class="sub">{{report.notice}}</p>
</template></template></section>
</template>
<style scoped>.contribution{border:1px solid #9994;border-radius:8px;padding:12px;margin:12px 0}.contribution-stats{display:grid;grid-template-columns:repeat(auto-fit,minmax(140px,1fr));gap:8px;margin:12px 0}.contribution-stats>div{border:1px solid #9993;border-radius:6px;padding:8px;display:grid;gap:4px}.contribution-stats strong{font-size:22px}.contribution-row{border-top:1px solid #9994;padding:8px 0;overflow-wrap:anywhere}.contribution-row p{margin:4px 0}</style>
