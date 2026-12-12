<script setup lang="ts">
import { computed,onMounted,onUnmounted,ref,watch } from 'vue';
import type { StoryLevel } from '../../story/model/story-dashboard';
type Target={id:string;phrase:string;meaning:string;kind:'review'|'extension';reason:string;latestCorrect:boolean|null;sourceMisses:number;lookedUp:boolean;sources:string[]};
type State='active'|'developing'|'new'|'unassessed';
type Audit={total:number;uniqueTotal:number;counts:Record<State,number>;percentages:Record<State,number>;recordedPercent:number;profilePercent:number;aboveLevelTokens:number;sentenceCount:number;averageSentenceLength:number;longestSentence:number;targetCount:number;targetTotal:number;words:{text:string;count:number;state:State;profileLevels:string[];profileSources:string[]}[];notice:string};
type Reading={audit?:Audit;unitId:string;title:string;zh:string;level:StoryLevel;words:number;targets:Target[];attempts:number;correct:number|null;estimatedMinutes:number};
type Plan={level:StoryLevel;difficulty:'insufficient'|'consolidate'|'steady'|'stretch';recommended:Reading|null;alternatives:Reading[];notice:string};
const props=defineProps<{level:StoryLevel}>();
const emit=defineEmits<{open:[unitId:string]}>();
const plan=ref<Plan|null>(null),busy=ref(false),error=ref('');
const auditFilter=ref<State|'all'>('all'),auditQuery=ref(''),auditPage=ref(1);
const states:State[]=['active','developing','new','unassessed'];
const stateLabels:Record<State,string>={active:'主动使用标记',developing:'待巩固',new:'生词标记',unassessed:'未评估'};
const auditRows=computed(()=>(plan.value?.recommended?.audit?.words||[]).filter(w=>(auditFilter.value==='all'||w.state===auditFilter.value)&&w.text.includes(auditQuery.value.trim().toLowerCase())));
const pages=computed(()=>Math.max(1,Math.ceil(auditRows.value.length/20)));
watch([auditFilter,auditQuery],()=>auditPage.value=1);watch(pages,n=>auditPage.value=Math.min(auditPage.value,n));
const labels={insufficient:'初始学习',consolidate:'巩固优先',steady:'标准节奏',stretch:'适度拓展'};
const sources:Record<string,string>={'liu-2025':'刘晓艳 2025','tang-2025':'词汇的逻辑 2025','red-2025':'红宝书 2025','ielts-core':'7天雅思高频','ielts-reading':'雅思阅读考点词真经','ielts-duck':'鸭圈雅思核心词'};
let epoch=0;
async function refresh(){const e=++epoch;busy.value=true;error.value='';try{const r=await fetch('/api/story/topics/reading-plan?level='+props.level);if(!r.ok)throw Error('读取个性化阅读计划失败');const d=await r.json() as Plan;if(e===epoch){plan.value=d;auditPage.value=1}}catch(err){if(e===epoch){plan.value=null;error.value=err instanceof Error?err.message:'读取失败'}}finally{if(e===epoch)busy.value=false}}
watch(()=>props.level,()=>{plan.value=null;void refresh()});onMounted(()=>void refresh());onUnmounted(()=>epoch++);defineExpose({refresh});
</script>
<template>
<section class="reading-plan">
<header class="plan-head"><div><small>YOUR NEXT READING · {{level}}</small><h3>个性化阅读编排</h3><p class="sub">在当前等级复现旧表达，拓展相关用法。</p></div><button class="quiet" :disabled="busy" @click="refresh">更新推荐</button></header>
<p v-if="error" role="alert" class="sub">{{error}}</p>
<template v-if="plan?.recommended">
<div class="plan-focus"><small>推荐阅读 · {{labels[plan.difficulty]}}</small><h3 lang="en">{{plan.recommended.title}}</h3><p>{{plan.recommended.zh}} · {{plan.recommended.words}} 英文词 · 约 {{plan.recommended.estimatedMinutes}} 分钟</p>
<p class="sub">{{plan.recommended.attempts?'已提交 '+plan.recommended.attempts+' 次 · 最近 '+plan.recommended.correct+'/4':'尚未提交本篇练习'}}</p>
<button @click="emit('open',plan.recommended.unitId)">开始推荐阅读</button></div>
<details v-if="plan.recommended.audit" class="plan-audit" open>
<summary>个人词汇覆盖与阅读难度</summary>
<p class="sub">{{plan.recommended.audit.total}} 词次 · {{plan.recommended.audit.uniqueTotal}} 种拼写 · {{plan.recommended.audit.sentenceCount}} 句 · 平均句长 {{plan.recommended.audit.averageSentenceLength}} 词 · 最长句 {{plan.recommended.audit.longestSentence}} 词</p>
<div class="audit-bar" role="img" :aria-label="states.map(s=>stateLabels[s]+' '+plan!.recommended!.audit!.percentages[s]+'%').join('；')"><span v-for="s in states" :key="s" :class="s" :style="{flex:plan.recommended.audit.counts[s]}"></span></div>
<div class="audit-legend"><span v-for="s in states" :key="s"><i :class="s"></i>{{stateLabels[s]}} {{plan.recommended.audit.counts[s]}} · {{plan.recommended.audit.percentages[s]}}%</span></div>
<p v-if="plan.recommended.audit.recordedPercent<50" class="sub">个人词汇证据不足 50%，当前覆盖率仅展示，暂不影响推荐排序。</p>
<p class="sub">词头等级参考覆盖 {{plan.recommended.audit.profilePercent}}% · 所有已收录参考等级均高于当前等级的词次 {{plan.recommended.audit.aboveLevelTokens}} · 正文目标表达 {{plan.recommended.audit.targetCount}} / {{plan.recommended.audit.targetTotal}}</p>
<div class="plan-head"><input v-model="auditQuery" placeholder="查找正文词汇" aria-label="查找正文词汇"><select v-model="auditFilter" aria-label="词汇证据状态"><option value="all">所有词汇</option><option v-for="s in states" :key="s" :value="s">{{stateLabels[s]}}</option></select></div>
<div class="audit-words"><div v-for="w in auditRows.slice((auditPage-1)*20,auditPage*20)" :key="w.text"><strong lang="en">{{w.text}}</strong><span class="sub">{{w.count}} 次 · {{stateLabels[w.state]}} · {{w.profileLevels.join('/')||'等级未核查'}}</span></div></div>
<p v-if="!auditRows.length" class="sub">当前没有匹配词汇。</p>
<div v-if="pages>1" class="plan-head"><button class="quiet" :disabled="auditPage===1" @click="auditPage--">上一页</button><small>{{auditPage}} / {{pages}}</small><button class="quiet" :disabled="auditPage===pages" @click="auditPage++">下一页</button></div>
<p class="sub">{{plan.recommended.audit.notice}}</p>
</details><div class="plan-targets"><article v-for="t in plan.recommended.targets" :key="t.id"><small>{{t.kind==='review'?'核心复现':'关联拓展'}}</small><strong lang="en">{{t.phrase}}</strong><p>{{t.meaning}}</p><p class="sub">{{t.reason}}</p><div v-if="t.sources.length" class="plan-tags"><span>雅思</span><span>考研</span><span v-for="s in t.sources" :key="s">{{sources[s]||s}}</span></div></article></div>
<details v-if="plan.alternatives.length"><summary>其他同等级阅读</summary><article v-for="a in plan.alternatives" :key="a.unitId" class="plan-alternative"><div><strong lang="en">{{a.title}}</strong><p class="sub">{{a.zh}} · {{a.words}} 词 · {{a.attempts?'已练 '+a.attempts+' 次':'尚未提交'}}</p></div><button class="quiet" @click="emit('open',a.unitId)">阅读</button></article></details>
<p class="sub">{{plan.notice}}</p>
</template><p v-else-if="busy" class="sub">分析当前等级学习记录…</p>
</section>
</template>
<style scoped>
.reading-plan{border:1px solid #aebacf66;border-radius:12px;padding:16px;margin:16px 0}.plan-head,.plan-alternative{display:flex;justify-content:space-between;align-items:center;gap:12px;flex-wrap:wrap}.plan-focus{border:1px solid #7793c280;border-radius:10px;padding:14px;margin:12px 0}.plan-targets{display:grid;grid-template-columns:repeat(auto-fit,minmax(150px,1fr));gap:8px;margin:12px 0}.plan-targets article{border:1px solid #aebacf66;border-radius:8px;padding:10px;overflow-wrap:anywhere}.plan-targets strong{display:block;margin:6px 0}.plan-targets p{margin:5px 0}.plan-tags{display:flex;gap:4px;flex-wrap:wrap}.plan-tags span{font-size:11px;border:1px solid #aebacf88;border-radius:4px;padding:2px 5px}.plan-alternative{border-top:1px solid #aebacf66;margin:8px 0;padding:10px 0}
.plan-audit{border:1px solid #aebacf66;border-radius:8px;padding:12px;margin:12px 0}.plan-audit summary{cursor:pointer;font-weight:600}.audit-bar{display:flex;overflow:hidden;border-radius:6px;height:14px;margin:12px 0}.audit-bar span{min-width:0}.active{background:#37866b}.developing{background:#6594c7}.new{background:#d5a15a}.unassessed{background:#9ca3af}.audit-legend{display:flex;flex-wrap:wrap;gap:10px;font-size:12px}.audit-legend i{display:inline-block;width:9px;height:9px;border-radius:2px;margin-right:5px}.audit-words{display:grid;grid-template-columns:repeat(auto-fit,minmax(145px,1fr));gap:6px;margin:12px 0}.audit-words div{border:1px solid #aebacf44;padding:7px;border-radius:6px}.audit-words span{display:block;margin-top:4px}</style>
