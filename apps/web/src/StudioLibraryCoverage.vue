<script setup lang="ts">
import {computed,ref,watch} from 'vue';
import type {Level} from './studio-batch-rules';
import type {CoverageSummary} from './studio-library-coverage-rules';
const props=defineProps<{bankId:string;levels:Level[];disabled:boolean}>();
const emit=defineEmits<{busy:[value:boolean]}>();
type Report={bank:{id:string;name:string;total:number};level:Level;bankLimited:boolean;poolLimited:boolean;publicationCount:number;assetCount:number;taskCount:number;publicationLimited:boolean;taskLimited:boolean;invalidPublications:number;bankCoverage:CoverageSummary;poolCoverage:CoverageSummary;gaps:{id:string;text:string;meaning:string;part:string;level:string|null;mastery:string;due:boolean;frequencyRank:number|null;generated:boolean}[];notice:string};
const open=ref(false),level=ref<Level>(props.levels[0]||'B1'),report=ref<Report|null>(null),busy=ref(false),error=ref('');
const locked=computed(()=>busy.value||props.disabled);
watch(()=>props.levels.slice(),ls=>{if(!ls.includes(level.value))level.value=ls[0]||'B1'});
watch([()=>props.bankId,level],()=>{report.value=null;error.value=''});
async function load(){if(locked.value||!props.bankId||!props.levels.includes(level.value))return;busy.value=true;emit('busy',true);report.value=null;error.value='';const bankId=props.bankId,l=level.value;try{const r=await fetch('/api/cms/story/reading/library-coverage?bankId='+encodeURIComponent(bankId)+'&level='+encodeURIComponent(l),{headers:{'X-Lingo-Local-Studio':'1'}});const data=await r.json();if(!r.ok)throw Error(Array.isArray(data?.message)?data.message.join('；'):data?.message||'读取失败');if(bankId===props.bankId&&l===level.value&&data.bank.id===bankId&&data.level===l)report.value=data}catch(e){error.value=e instanceof Error?e.message:'读取失败'}finally{busy.value=false;emit('busy',false)}}
const sections=computed(()=>report.value?[{label:'选定词库 · 词头覆盖',value:report.value.bankCoverage},{label:level.value+' · i+1 候选池',value:report.value.poolCoverage}]:[]);
</script>
<template>
<section class="library-coverage"><div class="section-title"><div><strong>万词覆盖与内容缺口</strong><p class="sub">查看当前词库的正式读物覆盖与可优先安排的词汇。</p></div><button type="button" class="quiet" :disabled="locked" @click="open=!open">{{open?'收起':'打开覆盖分析'}}</button></div>
<template v-if="open"><div class="row"><label>目标等级<select v-model="level" :disabled="locked"><option v-for="l in levels" :key="l" :value="l">{{l}}</option></select></label><button type="button" class="quiet" :disabled="locked||!levels.length" @click="load">{{busy?'扫描中…':'扫描阅读覆盖'}}</button></div><p v-if="error" class="error" role="alert">{{error}}</p>
<template v-if="report"><p class="sub">{{report.bank.name}} · 词库 {{report.bank.total}} 词条 · 扫描 {{report.assetCount}} 个阅读资产 / {{report.publicationCount}} 版本、{{report.taskCount}} 个成功批量任务<span v-if="report.bankLimited||report.poolLimited||report.publicationLimited||report.taskLimited"> · 部分样本，达到扫描上限</span><span v-if="report.invalidPublications"> · {{report.invalidPublications}} 个结构异常版本排除</span></p>
<div v-for="s in sections" :key="s.label" class="coverage-section"><div class="row"><strong>{{s.label}}</strong><span>{{s.value.bodyRate===null?'—':s.value.bodyRate+'%'}}</span></div><progress :value="s.value.body" :max="Math.max(1,s.value.matchable)" aria-label="正式正文精确词形覆盖"></progress><p class="sub">可匹配 {{s.value.matchable}} / {{s.value.total}} · 正文 {{s.value.body}} · 正文且列词表 {{s.value.listed}} · 扫描未命中 {{s.value.uncovered}} · 不支持精确匹配 {{s.value.unsupported}}</p><p class="sub">生成候选指定词覆盖 {{s.value.generated}} · 当前认识 {{s.value.recognized}} · 缺释义 {{s.value.missingMeaning}}</p></div>
<details open><summary>当前等级优先补足词汇 · 最多40项</summary><p v-if="!report.gaps.length" class="sub">当前扫描未找到符合条件的缺口；请检查词库等级证据与扫描范围。</p><article v-for="w in report.gaps" :key="w.id" class="coverage-word"><strong>{{w.text}}</strong> <span>{{w.part}} · {{w.meaning}}</span><p class="sub">{{w.level}} · {{w.mastery==='NEW'?'生词':'巩固'}} · {{w.generated?'已有候选覆盖':'候选覆盖未命中'}}<span v-if="w.due"> · 到期</span><span v-if="w.frequencyRank"> · 词频 {{w.frequencyRank}}</span></p></article></details><p class="sub">{{report.notice}}</p></template>
</template></section>
</template>
<style scoped>.library-coverage{border:1px solid #9994;border-radius:8px;padding:10px;margin:10px 0}.coverage-section,.coverage-word{border-top:1px solid #9994;padding:8px 0;overflow-wrap:anywhere}.coverage-section .row{justify-content:space-between}.coverage-section progress{width:100%}.coverage-word p{margin:4px 0}</style>
