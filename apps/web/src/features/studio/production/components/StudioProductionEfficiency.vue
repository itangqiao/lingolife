<script setup lang="ts">
import {computed,ref} from 'vue';
import type {ProductionReport} from '../model/studio-production-efficiency-rules';
const props=defineProps<{disabled:boolean}>();
const emit=defineEmits<{busy:[value:boolean]}>();
type Growth={lookedUp:number;baselineNew:number;recognizedNow:number;meaningFilledNow:number};
type Report={summary:ProductionReport['summary']&Growth;plans:(ProductionReport['plans'][number]&Growth)[];planLimited:boolean;taskLimited:boolean;publicationLimited:boolean;eventLimited:boolean;eventCount:number;notice:string};
const opened=ref(false),busy=ref(false),error=ref(''),report=ref<Report|null>(null),showAll=ref(false);
const locked=computed(()=>props.disabled||busy.value),visible=computed(()=>showAll.value?report.value?.plans??[]:report.value?.plans.slice(0,6)??[]);
const fmt=(v:number|null)=>v===null?'—':String(v);
async function load(){if(locked.value)return;busy.value=true;emit('busy',true);error.value='';report.value=null;showAll.value=false;try{const r=await fetch('/api/cms/story/reading/production-efficiency',{headers:{'X-Lingo-Local-Studio':'1'}});const data=await r.json();if(!r.ok)throw Error(Array.isArray(data?.message)?data.message.join('；'):data?.message||'读取失败');report.value=data}catch(e){error.value=e instanceof Error?e.message:'读取失败'}finally{busy.value=false;emit('busy',false)}}
</script>
<template>
<section class="production-efficiency"><div class="section-title"><div><strong>阅读生产投入与产出</strong><p class="sub">追踪生成尝试、候选、出版、目标词覆盖与实际学习证据。</p></div><button type="button" class="quiet" :disabled="locked" @click="opened=!opened">{{opened?'收起':'查看生产效率'}}</button></div>
<template v-if="opened"><button type="button" class="quiet" :disabled="locked" @click="load">{{busy?'读取中…':'读取最近生产计划'}}</button><p v-if="error" class="error" role="alert">{{error}}</p>
<template v-if="report"><p v-if="report.planLimited||report.taskLimited||report.publicationLimited||report.eventLimited" class="sub" role="status">部分样本：<span v-if="report.planLimited">历史计划上限；</span><span v-if="report.taskLimited">单计划任务上限；</span><span v-if="report.publicationLimited">出版版本上限；</span><span v-if="report.eventLimited">词汇事件上限；</span>请在相同扫描范围内解读。</p>
<div class="efficiency-grid"><div><span class="sub">生成领取次数</span><strong>{{report.summary.attempts}}</strong></div><div><span class="sub">有效原始候选</span><strong>{{report.summary.validCandidates}}</strong></div><div><span class="sub">已出版资产</span><strong>{{report.summary.publishedAssets}}</strong></div><div><span class="sub">已有首答资产</span><strong>{{report.summary.answeredAssets}}</strong></div></div>
<p class="sub">已安排 {{report.summary.tasks}} · 成功返回 {{report.summary.succeeded}} · 失败 {{report.summary.failed}} · 运行中 {{report.summary.running}} · 待生成 {{report.summary.pending}}</p>
<p class="sub">每次领取：有效候选 {{fmt(report.summary.validPerAttempt)}} 篇 · 出版 {{fmt(report.summary.publishedPerAttempt)}} 篇 · 样本首次覆盖 {{fmt(report.summary.firstTermsPerAttempt)}} 个指定词形</p>
<p class="sub">有效候选不同指定词形 {{report.summary.coveredTerms}} · 实际查阅 {{report.summary.lookedUp}} 词 · 原生词 {{report.summary.baselineNew}} · 当前认识 {{report.summary.recognizedNow}} · 首答正确率 {{report.summary.accuracy===null?'—':report.summary.accuracy+'%'}}（{{report.summary.correct}}/{{report.summary.total}}题）</p>
<p v-if="!report.plans.length" class="sub">暂无阅读生产计划。</p>
<details v-for="p in visible" :key="p.id" class="efficiency-plan"><summary>{{p.title}} · {{p.provider}} · {{p.attempts}} 次领取 / {{p.validCandidates}} 有效候选</summary><p class="sub">任务 {{p.tasks}} · 成功返回 {{p.succeeded}} · 出版资产 {{p.publishedAssets}}（{{p.publicationVersions}} 个版本）· 首答 {{p.answeredAssets}} 篇</p><p class="sub">每次领取有效候选 {{fmt(p.validPerAttempt)}} · 首次覆盖 {{fmt(p.firstTermsPerAttempt)}} · 本批覆盖 {{p.coveredTerms}} 个指定词形（样本首次 {{p.firstCoveredTerms}}）</p><p class="sub">实际查阅 {{p.lookedUp}} · 原生词 {{p.baselineNew}} · 当前认识 {{p.recognizedNow}} · 补全释义 {{p.meaningFilledNow}} · 首答正确率 {{p.accuracy===null?'—':p.accuracy+'%'}}</p></details>
<button v-if="report.plans.length>6" type="button" class="quiet" :disabled="locked" @click="showAll=!showAll">{{showAll?'收起列表':'查看全部 '+report.plans.length+' 个计划'}}</button><p class="sub">{{report.notice}}</p></template></template>
</section></template>
<style scoped>.production-efficiency{border:1px solid #9994;border-radius:8px;margin:10px 0;padding:10px}.efficiency-grid{display:grid;grid-template-columns:repeat(auto-fit,minmax(130px,1fr));gap:8px;margin:10px 0}.efficiency-grid>div{border:1px solid #9993;border-radius:6px;padding:8px;display:grid;gap:4px}.efficiency-grid strong{font-size:22px}.efficiency-plan{border-top:1px solid #9994;padding:8px 0;overflow-wrap:anywhere}.efficiency-plan p{margin:4px 0}</style>
