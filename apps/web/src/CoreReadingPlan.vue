<script setup lang="ts">
import { onMounted,onUnmounted,ref,watch } from 'vue';
import type { StoryLevel } from './story-dashboard';
type Target={id:string;phrase:string;meaning:string;kind:'review'|'extension';reason:string;latestCorrect:boolean|null;sourceMisses:number;lookedUp:boolean;sources:string[]};
type Reading={unitId:string;title:string;zh:string;level:StoryLevel;words:number;targets:Target[];attempts:number;correct:number|null;estimatedMinutes:number};
type Plan={level:StoryLevel;difficulty:'insufficient'|'consolidate'|'steady'|'stretch';recommended:Reading|null;alternatives:Reading[];notice:string};
const props=defineProps<{level:StoryLevel}>();
const emit=defineEmits<{open:[unitId:string]}>();
const plan=ref<Plan|null>(null),busy=ref(false),error=ref('');
const labels={insufficient:'初始学习',consolidate:'巩固优先',steady:'标准节奏',stretch:'适度拓展'};
const sources:Record<string,string>={'liu-2025':'刘晓艳 2025','tang-2025':'词汇的逻辑 2025','red-2025':'红宝书 2025','ielts-core':'7天雅思高频','ielts-reading':'雅思阅读考点词真经','ielts-duck':'鸭圈雅思核心词'};
let epoch=0;
async function refresh(){const e=++epoch;busy.value=true;error.value='';try{const r=await fetch('/api/story/topics/reading-plan?level='+props.level);if(!r.ok)throw Error('读取个性化阅读计划失败');const d=await r.json() as Plan;if(e===epoch)plan.value=d}catch(err){if(e===epoch){plan.value=null;error.value=err instanceof Error?err.message:'读取失败'}}finally{if(e===epoch)busy.value=false}}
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
<div class="plan-targets"><article v-for="t in plan.recommended.targets" :key="t.id"><small>{{t.kind==='review'?'核心复现':'关联拓展'}}</small><strong lang="en">{{t.phrase}}</strong><p>{{t.meaning}}</p><p class="sub">{{t.reason}}</p><div v-if="t.sources.length" class="plan-tags"><span>雅思</span><span>考研</span><span v-for="s in t.sources" :key="s">{{sources[s]||s}}</span></div></article></div>
<details v-if="plan.alternatives.length"><summary>其他同等级阅读</summary><article v-for="a in plan.alternatives" :key="a.unitId" class="plan-alternative"><div><strong lang="en">{{a.title}}</strong><p class="sub">{{a.zh}} · {{a.words}} 词 · {{a.attempts?'已练 '+a.attempts+' 次':'尚未提交'}}</p></div><button class="quiet" @click="emit('open',a.unitId)">阅读</button></article></details>
<p class="sub">{{plan.notice}}</p>
</template><p v-else-if="busy" class="sub">分析当前等级学习记录…</p>
</section>
</template>
<style scoped>
.reading-plan{border:1px solid #aebacf66;border-radius:12px;padding:16px;margin:16px 0}.plan-head,.plan-alternative{display:flex;justify-content:space-between;align-items:center;gap:12px;flex-wrap:wrap}.plan-focus{border:1px solid #7793c280;border-radius:10px;padding:14px;margin:12px 0}.plan-targets{display:grid;grid-template-columns:repeat(auto-fit,minmax(150px,1fr));gap:8px;margin:12px 0}.plan-targets article{border:1px solid #aebacf66;border-radius:8px;padding:10px;overflow-wrap:anywhere}.plan-targets strong{display:block;margin:6px 0}.plan-targets p{margin:5px 0}.plan-tags{display:flex;gap:4px;flex-wrap:wrap}.plan-tags span{font-size:11px;border:1px solid #aebacf88;border-radius:4px;padding:2px 5px}.plan-alternative{border-top:1px solid #aebacf66;margin:8px 0;padding:10px 0}
</style>
