<script setup lang="ts">
import { computed, onMounted, ref } from 'vue';
type Word={id:string;mastery:string};
type Stats={completed:number;correct:number;schedules:{reviews:number}[]};
const words=ref<Word[]>([]),stats=ref<Stats>({completed:0,correct:0,schedules:[]}),chats=ref(0),choices=ref(0),error=ref('');
const groups=computed(()=>[{key:'NEW',label:'½ 星 · 生词'},{key:'PASSIVE',label:'1 星 · 能理解'},{key:'LEARNING',label:'2 星 · 正在运用'},{key:'ACTIVE',label:'3 星 · 能主动使用'}].map(g=>({...g,count:words.value.filter(w=>w.mastery===g.key).length})));
async function get(path:string){const r=await fetch('/api'+path);if(!r.ok)throw Error('服务暂不可用');return r.json()}
onMounted(async()=>{try{const [w,s,c,j]=await Promise.all([get('/words'),get('/practice'),get('/chat/sessions'),get('/journey')]);words.value=w;stats.value=s;chats.value=c.reduce((n:number,x:{messages:{role:string}[]})=>n+x.messages.filter(m=>m.role==='user').length,0);choices.value=j.choices}catch(e){error.value=(e as Error).message}});
</script>
<template><main class="progress-page"><header><div><h1>学习进度</h1><p>用持续积累的记录观察进步。</p></div></header><p v-if="error" class="notice error" role="alert">{{error}}</p><section class="panel"><h2>学习记录</h2><div class="metrics"><span>词汇 <b>{{words.length}}</b></span><span>复习 <b>{{stats.schedules.reduce((n,s)=>n+s.reviews,0)}}</b></span><span>对话 <b>{{chats}}</b></span><span>剧情选择 <b>{{choices}}</b></span></div><p class="sub">练习答题 {{stats.completed}} 次，答对 {{stats.correct}} 次。</p></section><section class="panel"><h2>词汇掌握情况</h2><div v-for="g in groups" :key="g.key" class="group"><div class="row"><strong>{{g.label}}</strong><span>{{g.count}} 个</span></div><progress :value="g.count" :max="Math.max(words.length,1)" :aria-label="g.label"></progress></div></section></main></template>
<style scoped>.progress-page{align-self:flex-start}.group{margin-top:18px}.group .row{justify-content:space-between}.group progress{width:100%;height:10px;accent-color:#5b6ee1}.metrics{flex-wrap:wrap;margin-bottom:18px}</style>
