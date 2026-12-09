<script setup lang="ts">
import {ref} from 'vue';
const props=defineProps<{bankId?:string}>();
type Task={id:string;title:string;level:string;prompt:string;targets:{phrase:string;meaning:string}[]};
type Evidence={phrase:string;hit:boolean};
type Result={response:string;evidence:Evidence[];examples:{phrase:string;example:string}[]};
type Entry={id:string;title:string;level:string;prompt:string;response:string;evidence:Evidence[];answeredAt:string};
const opened=ref(false),level=ref(''),task=ref<Task|null>(null),result=ref<Result|null>(null),entries=ref<Entry[]>([]),historyOpen=ref(false),answer=ref(''),pending=ref(''),busy=ref(false),error=ref(''),empty=ref(false);
const base='/api/practice/collocation-composition';
async function request<T>(path:string,data?:unknown):Promise<T>{
 const r=await fetch(base+path,data===undefined?undefined:{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify(data)});
 const body=await r.json().catch(()=>null);if(!r.ok)throw Error(Array.isArray(body?.message)?body.message.join('；'):body?.message||'请求失败');return body;
}
async function run(fn:()=>Promise<void>){if(busy.value)return;busy.value=true;error.value='';try{await fn()}catch(e){error.value=e instanceof Error?e.message:'操作失败'}finally{busy.value=false}}
function start(){void run(async()=>{
 const r=await request<{item:Task|null}>('',{...(props.bankId?{bankId:props.bankId}:{}),...(level.value?{level:level.value}:{})});
 task.value=r.item;result.value=null;answer.value='';pending.value='';empty.value=!r.item;
})}
function submit(){void run(async()=>{if(!task.value||!answer.value.trim()||result.value)return;pending.value ||= answer.value.trim();result.value=await request<Result>('/'+encodeURIComponent(task.value.id)+'/answer',{response:pending.value});pending.value='';historyOpen.value=false})}
function closeTask(){if(!busy.value&&(!task.value||result.value||window.confirm('退出未提交的表达任务？'))){task.value=null;result.value=null;pending.value='';answer.value=''}}
function loadHistory(){void run(async()=>{const params=new URLSearchParams(props.bankId?{bankId:props.bankId}:{});entries.value=(await request<{items:Entry[]}>('/history?'+params)).items;historyOpen.value=true})}
</script>
<template>
 <section class="composition">
  <button type="button" class="quiet" :aria-expanded="opened" :disabled="busy" @click="opened=!opened">{{opened?'收起综合表达':'多词块综合表达'}}</button>
  <template v-if="opened">
   <p class="sub">使用同一课程主题下已收藏且含义一致的 2–3 个词块，完成一段英文表达。可口头准备后记录文字；系统保存原文与目标词块原形命中，语法、逻辑、发音及雅思分数需独立评估。</p>
   <template v-if="!task"><label>难度 <select v-model="level" :disabled="busy"><option value="">全部（优先 A2–B2）</option><option v-for="l in ['A1','A2','B1','B2','C1','C2']" :key="l">{{l}}</option></select></label> <button type="button" :disabled="busy" @click="start">开始综合表达</button><p v-if="empty" class="sub">暂无符合条件的主题。请先收藏同主题至少两个课程参考词块及其对应含义，或扩大难度范围。</p></template>
   <template v-else>
    <div class="row"><strong>{{task.title}} · {{task.level}}</strong><button type="button" class="quiet" :disabled="busy" @click="closeTask">返回</button></div>
    <p>{{task.prompt}}</p><p class="sub">尽量用到以下目标词块，写成连贯的一段话。</p>
    <div v-for="t in task.targets" :key="t.phrase"><strong>{{t.phrase}}</strong> · {{t.meaning}}</div>
    <form v-if="!result" class="composition-form" @submit.prevent="submit"><textarea v-model="answer" rows="6" maxlength="4000" aria-label="综合英文表达" placeholder="Write a short connected response..." :disabled="busy||!!pending"/><button :disabled="busy||!answer.trim()">{{pending?'重试原文':'提交表达'}}</button></form>
    <template v-else><p class="sub">已保存 · 命中 {{result.evidence.filter(e=>e.hit).length}} / {{result.evidence.length}} 个目标词块</p><p class="composition-text">{{result.response}}</p><div v-for="e in result.evidence" :key="e.phrase">{{e.phrase}} · {{e.hit?'检测到原形':'未检测到原形'}}</div><details><summary>课程参考例句</summary><p v-for="e in result.examples" :key="e.phrase">{{e.example}}</p></details><button type="button" :disabled="busy" @click="start">下一主题</button></template>
   </template>
   <button type="button" class="quiet" :disabled="busy" @click="loadHistory">最近 10 条表达历史</button>
   <template v-if="historyOpen"><p v-if="!entries.length" class="sub">暂无记录</p><details v-for="e in entries" :key="e.id"><summary>{{e.title}} · {{e.level}} · {{new Date(e.answeredAt).toLocaleString()}}</summary><p>{{e.prompt}}</p><p class="composition-text">{{e.response}}</p><p v-for="hit in e.evidence" :key="hit.phrase">{{hit.phrase}} · {{hit.hit?'命中':'未命中'}}</p></details></template>
   <p v-if="error" role="alert">{{error}}</p><p v-if="busy" class="sub" role="status">正在处理…</p>
  </template>
 </section>
</template>
<style scoped>
.composition{border-top:1px solid #8884;margin:14px 0;padding-top:12px;overflow-wrap:anywhere}.composition-form{display:grid;gap:8px;margin:10px 0}.composition-form textarea{width:100%;box-sizing:border-box;resize:vertical;color:inherit;background:var(--surface,#fff);border:1px solid #8886;border-radius:8px;padding:10px}.composition-text{white-space:pre-wrap}
</style>
