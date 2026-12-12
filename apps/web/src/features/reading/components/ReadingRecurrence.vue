<script setup lang="ts">
import LoadingSkeleton from '../../../components/LoadingSkeleton.vue';
import { computed,onMounted,onUnmounted,ref,watch } from 'vue';
import type { TopicLevel } from '../../story/model/story-dashboard';
type State='due'|'new'|'upcoming'|'missing';
type Entry={wordId:string;text:string;meaning:string;mastery:string;state:State;dueAt:string|null;lastCapture:string;capturedContexts:number;captures:{id:string;unitId:string;paragraph:number;surface:string;meaning:string;context:string}[];otherContexts:{unitId:string;title:string;zh:string;paragraph:number;surfaces:string[];text:string}[];otherContextCount:number};
type Report={level:TopicLevel;summary:{total:number;due:number;new:number;missing:number;upcoming:number;withOtherContexts:number};items:Entry[];notice:string};
const props=defineProps<{level:TopicLevel}>();
const emit=defineEmits<{open:[unitId:string];saved:[]}>();
const report=ref<Report|null>(null),filter=ref('ready'),query=ref(''),page=ref(1),busy=ref(false),error=ref('');
const reviewing=ref<Entry|null>(null),revealed=ref(false),feedback=ref<boolean|null>(null),requestId=ref(''),pending=ref<boolean|null>(null),saving=ref(false);
const labels:Record<State,string>={due:'到期复习',new:'首次复习',upcoming:'等待下次复习',missing:'待补释义'};
const visible=computed(()=>(report.value?.items||[]).filter(w=>(filter.value==='all'||(filter.value==='ready'?w.state==='due'||w.state==='new':w.state===filter.value))&&[w.text,w.meaning,...w.captures.map(c=>c.meaning)].join(' ').toLowerCase().includes(query.value.trim().toLowerCase())));
const pages=computed(()=>Math.max(1,Math.ceil(visible.value.length/10)));
watch([filter,query],()=>page.value=1);watch(pages,n=>page.value=Math.min(page.value,n));
let epoch=0;
async function refresh(){const e=++epoch;busy.value=true;error.value='';try{const r=await fetch('/api/story/topics/recurrence?level='+props.level);if(!r.ok)throw Error('读取词汇复现队列失败');const data=await r.json() as Report;if(e===epoch)report.value=data}catch(err){if(e===epoch)error.value=err instanceof Error?err.message:'读取失败'}finally{if(e===epoch)busy.value=false}}
function start(w:Entry){if(saving.value||pending.value!==null||!['new','due'].includes(w.state)||!w.meaning.trim())return;reviewing.value=w;revealed.value=false;feedback.value=null;requestId.value=crypto.randomUUID();error.value=''}
function cancel(){if(saving.value||pending.value!==null)return;reviewing.value=null;feedback.value=null;revealed.value=false}
async function rate(correct:boolean){
 if(!reviewing.value||!revealed.value||saving.value||feedback.value!==null||(pending.value!==null&&pending.value!==correct))return;
 const e=epoch,w=reviewing.value;pending.value=correct;saving.value=true;error.value='';
 try{const r=await fetch('/api/practice/attempts',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({id:requestId.value,wordId:w.wordId,kind:'review',correct})});if(!r.ok){const d=await r.json();throw Error(Array.isArray(d.message)?d.message.join('；'):d.message||'保存失败')}if(e!==epoch)return;feedback.value=correct;pending.value=null;emit('saved');await refresh()}
 catch(err){if(e===epoch)error.value=(err instanceof Error?err.message:'保存失败')+'。请重试同一评价。'}finally{saving.value=false}
}
function allowLeave(){return !saving.value&&(pending.value===null||window.confirm('本次评价保存状态尚未确认。离开后请重新检查复习记录，避免重复提交。'))}
watch(()=>props.level,()=>{reviewing.value=null;pending.value=null;feedback.value=null;revealed.value=false;report.value=null;filter.value='ready';query.value='';page.value=1;void refresh()});
onMounted(()=>void refresh());onUnmounted(()=>epoch++);defineExpose({refresh,allowLeave,hasUnsavedWork:()=>saving.value||pending.value!==null});
</script>
<template>
<section class="recurrence-panel">
<header class="recurrence-head"><div><small>RECURRING WORDS · {{level}}</small><h3>智能词汇复现</h3><p class="sub">将已收藏表达重新放回真实正文，按个人词卡到期时间排序。</p></div><button class="quiet" :disabled="busy||saving" @click="refresh">刷新队列</button></header>
<p v-if="error" role="alert" class="sub">{{error}}</p>
<template v-if="report">
<div class="recurrence-stats"><div><small>收藏词卡</small><strong>{{report.summary.total}}</strong></div><div><small>到期 / 首次</small><strong>{{report.summary.due}} / {{report.summary.new}}</strong></div><div><small>待补释义</small><strong>{{report.summary.missing}}</strong></div><div><small>有其他语境</small><strong>{{report.summary.withOtherContexts}}</strong></div></div>
<article v-if="reviewing" class="recall-card">
<small>个人词卡回忆 · 自评</small><h3 lang="en">{{reviewing.text}}</h3>
<p v-if="!revealed" class="sub">先回忆个人词卡中的释义，再揭晓答案。</p><button v-if="!revealed" @click="revealed=true">查看释义</button>
<template v-else><p>{{reviewing.meaning}}</p><p class="sub">按个人词卡释义评价，原文语境释义另行展示。</p>
<div v-if="feedback===null" class="recurrence-head"><button class="quiet" :disabled="saving||pending===true" @click="rate(false)">没记住</button><button :disabled="saving||pending===false" @click="rate(true)">记住了</button></div>
<p v-else role="status">{{feedback?'已保存记得':'已保存遗漏'}} · 现有复习计划已更新。</p></template>
<button class="quiet" :disabled="saving||pending!==null" @click="cancel">{{feedback===null?'返回队列':'完成'}}</button>
</article>
<div class="recurrence-head"><input v-model="query" placeholder="搜索收藏词或释义" aria-label="搜索收藏词"><select v-model="filter" aria-label="复现队列状态"><option value="ready">待复习</option><option value="all">所有收藏词</option><option v-for="(label,key) in labels" :key="key" :value="key">{{label}}</option></select></div>
<p v-if="!visible.length" class="sub">当前没有匹配词汇。阅读时收藏词汇后会自动出现。</p>
<details v-for="w in visible.slice((page-1)*10,page*10)" :key="w.wordId" class="recurrence-word">
<summary><strong lang="en">{{w.text}}</strong> · {{labels[w.state]}} · {{w.otherContextCount}} 个其他语境</summary>
<p>{{w.meaning||'个人词卡待补释义'}}</p><p class="sub">{{w.capturedContexts}} 个已收藏段落 · {{w.dueAt?'复习时间 '+new Date(w.dueAt).toLocaleString('zh-CN'):'暂无复习日期'}}</p>
<button v-if="w.state==='due'||w.state==='new'" :disabled="saving||pending!==null" @click="start(w)">回忆个人词卡</button>
<h4>原文回顾</h4><article v-for="c in w.captures" :key="c.id" class="recurrence-context"><p lang="en">{{c.context}}</p><p class="sub">{{c.meaning||'本处释义待补充'}} · 第 {{c.paragraph}} 段</p><button class="quiet" @click="emit('open',c.unitId)">回到原阅读</button></article>
<h4>其他正文复现机会</h4><p v-if="!w.otherContexts.length" class="sub">当前同等级文章没有其他精确拼写匹配。</p>
<article v-for="c in w.otherContexts" :key="c.unitId+':'+c.paragraph" class="recurrence-context"><small>{{c.zh}} · 第 {{c.paragraph}} 段 · {{c.surfaces.join(' / ')}}</small><p lang="en">{{c.text}}</p><button class="quiet" @click="emit('open',c.unitId)">进入阅读核对含义</button></article>
</details>
<div v-if="pages>1" class="recurrence-head"><button class="quiet" :disabled="page===1" @click="page--">上一页</button><span class="sub">{{page}} / {{pages}}</span><button class="quiet" :disabled="page===pages" @click="page++">下一页</button></div>
<p class="sub">{{report.notice}}</p>
</template><LoadingSkeleton v-else-if="busy" layout="list" label="读取收藏及复习记录" />
</section>
</template>
<style scoped>
.recurrence-panel{border:1px solid #aebacf66;border-radius:12px;padding:16px;margin:16px 0}.recurrence-head{display:flex;justify-content:space-between;align-items:center;gap:10px;flex-wrap:wrap}.recurrence-stats{display:grid;grid-template-columns:repeat(auto-fit,minmax(115px,1fr));gap:8px;margin:12px 0}.recurrence-stats div,.recall-card{border:1px solid #aebacf66;border-radius:8px;padding:12px}.recurrence-stats strong{display:block;font-size:20px;margin-top:6px}.recall-card{margin:12px 0}.recurrence-word{border-top:1px solid #aebacf66;margin-top:12px;padding-top:12px}.recurrence-word summary{cursor:pointer}.recurrence-context{border-left:2px solid #8191b1;padding:8px 12px;margin:8px 0}.recurrence-context p{line-height:1.7}
</style>
