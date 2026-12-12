<script setup lang="ts">
import LoadingSkeleton from '../../shared/components/LoadingSkeleton.vue';
import { computed,onMounted,onUnmounted,ref,watch } from 'vue';
type Level='A2'|'B1'|'B2';
type Mission={id:string;title:string;description:string;category:'learning'|'world';period:'daily'|'lifetime'|'sim-day';periodKey:string;current:number;target:number;points:number;after?:string;status:'claimed'|'locked'|'ready'|'in-progress'};
type Board={date:string;day:number;items:Mission[];points:{learning:number;world:number};recent:{missionId:string;period:string;points:number;category:string;claimedAt:string}[];notice:string};
const props=defineProps<{level:Level}>();
const board=ref<Board|null>(null),busy=ref(false),error=ref(''),tab=ref<'daily'|'lifetime'|'world'|'history'>('daily'),pending=ref<{id:string;missionId:string;period:string}|null>(null);
let epoch=0;
const visible=computed(()=>board.value?.items.filter(m=>tab.value==='world'?m.category==='world':tab.value==='daily'?m.period==='daily':m.category==='learning'&&m.period==='lifetime')||[]);
const ready=computed(()=>board.value?.items.filter(m=>m.status==='ready').length??0);
const completed=computed(()=>visible.value.filter(m=>m.status==='ready'||m.status==='claimed'||(m.target>0&&m.current>=m.target)).length);
const labels={'ready':'可领取','claimed':'已领取','locked':'前置任务待领取','in-progress':'进行中'};
const tabs=[{id:'daily',title:'今日学习'},{id:'lifetime',title:'长期学习'},{id:'world',title:'生活任务'},{id:'history',title:'奖励记录'}] as const;
async function request(body?:unknown):Promise<Board>{const r=await fetch('/api/story/missions'+(body?'/claim':'')+'?level='+props.level,body?{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify(body)}:{});const data=await r.json();if(!r.ok)throw Error(Array.isArray(data.message)?data.message.join('；'):data.message||'任务读取失败');return data}
async function load(){const e=++epoch;busy.value=true;error.value='';pending.value=null;try{const b=await request();if(e===epoch)board.value=b}catch(err){if(e===epoch)error.value=err instanceof Error?err.message:'读取失败'}finally{if(e===epoch)busy.value=false}}
async function submit(body:{id:string;missionId:string;period:string}){if(busy.value)return;const e=epoch;busy.value=true;error.value='';pending.value=body;try{const b=await request(body);if(e===epoch){board.value=b;pending.value=null}}catch(err){if(e===epoch)error.value=(err instanceof Error?err.message:'领取失败')+'。请重试同一请求，或刷新任务。'}finally{if(e===epoch)busy.value=false}}
function claim(m:Mission){if(m.status==='ready'&&!pending.value&&!busy.value)void submit({id:crypto.randomUUID(),missionId:m.id,period:m.periodKey})}
function retry(){if(pending.value)void submit(pending.value)}
watch(()=>props.level,()=>{board.value=null;tab.value='daily';void load()});onMounted(()=>void load());onUnmounted(()=>{epoch++});
function allowLeave(){if(busy.value)return false;return !(!!pending.value)||window.confirm('离开此练习？已经保存的记录会保留，当前未提交内容将丢失。')}
defineExpose({allowLeave,hasUnsavedWork:()=>busy.value||!!pending.value});
</script>
<template>
<section class="panel missions">
<header class="mission-head mission-panel-head"><h2>任务与成就 · {{level}}</h2><button class="quiet" :disabled="busy" @click="load">刷新任务</button></header>
<p v-if="error" role="alert" class="note">{{error}}</p><button v-if="pending" :disabled="busy" class="quiet" @click="retry">重试领取</button>
<template v-if="board">
<div class="metrics"><div><small>学习成就积分</small><strong>{{board.points.learning}}</strong></div><div><small>生活成就积分</small><strong>{{board.points.world}}</strong></div><div><small>待领取奖励</small><strong>{{ready}}</strong></div></div>
<div class="tabs"><button v-for="t in tabs" :key="t.id" class="quiet" :class="{selected:tab===t.id}" :aria-pressed="tab===t.id" @click="tab=t.id">{{t.title}}</button></div>
<div class="mission-meta">
<p class="note">{{tab==='daily'?board.date+' · 今日完成 '+completed+'/'+visible.length:tab==='world'?'模拟 Day '+board.day:tab==='history'?'奖励领取历史':'长期累积进度'}}</p>
<details class="mission-rules"><summary>任务规则</summary><p class="note">真实学习与虚拟生活分开积累奖励。{{tab==='daily'?'今日按 UTC+8 真实学习日计算。':''}}{{board.notice}}</p></details>
</div>
<div v-if="tab!=='history'" class="mission-grid"><article v-for="m in visible" :key="m.id" class="mission-card"><div class="mission-head mission-card-head"><strong>{{m.title}}</strong><small class="mission-status">{{labels[m.status]}}</small></div><div class="mission-description"><p class="note">{{m.description}}</p><p v-if="m.after&&m.status==='locked'" class="note">前置：{{board.items.find(x=>x.id===m.after)?.title}}</p></div><div class="mission-progress"><progress :aria-label="m.title+'进度'" :value="Math.min(m.current,m.target)" :max="m.target"/><div class="mission-head mission-card-footer"><small>{{Math.min(m.current,m.target)}} / {{m.target}} · {{m.period==='sim-day'?'模拟日':m.period==='daily'?'今日':'长期'}}</small><button class="quiet" :disabled="m.status!=='ready'||busy||!!pending" @click="claim(m)">{{m.status==='claimed'?'已领取':'领取 '+m.points+' 积分'}}</button></div></div></article></div>
<div v-else><article v-for="r in board.recent" :key="r.missionId+'|'+r.period" class="reward"><strong>{{board.items.find(m=>m.id===r.missionId)?.title||r.missionId}}</strong><small>{{r.period}} · {{r.category==='learning'?'学习':'生活'}} · +{{r.points}} 积分</small><small>{{new Date(r.claimedAt).toLocaleString('zh-CN',{timeZone:'Asia/Singapore',hour12:false})}}</small></article><p v-if="!board.recent.length" class="note">暂无奖励记录。</p></div>
</template><LoadingSkeleton v-else-if="busy" layout="list" label="正在读取任务" />
</section>
</template>
<style scoped>
.missions{min-width:0;container:mission-layout / inline-size}
.mission-head,.tabs{display:flex;align-items:center;justify-content:space-between;gap:8px;flex-wrap:wrap}
.mission-panel-head{margin:0 0 14px}
.tabs{justify-content:flex-start;margin:12px 0 0}
.metrics,.mission-grid{display:grid;grid-template-columns:repeat(3,minmax(0,1fr));gap:12px;margin:0}
.metrics>div,.mission-card,.reward{border:1px solid #e3e7ee;border-radius:10px;padding:12px 14px;min-width:0}
.metrics strong{display:block;font-size:24px;margin-top:4px;line-height:1.25;font-variant-numeric:tabular-nums}
.note,small{font-size:13px;color:#59677a;line-height:1.5}
.mission-meta{display:flex;align-items:flex-start;justify-content:space-between;gap:8px 16px;flex-wrap:wrap;border-top:1px solid #edf0f3;margin:14px 0 12px;padding-top:10px}
.mission-meta .note{margin:0}
.mission-rules{max-width:100%;font-size:13px;color:#59677a}
.mission-rules summary{cursor:pointer;text-align:right}
.mission-rules[open]{flex-basis:100%}
.mission-rules[open] .note{margin-top:8px}
.mission-grid{grid-auto-rows:1fr}
.mission-card{display:flex;flex-direction:column;gap:10px}
.mission-card-head{align-items:flex-start;flex-wrap:nowrap}
.mission-card-head strong{min-width:0;overflow-wrap:anywhere}
.mission-status{flex-shrink:0;max-width:45%;text-align:right}
.mission-description{flex:1}
.mission-description .note{margin:0 0 4px;overflow-wrap:anywhere}
.mission-progress{display:grid;gap:8px;margin-top:auto}
.mission-progress progress{display:block;width:100%;height:8px;accent-color:#5268d8}
.mission-card-footer{min-height:38px}
.mission-card-footer small{font-variant-numeric:tabular-nums}
.mission-card-footer button{font-size:13px;min-height:36px;padding:8px 10px;white-space:nowrap}
.selected{outline:2px solid #6276c7;outline-offset:-2px}
.reward{display:flex;gap:8px;justify-content:space-between;flex-wrap:wrap;margin:8px 0}
@container mission-layout (max-width:699px){.mission-grid{grid-template-columns:repeat(2,minmax(0,1fr))}}
@container mission-layout (max-width:439px){.mission-grid{grid-template-columns:1fr;grid-auto-rows:auto}.metrics{gap:6px}.metrics>div{padding:9px 7px}.metrics small{font-size:12px}.metrics strong{font-size:20px}}
@media(max-width:520px){.missions{padding:14px}}
</style>
