<script setup lang="ts">
import { computed,onMounted,onUnmounted,ref,watch } from 'vue';
type Level='A2'|'B1'|'B2';
type Mission={id:string;title:string;description:string;category:'learning'|'world';period:'daily'|'lifetime'|'sim-day';periodKey:string;current:number;target:number;points:number;after?:string;status:'claimed'|'locked'|'ready'|'in-progress'};
type Board={date:string;day:number;items:Mission[];points:{learning:number;world:number};recent:{missionId:string;period:string;points:number;category:string;claimedAt:string}[];notice:string};
const props=defineProps<{level:Level}>();
const board=ref<Board|null>(null),busy=ref(false),error=ref(''),tab=ref<'daily'|'lifetime'|'world'|'history'>('daily'),pending=ref<{id:string;missionId:string;period:string}|null>(null);
let epoch=0;
const visible=computed(()=>board.value?.items.filter(m=>tab.value==='world'?m.category==='world':tab.value==='daily'?m.period==='daily':m.category==='learning'&&m.period==='lifetime')||[]);
const ready=computed(()=>board.value?.items.filter(m=>m.status==='ready').length??0);
const labels={'ready':'可领取','claimed':'已领取','locked':'前置任务待领取','in-progress':'进行中'};
const tabs=[{id:'daily',title:'今日学习'},{id:'lifetime',title:'长期学习'},{id:'world',title:'生活任务'},{id:'history',title:'奖励记录'}] as const;
async function request(body?:unknown):Promise<Board>{const r=await fetch('/api/story/missions'+(body?'/claim':'')+'?level='+props.level,body?{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify(body)}:{});const data=await r.json();if(!r.ok)throw Error(Array.isArray(data.message)?data.message.join('；'):data.message||'任务读取失败');return data}
async function load(){const e=++epoch;busy.value=true;error.value='';pending.value=null;try{const b=await request();if(e===epoch)board.value=b}catch(err){if(e===epoch)error.value=err instanceof Error?err.message:'读取失败'}finally{if(e===epoch)busy.value=false}}
async function submit(body:{id:string;missionId:string;period:string}){if(busy.value)return;const e=epoch;busy.value=true;error.value='';pending.value=body;try{const b=await request(body);if(e===epoch){board.value=b;pending.value=null}}catch(err){if(e===epoch)error.value=(err instanceof Error?err.message:'领取失败')+'。请重试同一请求，或刷新任务。'}finally{if(e===epoch)busy.value=false}}
function claim(m:Mission){if(m.status==='ready'&&!pending.value&&!busy.value)void submit({id:crypto.randomUUID(),missionId:m.id,period:m.periodKey})}
function retry(){if(pending.value)void submit(pending.value)}
watch(()=>props.level,()=>{board.value=null;tab.value='daily';void load()});onMounted(()=>void load());onUnmounted(()=>{epoch++});
function allowLeave(){if(busy.value)return false;return !(!!pending.value)||window.confirm('离开此练习？已经保存的记录会保留，当前未提交内容将丢失。')}
defineExpose({allowLeave});
</script>
<template>
<section class="panel missions">
<header class="mission-head"><div><h2>任务与成就 · {{level}}</h2><p class="note">真实学习与虚拟生活分开积累奖励。</p></div><button class="quiet" :disabled="busy" @click="load">刷新任务</button></header>
<p v-if="error" role="alert" class="note">{{error}}</p><button v-if="pending" :disabled="busy" class="quiet" @click="retry">重试领取</button>
<template v-if="board">
<div class="metrics"><div><small>学习成就积分</small><strong>{{board.points.learning}}</strong></div><div><small>生活成就积分</small><strong>{{board.points.world}}</strong></div><div><small>待领取奖励</small><strong>{{ready}}</strong></div></div>
<div class="tabs"><button v-for="t in tabs" :key="t.id" class="quiet" :class="{selected:tab===t.id}" :aria-pressed="tab===t.id" @click="tab=t.id">{{t.title}}</button></div>
<p class="note">{{tab==='daily'?board.date+' · UTC+8 真实学习日':tab==='world'?'模拟 Day '+board.day:'跨日累积进度'}} · {{board.notice}}</p>
<div v-if="tab!=='history'" class="mission-grid"><article v-for="m in visible" :key="m.id" class="mission-card"><div class="mission-head"><strong>{{m.title}}</strong><small>{{labels[m.status]}}</small></div><p class="note">{{m.description}}</p><p v-if="m.after&&m.status==='locked'" class="note">前置：{{board.items.find(x=>x.id===m.after)?.title}}</p><progress :value="Math.min(m.current,m.target)" :max="m.target"/><div class="mission-head"><small>{{Math.min(m.current,m.target)}} / {{m.target}} · {{m.period==='sim-day'?'模拟日':m.period==='daily'?'今日':'长期'}}</small><button class="quiet" :disabled="m.status!=='ready'||busy||!!pending" @click="claim(m)">{{m.status==='claimed'?'已领取':'领取 '+m.points+' 积分'}}</button></div></article></div>
<div v-else><article v-for="r in board.recent" :key="r.missionId+'|'+r.period" class="reward"><strong>{{board.items.find(m=>m.id===r.missionId)?.title||r.missionId}}</strong><small>{{r.period}} · {{r.category==='learning'?'学习':'生活'}} · +{{r.points}} 积分</small><small>{{new Date(r.claimedAt).toLocaleString('zh-CN',{timeZone:'Asia/Singapore',hour12:false})}}</small></article><p v-if="!board.recent.length" class="note">暂无奖励记录。</p></div>
</template><p v-else class="note">正在读取任务…</p>
</section>
</template>
<style scoped>
.mission-head,.tabs{display:flex;align-items:center;justify-content:space-between;gap:8px;flex-wrap:wrap}.tabs{justify-content:flex-start;margin:10px 0}.metrics,.mission-grid{display:grid;grid-template-columns:repeat(auto-fit,minmax(180px,1fr));gap:10px;margin:12px 0}.metrics>div,.mission-card,.reward{border:1px solid #99999940;border-radius:10px;padding:12px}.metrics strong{display:block;font-size:24px;margin-top:5px}.note,small{font-size:13px;opacity:.78;line-height:1.6}.mission-card progress{width:100%;margin:8px 0}.selected{outline:2px solid #6276c7;outline-offset:-2px}.reward{display:flex;gap:8px;justify-content:space-between;flex-wrap:wrap;margin:8px 0}
</style>
