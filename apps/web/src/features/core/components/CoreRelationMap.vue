<script setup lang="ts">
import { computed,onMounted,onUnmounted,ref,watch } from 'vue';
import type { StoryLevel } from '../../story/model/story-dashboard';
type Kind='collocation'|'contrast'|'family'|'antonym'|'grammar';
type Node={id:string;itemId:string;kind:Kind;related:string;meaning:string;note:string;example:string;translation:string;unitId:string;level:StoryLevel;headword:string;anchor:string;anchorMeaning:string;anchorSources:string[]};
const props=defineProps<{level:StoryLevel}>();
const nodes=ref<Node[]>([]),query=ref(''),kind=ref('all'),activeId=ref(''),busy=ref(false),error=ref(''),notice=ref('');
const labels:Record<Kind,string>={collocation:'固定搭配',contrast:'近义与易混辨析',family:'词族派生',antonym:'语义对立',grammar:'语法结构'};
const sourceLabels:Record<string,string>={'liu-2025':'刘晓艳 2025','tang-2025':'词汇的逻辑 2025','red-2025':'红宝书 2025','ielts-core':'7天雅思高频','ielts-reading':'雅思阅读考点词真经','ielts-duck':'鸭圈雅思核心词'};
const groups=computed(()=>{
 const result=new Map<string,Node[]>();
 for(const n of nodes.value){if(kind.value!=='all'&&n.kind!==kind.value)continue;if(![n.headword,n.anchor,n.related,n.meaning,n.anchorMeaning,n.note].join(' ').toLowerCase().includes(query.value.trim().toLowerCase()))continue;const list=result.get(n.itemId)||[];list.push(n);result.set(n.itemId,list)}
 return [...result.values()];
});
const selected=computed(()=>nodes.value.find(n=>n.id===activeId.value));
let epoch=0;
async function load(){const e=++epoch;busy.value=true;error.value='';activeId.value='';nodes.value=[];try{const r=await fetch('/api/story/topics/relations?level='+props.level);if(!r.ok)throw Error('关联词汇读取失败');const d=await r.json() as {nodes:Node[];notice:string};if(e===epoch){nodes.value=d.nodes;notice.value=d.notice}}catch(err){if(e===epoch)error.value=err instanceof Error?err.message:'读取失败'}finally{if(e===epoch)busy.value=false}}
watch(()=>props.level,()=>{query.value='';kind.value='all';void load()});onMounted(()=>void load());onUnmounted(()=>epoch++);
</script>
<template>
<section class="relation-map">
<header class="relation-head"><div><small>WORD RELATION MAP · {{level}}</small><h3>词汇联想网络</h3><p class="sub">从核心表达出发，探索词族、相似表达和搭配。</p></div><button class="quiet" :disabled="busy" @click="load">刷新</button></header>
<p v-if="error" role="alert" class="sub">{{error}}</p>
<p class="sub">{{notice}}</p>
<div class="relation-filters"><input v-model="query" placeholder="查找词汇或中文义项" aria-label="搜索关联词汇"><select v-model="kind" aria-label="关联类型"><option value="all">全部关系</option><option v-for="(label,key) in labels" :key="key" :value="key">{{label}}</option></select></div>
<div class="relation-layout">
<div>
<article v-for="group in groups" :key="group[0].itemId" class="relation-branch">
<div class="relation-root"><strong lang="en">{{group[0].anchor}}</strong><span>{{group[0].anchorMeaning}}</span></div>
<div class="relation-children"><button v-for="n in group" :key="n.id" class="quiet relation-node" :class="{selected:activeId===n.id}" :aria-pressed="activeId===n.id" @click="activeId=n.id"><small>{{labels[n.kind]}}</small><strong lang="en">{{n.related}}</strong><span>{{n.meaning}}</span></button></div>
</article>
<p v-if="!groups.length&&!busy&&!error" class="sub">没有匹配的关系。</p>
</div>
<aside class="relation-detail"><template v-if="selected"><small>{{labels[selected.kind]}}</small><h3 lang="en">{{selected.related}}</h3><p>{{selected.meaning}}</p><p>{{selected.note}}</p><p lang="en">{{selected.example}}</p><p class="sub">{{selected.translation}}</p><hr><p class="sub">原核心词头：{{selected.headword}} · 来源标签</p><div class="relation-tags"><span>雅思</span><span>考研</span><span v-for="id in selected.anchorSources" :key="id">{{sourceLabels[id]||id}}</span></div><p class="sub">关联词自身的考试收录与难度尚需核查。</p></template><p v-else class="sub">点击任意关联节点，查看辨析及双语例句。</p></aside>
</div>
</section>
</template>
<style scoped>
.relation-map{border:1px solid #aebacf66;border-radius:12px;padding:16px;margin:16px 0}.relation-head,.relation-filters{display:flex;justify-content:space-between;align-items:start;gap:8px;flex-wrap:wrap}.relation-filters input{flex:1;min-width:140px}.relation-layout{display:grid;grid-template-columns:minmax(0,1.5fr) minmax(180px,1fr);gap:14px;margin-top:14px}.relation-branch{padding:12px 0;border-bottom:1px solid #aebacf66}.relation-root{display:grid;gap:4px;border:1px solid #8191b1;border-radius:8px;padding:10px;width:max-content;max-width:100%;overflow-wrap:anywhere}.relation-children{border-left:2px solid #aebacf;padding:10px 0 0 12px;margin-left:16px;display:grid;gap:7px;grid-template-columns:repeat(auto-fit,minmax(135px,1fr))}.relation-node{display:grid;gap:4px;text-align:left;white-space:normal;padding:10px;border:1px solid #aebacf66}.relation-node small,.relation-node span{font-size:12px;font-weight:400}.relation-node.selected{outline:2px solid #6276c7}.relation-detail{position:sticky;top:12px;align-self:start;border:1px solid #aebacf66;border-radius:8px;padding:12px;overflow-wrap:anywhere}.relation-detail p{line-height:1.7}.relation-tags{display:flex;flex-wrap:wrap;gap:4px}.relation-tags span{font-size:11px;border:1px solid #aebacf88;border-radius:4px;padding:2px 5px}@media(max-width:750px){.relation-layout{grid-template-columns:1fr}.relation-detail{position:static}}
</style>
