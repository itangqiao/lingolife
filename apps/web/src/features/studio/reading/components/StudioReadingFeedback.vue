<script setup lang="ts">
import {ref,computed,watch} from 'vue';
import StudioReadingContribution from './StudioReadingContribution.vue';
import type {CreationLevel} from '../../catalog/model/studio-library';
import type {FeedbackSummary} from '../model/studio-reading-feedback-rules';
const props=defineProps<{level:CreationLevel;disabled:boolean}>();
const emit=defineEmits<{busy:[value:boolean];apply:[instruction:string]}>();
type Report={level:CreationLevel;since:string;limited:boolean;publicationCount:number;summary:FeedbackSummary;instruction:string;notice:string};
const report=ref<Report|null>(null),opened=ref(false),busy=ref(false),error=ref('');
const contributionBusy=ref(false);
const locked=computed(()=>props.disabled||busy.value||contributionBusy.value);
function contributionStatus(value:boolean){contributionBusy.value=value;emit('busy',value)}
const labels={insufficient:'样本不足',consolidate:'巩固当前等级',maintain:'保持当前梯度',stretch:'适度增加挑战'};
watch(()=>props.level,()=>{report.value=null;error.value=''});
async function load(){
 if(locked.value)return;
 busy.value=true;emit('busy',true);report.value=null;error.value='';const level=props.level;
 try{const response=await fetch('/api/cms/story/reading/feedback?level='+encodeURIComponent(level),{headers:{'X-Lingo-Local-Studio':'1'}});const data=await response.json();if(!response.ok)throw Error(Array.isArray(data?.message)?data.message.join('；'):data?.message||'读取失败');if(level===props.level&&data.level===level)report.value=data}
 catch(e){error.value=e instanceof Error?e.message:'读取失败'}finally{busy.value=false;emit('busy',false)}
}
</script>
<template>
<section class="reading-feedback">
 <div class="section-title"><div><strong>实际阅读反馈 · {{level}}</strong><p class="sub">按已有答题记录调整下一篇的创作梯度。</p></div><button type="button" class="quiet" :disabled="locked" @click="opened=!opened">{{opened?'收起':'查看学习反馈'}}</button></div>
 <template v-if="opened"><button type="button" class="quiet" :disabled="locked" @click="load">{{busy?'读取中…':'读取近期成绩'}}</button><p v-if="error" class="error" role="alert">{{error}}</p>
 <template v-if="report"><div class="feedback-stats"><div><span class="sub">不同文章资产</span><strong>{{report.summary.documents}}</strong></div><div><span class="sub">累计正确率</span><strong>{{report.summary.accuracy===null?'—':report.summary.accuracy+'%'}}</strong><small>{{report.summary.correct}}/{{report.summary.total}} 题</small></div><div><span class="sub">估算速度 · 词/分钟</span><strong>{{report.summary.estimatedWpm??'—'}}</strong></div><div><span class="sub">查词点击 / 百词</span><strong>{{report.summary.lookupClicksPer100Words??'—'}}</strong></div></div>
 <p class="sub">计时样本 {{report.summary.timedDocuments}} 篇 · {{report.publicationCount}} 个出版版本参与扫描<span v-if="report.limited"> · 达到扫描上限</span></p><strong>{{labels[report.summary.mode]}}</strong><p>{{report.instruction}}</p><button type="button" :disabled="locked" @click="emit('apply',report.instruction)">加入当前创作指令</button><p class="sub">{{report.notice}} 仅添加创作建议，原始成绩、答案和速度不会自动发送给模型。</p></template></template>
</section>
<StudioReadingContribution v-if="opened" :level="level" :disabled="disabled||busy" @busy="contributionStatus"/>
</template>
<style scoped>.reading-feedback{border:1px solid #9994;border-radius:8px;padding:12px;margin:12px 0}.feedback-stats{display:grid;grid-template-columns:repeat(auto-fit,minmax(130px,1fr));gap:8px;margin:12px 0}.feedback-stats>div{border:1px solid #9993;border-radius:6px;padding:8px;display:grid;gap:4px}.feedback-stats strong{font-size:22px}.feedback-stats small{font-size:12px;color:inherit}</style>
