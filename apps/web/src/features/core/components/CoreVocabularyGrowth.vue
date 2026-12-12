<script setup lang="ts">
import LoadingSkeleton from '../../../components/LoadingSkeleton.vue';
import { computed, onMounted, onUnmounted, ref } from 'vue';
import type { StoryLevel } from '../../story/model/story-dashboard';
type TransferEvidence={questionId:string;domain:string;attempts:number;correct:number;latestCorrect:boolean|null};
type Expression={relations:TransferEvidence[];transfer:TransferEvidence[];id:string;unitId:string;unitTitle:string;level:StoryLevel;phrase:string;meaning:string;attempts:number;correct:number;latestCorrect:boolean|null;expressionMatches:number;lookupContexts:number;understoodContexts:number;lastAttempt:string|null;status:'unassessed'|'recent-correct'|'needs-review'};
type Growth={items:{headword:string;sources:string[];senses:{id:string;meaning:string;pos:string;expressions:Expression[]}[];expressions:number;assessed:number;needsReview:number}[];summary:{headwords:number;senses:number;expressions:number;assessed:number;needsReview:number;latestCorrect:number;expressionMatches:number};reading:{lookedUp:number;understood:number};transfer:{total:number;attempted:number;latestCorrect:number;missed:number};relations:{total:number;attempted:number;missed:number};notice:string};
const props=defineProps<{level:StoryLevel}>();
const emit=defineEmits<{open:[unitId:string]}>();
const report=ref<Growth|null>(null),filter=ref('all'),query=ref(''),scope=ref('all'),busy=ref(false),error=ref('');
const labels:Record<string,string>={'liu-2025':'刘晓艳 2025','tang-2025':'词汇的逻辑 2025','red-2025':'红宝书 2025','ielts-core':'7天雅思高频','ielts-reading':'雅思阅读考点词真经','ielts-duck':'鸭圈雅思核心词'};
const statusLabels={unassessed:'尚未练习','recent-correct':'最近答对','needs-review':'最近答错'};
const visible=computed(()=>(report.value?.items||[]).map(w=>({...w,senses:w.senses.map(s=>({...s,expressions:s.expressions.filter(e=>(scope.value==='all'||e.level===scope.value)&&(filter.value==='all'||(filter.value==='relation-missed'?e.relations.some(t=>t.latestCorrect===false):filter.value==='transfer-missed'?e.transfer.some(t=>t.latestCorrect===false):filter.value==='transfer-unassessed'?e.transfer.some(t=>t.latestCorrect===null):filter.value==='looked-up'?e.lookupContexts>0:filter.value==='understood'?e.understoodContexts>0:e.status===filter.value))&&[w.headword,s.meaning,e.phrase,e.meaning].join(' ').toLowerCase().includes(query.value.trim().toLowerCase()))})).filter(s=>s.expressions.length)})).filter(w=>w.senses.length));
let epoch=0;
async function refresh(){const e=++epoch;busy.value=true;error.value='';try{const r=await fetch('/api/story/topics/growth');if(!r.ok)throw Error('词汇成长地图读取失败');const body=await r.json() as Growth;if(e===epoch)report.value=body}catch(e2){if(e===epoch)error.value=e2 instanceof Error?e2.message:'读取失败'}finally{if(e===epoch)busy.value=false}}
onMounted(()=>void refresh());onUnmounted(()=>epoch++);
defineExpose({refresh});
</script>
<template>
<section class="growth-panel">
<header class="growth-head"><div><small>VOCABULARY ATLAS</small><h3>核心词成长地图</h3><p class="sub">一个词头，多种义项，多条独立学习证据。</p></div><button class="quiet" :disabled="busy" @click="refresh">刷新</button></header>
<p v-if="error" role="alert" class="sub">{{error}}</p>
<template v-if="report">
<div class="growth-stats"><div><small>词头 / 义项</small><strong>{{report.summary.headwords}} / {{report.summary.senses}}</strong></div><div><small>已练表达</small><strong>{{report.summary.assessed}} / {{report.summary.expressions}}</strong></div><div><small>最近答错</small><strong>{{report.summary.needsReview}}</strong></div><div><small>查词 / 理解自评</small><strong>{{report.reading.lookedUp}} / {{report.reading.understood}}</strong></div><div><small>迁移场景已练</small><strong>{{report.transfer.attempted}} / {{report.transfer.total}}</strong></div><div><small>关联辨析已练</small><strong>{{report.relations.attempted}} / {{report.relations.total}}</strong></div><div><small>输出短语命中</small><strong>{{report.summary.expressionMatches}}</strong></div></div>
<p class="sub">{{report.notice}}</p>
<div class="growth-filters"><input v-model="query" placeholder="查找单词、搭配或中文义项" aria-label="查找词汇成长证据"><select v-model="scope" aria-label="地图等级"><option value="all">跨等级全部</option><option v-for="l in ['A2','B1','B2']" :key="l">{{l}}</option></select><select v-model="filter" aria-label="地图状态"><option value="all">全部状态</option><option value="needs-review">最近答错</option><option value="unassessed">尚未练习</option><option value="looked-up">已查词</option><option value="understood">已自评理解</option><option value="relation-missed">关联辨析最近答错</option><option value="transfer-missed">迁移场景最近答错</option><option value="transfer-unassessed">有未练迁移场景</option><option value="recent-correct">最近答对</option></select></div>
<p v-if="!visible.length" class="sub">当前没有匹配的学习证据。</p>
<details v-for="word in visible" :key="word.headword" class="growth-word" :open="word.needsReview>0||undefined">
<summary><strong lang="en">{{word.headword}}</strong><span class="sub">{{word.senses.length}} 个显示义项 · 全部已练 {{word.assessed}} / {{word.expressions}} · 最近错 {{word.needsReview}}</span></summary>
<div class="growth-tags"><span>雅思</span><span>考研</span><span v-for="id in word.sources" :key="id">{{labels[id]||id}}</span></div>
<section v-for="sense in word.senses" :key="sense.id" class="growth-sense"><h4>{{sense.pos}} {{sense.meaning}}</h4>
<div v-for="e in sense.expressions" :key="e.id" class="growth-expression"><div><strong lang="en">{{e.phrase}}</strong><p>{{e.meaning}}</p><p class="sub">{{e.level}} · {{statusLabels[e.status]}} · {{e.correct}} / {{e.attempts}} 次答对 · 输出原样命中 {{e.expressionMatches}} 次</p><p class="sub">查词 {{e.lookupContexts}} 个语境 · 自评理解 {{e.understoodContexts}} 个语境</p><div v-if="e.transfer.length" class="growth-tags"><span v-for="t in e.transfer" :key="t.questionId">{{t.domain}} · {{t.latestCorrect===null?'未练':t.latestCorrect?'最近答对':'最近答错'}} · {{t.correct}}/{{t.attempts}}</span></div><div v-if="e.relations.length" class="growth-tags"><span v-for="t in e.relations" :key="t.questionId">{{t.domain}} · {{t.latestCorrect===null?'未练':t.latestCorrect?'最近答对':'最近答错'}}</span></div><p v-if="e.lastAttempt" class="sub">最近练习 {{new Date(e.lastAttempt).toLocaleDateString('zh-CN')}}</p></div><button class="quiet" v-if="e.level===level" @click="emit('open',e.unitId)">{{e.attempts?'回练':'学习'}}</button><span v-else class="sub">切换至 {{e.level}} 学习</span></div></section>
</details>
</template><LoadingSkeleton v-else-if="busy" layout="list" label="读取成长证据" />
</section>
</template>
<style scoped>
.growth-panel{border:1px solid #aebacf66;border-radius:12px;padding:16px;margin:16px 0}.growth-head,.growth-filters,.growth-expression,.growth-word summary{display:flex;align-items:center;justify-content:space-between;gap:10px;flex-wrap:wrap}.growth-stats{display:grid;grid-template-columns:repeat(auto-fit,minmax(120px,1fr));gap:8px;margin:12px 0}.growth-stats div{border:1px solid #aebacf66;border-radius:8px;padding:10px}.growth-stats strong{display:block;font-size:20px;margin-top:6px}.growth-filters input{flex:1;min-width:150px}.growth-word{border-top:1px solid #aebacf66;margin-top:12px;padding-top:12px}.growth-word summary{cursor:pointer}.growth-tags{display:flex;flex-wrap:wrap;gap:4px;margin:10px 0}.growth-tags span{font-size:11px;border:1px solid #aebacf88;border-radius:4px;padding:2px 5px}.growth-sense{padding:8px 12px;border-left:2px solid #aebacf;margin:10px 0}.growth-expression{border-top:1px solid #aebacf44;padding:8px 0}.growth-expression p{margin:5px 0}.growth-sense h4{margin:6px 0}
</style>
