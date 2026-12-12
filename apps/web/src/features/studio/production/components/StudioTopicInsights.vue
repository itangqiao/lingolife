<script setup lang="ts">
import {computed,ref,watch} from 'vue';
import type {Level} from '../model/studio-batch-rules';
import {checkDraftTopics,type TopicStatus,type TopicMeasures,type TopicReference,type comparePublishedBodies} from '../model/studio-topic-insight-rules';
const props=defineProps<{levels:Level[];topics:string[];disabled:boolean}>();
const emit=defineEmits<{busy:[value:boolean]}>();
type Topic=TopicReference&TopicMeasures&{key:string;publishedAssets:number;publicationCount:number;readAssets:number;correct:number;total:number;accuracy:number|null;recognitionRate:number|null;status:TopicStatus};
type Report={level:Level;topics:Topic[];taskCount:number;publicationCount:number;eventCount:number;limited:boolean;body:ReturnType<typeof comparePublishedBodies>&{limited:boolean};notice:string};
const opened=ref(false),level=ref<Level>(props.levels[0]||'B1'),report=ref<Report|null>(null),busy=ref(false),error=ref(''),showAll=ref(false);
const labels:Record<TopicStatus,string>={insufficient:'证据不足',promising:'较高观察价值',review:'建议核查难度',observed:'持续观察',partial:'部分样本'};
const locked=computed(()=>props.disabled||busy.value);
watch(()=>props.levels.slice(),ls=>{if(!ls.includes(level.value))level.value=ls[0]||'B1'});
watch(level,()=>{report.value=null;error.value='';showAll.value=false});
const overlaps=computed(()=>checkDraftTopics(props.topics,report.value?.topics??[]));
const visible=computed(()=>showAll.value?report.value?.topics??[]:report.value?.topics.slice(0,8)??[]);
async function load(){
 if(locked.value||!props.levels.includes(level.value))return;
 busy.value=true;emit('busy',true);error.value='';report.value=null;showAll.value=false;const snapshot=level.value;
 try{const response=await fetch('/api/cms/story/reading/topics?level='+encodeURIComponent(snapshot),{headers:{'X-Lingo-Local-Studio':'1'}});const data=await response.json();if(!response.ok)throw Error(Array.isArray(data?.message)?data.message.join('；'):data?.message||'读取失败');if(snapshot===level.value&&data.level===snapshot)report.value=data}
 catch(e){error.value=e instanceof Error?e.message:'读取失败'}finally{busy.value=false;emit('busy',false)}
}
</script>
<template>
<section class="topic-insights">
 <div class="section-title"><div><strong>题材观察与重复检查</strong><p class="sub">根据已保存生产任务与实际学习证据选择下一批主题。</p></div><button type="button" class="quiet" :disabled="locked" @click="opened=!opened">{{opened?'收起':'查看题材分析'}}</button></div>
 <template v-if="opened"><div class="row"><label>分析等级<select v-model="level" :disabled="locked"><option v-for="l in levels" :key="l" :value="l">{{l}}</option></select></label><button type="button" class="quiet" :disabled="locked||!levels.length" @click="load">{{busy?'读取中…':'读取历史题材'}}</button></div>
 <p v-if="error" class="error" role="alert">{{error}}</p>
 <template v-if="overlaps.length"><h4>当前计划重复线索</h4><p v-for="r in overlaps" :key="JSON.stringify([r.index,r.matchedTopic,r.source])" class="sub">{{r.topic}} · {{r.kind==='exact'?'相同名称':'字面相似 '+r.score+'%'}} · {{r.source==='draft'?'本批':'历史'}}：{{r.matchedTopic}}<span v-if="r.source==='history'">（已安排{{r.planned}} / 已生成{{r.generated}}）</span></p><p class="sub">同一主题可以有意复现，建议变更人物、场景、观点或阅读任务。</p></template>
 <template v-if="report"><p class="sub">{{report.taskCount}} 个历史任务 · {{report.publicationCount}} 个出版版本 · {{report.eventCount}} 个词汇事件<span v-if="report.limited"> · 达到扫描上限</span></p><p v-if="!report.topics.length" class="sub">当前等级暂无批量主题记录。</p>
 <article v-for="r in visible" :key="r.key" class="topic-row"><div class="row"><strong>{{r.topic}}</strong><span class="sub">{{labels[r.status]}}</span></div><p class="sub">安排 {{r.planned}} · 生成 {{r.generated}} · 出版资产 {{r.publishedAssets}} · 首答 {{r.readAssets}} 篇 · 正确率 {{r.accuracy===null?'—':r.accuracy+'%'}}</p><p class="sub">查阅 {{r.lookedUp}} 词 · 原生词 {{r.baselineNew}} · 当前认识 {{r.recognizedNow}} · 认识比例 {{r.recognitionRate===null?'—':r.recognitionRate+'%'}}</p></article>
 <button v-if="report.topics.length>8" type="button" class="quiet" :disabled="locked" @click="showAll=!showAll">{{showAll?'收起列表':'查看全部 '+report.topics.length+' 个题材'}}</button>
 <details><summary>已出版正文重复核查 · {{report.body.totalMatches}} 对</summary><p class="sub">比较最近每资产最新出版版本中的最多60篇正文，至少30个英文词次；5词组集合重合达到70%且至少10组提示核查。<span v-if="report.body.limited">扫描范围有限。</span>实际比较 {{report.body.compared}} 篇，最多展示20对。</p><div v-for="r in report.body.matches" :key="r.a.id+'|'+r.b.id" class="topic-row"><strong>{{r.kind==='exact'?'标准化正文相同':'词组重合 '+r.score+'%'}}</strong><div class="row"><RouterLink :to="{name:'reading',query:{document:r.a.id}}">{{r.a.title}}</RouterLink><RouterLink :to="{name:'reading',query:{document:r.b.id}}">{{r.b.title}}</RouterLink></div></div><p v-if="!report.body.matches.length" class="sub">本次扫描范围内未发现达到阈值的正文对。</p></details>
 <p class="sub">{{report.notice}} 可手动调整下方主题；扫描不调用模型、不阻止正常创建计划。</p></template>
 </template>
</section>
</template>
<style scoped>.topic-insights{border:1px solid #9994;border-radius:8px;margin:10px 0;padding:10px}.topic-row{border-top:1px solid #9994;padding:8px 0;overflow-wrap:anywhere}.topic-row p{margin:4px 0}.topic-row .row{justify-content:space-between;flex-wrap:wrap}.topic-insights h4{margin:8px 0}</style>
