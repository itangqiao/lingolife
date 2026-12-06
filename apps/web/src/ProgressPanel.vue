<script setup lang="ts">
import { computed, onMounted, ref } from 'vue';
type Word={id:string;mastery:string};
type Stats={completed:number;correct:number;schedules:{reviews:number}[]};
type Day={date:string;practice:number;review:number};
type Activity={days:Day[];chats:number;legacyChats:number;historyRestored:boolean};
const words=ref<Word[]>([]),stats=ref<Stats>({completed:0,correct:0,schedules:[]}),activity=ref<Activity|null>(null),choices=ref(0),error=ref(''),busy=ref(false);
const groups=computed(()=>[{key:'NEW',label:'½ 星 · 生词'},{key:'PASSIVE',label:'1 星 · 能理解'},{key:'LEARNING',label:'2 星 · 正在运用'},{key:'ACTIVE',label:'3 星 · 能主动使用'}].map(g=>({...g,count:words.value.filter(w=>w.mastery===g.key).length})));
const days=computed(()=>activity.value?.days??[]);
const max=computed(()=>Math.max(1,...days.value.map(d=>d.practice+d.review)));
const weeklyTotal=computed(()=>days.value.reduce((n,d)=>n+d.practice+d.review,0));
function dayLabel(date:string){return date.slice(5).replace('-', '/')}
async function get<T>(path:string):Promise<T>{const r=await fetch('/api'+path);if(!r.ok)throw Error('服务暂不可用，请确认数据库已升级');return r.json()}
async function refresh(){if(busy.value)return;busy.value=true;error.value='';try{const zone=Intl.DateTimeFormat().resolvedOptions().timeZone||'UTC';const [w,s,a,j]=await Promise.all([get<Word[]>('/words'),get<Stats>('/practice'),get<Activity>('/activity?timeZone='+encodeURIComponent(zone)),get<{choices:number}>('/journey')]);words.value=w;stats.value=s;activity.value=a;choices.value=j.choices}catch(e){error.value=(e as Error).message}finally{busy.value=false}}
onMounted(refresh);
</script>
<template>
<main class="progress-page">
<header><div><h1>学习进度</h1><p>用持续积累的记录观察进步。</p></div><button class="quiet" :disabled="busy" @click="refresh">刷新记录</button></header>
<p v-if="error" class="notice error" role="alert">{{error}}</p>
<section v-if="activity" class="panel"><h2>学习记录</h2><div class="metrics"><span>词汇 <b>{{words.length}}</b></span><span>复习 <b>{{stats.schedules.reduce((n,s)=>n+s.reviews,0)}}</b></span><span>真实对话轮次 <b>{{activity.chats}}</b></span><span>剧情选择 <b>{{choices}}</b></span></div><p class="sub">练习答题 {{stats.completed}} 次，答对 {{stats.correct}} 次。<span v-if="activity.legacyChats">旧原型模拟对话 {{activity.legacyChats}} 次。</span></p></section>
<section class="panel"><div class="section-title"><h2>近七天学习活动</h2><span v-if="activity">累计 {{weeklyTotal}} 次</span></div>
<p v-if="busy&&!activity" class="sub">正在读取学习记录…</p>
<div v-else-if="activity" class="week">
<div v-for="day in days" :key="day.date" class="day">
  <span class="sub">{{day.practice+day.review}}</span>
  <div class="bar-space"><div class="stack" :class="{emptybar:!day.practice&&!day.review}" :style="{height:Math.max(3,((day.practice+day.review)/max)*100)+'%'}" :title="day.date+'：练习 '+day.practice+' 次，复习 '+day.review+' 次'" :aria-label="day.date+'：练习 '+day.practice+' 次，复习 '+day.review+' 次'" role="img"><i :style="{flex:day.practice}" class="practice"></i><i :style="{flex:day.review}" class="review"></i></div></div>
  <span class="sub">{{dayLabel(day.date)}}</span>
</div></div>
<p v-if="activity" class="sub legend"><span><i class="practice"></i>练习题</span><span><i class="review"></i>复习卡</span></p>
<p class="sub">按浏览器本地日期统计实际提交记录；每道题只计一次。<span v-if="activity?.historyRestored">已包含所选原型备份中的历史每日汇总（沿用原记录日期）。</span></p>
</section>
<section v-if="activity" class="panel"><h2>词汇掌握情况</h2><div v-for="g in groups" :key="g.key" class="group"><div class="row"><strong>{{g.label}}</strong><span>{{g.count}} 个</span></div><progress :value="g.count" :max="Math.max(words.length,1)" :aria-label="g.label"></progress></div></section>
<section class="panel"><div class="section-title"><h2>数据备份</h2><a class="prototype-link" href="/api/backup/export" download>导出数据库 JSON</a></div><p class="sub">导出词库、阅读材料、练习记录、复习计划、剧情、个人造句、对话历史和原始备份。文件包含个人学习内容，请妥善保管。新版 JSON 目前用于保留完整快照，恢复功能尚未实现；正式恢复仍请保留 PostgreSQL 备份。</p></section>
</main>
</template>
<style scoped>
.progress-page{align-self:flex-start}.group{margin-top:18px}.group .row{justify-content:space-between}.group progress{width:100%;height:10px;accent-color:#5b6ee1}.metrics{flex-wrap:wrap;margin-bottom:18px}.week{display:grid;grid-template-columns:repeat(7,minmax(0,1fr));gap:8px}.day{min-width:0;display:flex;flex-direction:column;align-items:center;gap:4px}.bar-space{height:110px;width:100%;display:flex;align-items:flex-end;justify-content:center}.stack{display:flex;flex-direction:column-reverse;width:min(28px,75%);border-radius:5px;overflow:hidden}.stack i{min-height:0}.stack.emptybar{background:#e7e9ef}.practice{background:#6677d2}.review{background:#25866b}.legend{display:flex;gap:16px;flex-wrap:wrap;margin-top:14px}.legend span{display:inline-flex;align-items:center;gap:5px}.legend i{display:inline-block;width:10px;height:10px;border-radius:2px}
</style>
