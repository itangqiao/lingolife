<script setup lang="ts">
import {computed,ref,watch} from 'vue';
import type {Level} from '../model/studio-batch-rules';
import type {ReadingStrategy} from '../model/studio-batch-adaptive';
import type {NextPlanRecommendation,PlannerEvidence} from '../model/studio-next-plan-rules';
const props=defineProps<{bankId:string;levels:Level[];provider:'codex'|'api';cap:number;disabled:boolean}>();
const emit=defineEmits<{busy:[value:boolean];apply:[draft:{bankId:string;level:Level;provider:'codex'|'api';cap:number;topics:string[]}] }>();
type Report={bank:{id:string;name:string};level:Level;provider:'codex'|'api';targetCap:number;requestedTasks:number;evidence:PlannerEvidence;strategy:ReadingStrategy;recommendation:NextPlanRecommendation;planWindowLimited:boolean;notice:string};
const opened=ref(false),level=ref<Level>(props.levels[0]||'B1'),requested=ref(4),busy=ref(false),error=ref(''),report=ref<Report|null>(null);
const locked=computed(()=>props.disabled||busy.value);
const snapshot=()=>JSON.stringify([props.bankId,level.value,props.provider,props.cap,requested.value]);
const labels={insufficient:'默认',consolidate:'巩固',maintain:'保持',stretch:'拓展'};
watch(()=>props.levels.slice(),ls=>{if(!ls.includes(level.value))level.value=ls[0]||'B1'});
watch(snapshot,()=>{report.value=null;error.value=''});
async function load(){
 if(locked.value||!props.bankId||!props.levels.includes(level.value))return;
 busy.value=true;emit('busy',true);report.value=null;error.value='';const before=snapshot();
 const params=new URLSearchParams({bankId:props.bankId,level:level.value,provider:props.provider,cap:String(props.cap),requested:String(requested.value)});
 try{const r=await fetch('/api/cms/story/reading/next-plan?'+params.toString(),{headers:{'X-Lingo-Local-Studio':'1'}});const data=await r.json();if(!r.ok)throw Error(Array.isArray(data?.message)?data.message.join('；'):data?.message||'读取失败');if(snapshot()===before&&data.bank.id===props.bankId&&data.level===level.value&&data.provider===props.provider&&data.targetCap===props.cap&&data.requestedTasks===requested.value)report.value=data}
 catch(e){if(snapshot()===before)error.value=e instanceof Error?e.message:'读取失败'}finally{busy.value=false;emit('busy',false)}
}
function apply(){const r=report.value;if(locked.value||!r?.recommendation.topics.length||r.bank.id!==props.bankId||r.level!==level.value||r.provider!==props.provider||r.targetCap!==props.cap||r.requestedTasks!==requested.value)return;emit('apply',{bankId:r.bank.id,level:r.level,provider:r.provider,cap:r.targetCap,topics:r.recommendation.topics.map(t=>t.topic)})}
</script>
<template>
<section class="next-plan"><div class="section-title"><div><strong>下一批读物推荐</strong><p class="sub">结合词库缺口、阅读反馈、近期题材与生产队列拟定单等级草稿。</p></div><button type="button" class="quiet" :disabled="locked" @click="opened=!opened">{{opened?'收起':'打开智能推荐'}}</button></div>
<template v-if="opened"><div class="row"><label>等级<select v-model="level" :disabled="locked"><option v-for="l in levels" :key="l" :value="l">{{l}}</option></select></label><label>最多篇数<select v-model.number="requested" :disabled="locked"><option v-for="n in [1,2,3,4,5,6]" :key="n" :value="n">{{n}}</option></select></label><button type="button" class="quiet" :disabled="locked||!levels.length" @click="load">{{busy?'分析中…':'生成计划建议'}}</button></div><p v-if="error" class="error" role="alert">{{error}}</p>
<template v-if="report"><p class="sub">{{report.bank.name}} · {{report.level}} · {{report.provider}} · 建议 {{report.recommendation.budget}} 篇（用户上限 {{report.requestedTasks}}）</p>
<div class="next-grid"><div><span class="sub">可匹配目标词</span><strong>{{report.evidence.eligible}}</strong></div><div><span class="sub">正文未命中</span><strong>{{report.evidence.uncovered}}</strong></div><div><span class="sub">正文及候选未命中</span><strong>{{report.evidence.uncoveredFresh}}</strong></div><div><span class="sub">每篇目标词上限</span><strong>{{report.strategy.count}}</strong></div></div>
<p class="sub">策略 {{labels[report.strategy.mode]}} · 巩固/复现目标 {{Math.round(report.strategy.reviewRatio*100)}}% · 首答 {{report.strategy.documents}} 篇 / {{report.strategy.total}} 题</p>
<p class="sub">近期全部计划待生成/运行 {{report.evidence.pending+report.evidence.running}} 项 · 出版缺首答 {{report.evidence.unansweredAssets}} 篇 · 当前渠道 {{report.evidence.providerValid}} 有效候选 / {{report.evidence.providerAttempts}} 次领取<span v-if="report.planWindowLimited"> · 最近30计划样本</span></p>
<ul><li v-for="r in report.recommendation.reasons" :key="r">{{r}}</li></ul>
<ol v-if="report.recommendation.topics.length"><li v-for="t in report.recommendation.topics" :key="t.topic"><strong>{{t.topic}}</strong> <span class="sub">{{t.domain}}</span></li></ol>
<button type="button" :disabled="locked||!report.recommendation.topics.length" @click="apply">填入草稿（单等级）</button><p class="sub">{{report.notice}}</p></template>
</template></section></template>
<style scoped>.next-plan{border:1px solid #9994;border-radius:8px;padding:10px;margin:10px 0}.next-grid{display:grid;grid-template-columns:repeat(auto-fit,minmax(125px,1fr));gap:8px;margin:10px 0}.next-grid>div{border:1px solid #9993;border-radius:6px;padding:8px;display:grid;gap:4px}.next-grid strong{font-size:22px}.next-plan li{margin:5px 0;overflow-wrap:anywhere}</style>
