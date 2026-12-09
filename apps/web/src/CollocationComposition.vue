<script setup lang="ts">
import {ref} from 'vue';
import CollocationCompositionFeedback from './CollocationCompositionFeedback.vue';
const props=defineProps<{bankId?:string}>();
type Mode='general'|'speaking-p1'|'speaking-p2'|'speaking-p3'|'writing-t2';
const modes:Record<Mode,string>={general:'综合表达','speaking-p1':'IELTS 口语 Part 1','speaking-p2':'IELTS 口语 Part 2','speaking-p3':'IELTS 口语 Part 3','writing-t2':'IELTS 写作 Task 2 段落'};
type Support='full'|'meaning'|'independent';
const supports:Record<Support,string>={full:'完整词块',meaning:'中文提示',independent:'独立回答'};
type Task={id:string;support:Support;title:string;level:string;mode:Mode;guidance:string[];prompt:string;targets:{phrase?:string;meaning:string}[]};
type Evidence={phrase:string;hit:boolean};
type Result={response:string;evidence:Evidence[];examples:{phrase:string;meaning:string;example:string}[]};
type Entry={id:string;support:Support;title:string;level:string;mode:Mode;guidance:string[];prompt:string;response:string;evidence:Evidence[];answeredAt:string};
const opened=ref(false),level=ref(''),mode=ref<Mode>('general'),support=ref<Support>('full'),task=ref<Task|null>(null),result=ref<Result|null>(null),entries=ref<Entry[]>([]),historyOpen=ref(false),answer=ref(''),pending=ref(''),busy=ref(false),error=ref(''),empty=ref(false);
const base='/api/practice/collocation-composition';
async function request<T>(path:string,data?:unknown):Promise<T>{
 const r=await fetch(base+path,data===undefined?undefined:{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify(data)});
 const body=await r.json().catch(()=>null);if(!r.ok)throw Error(Array.isArray(body?.message)?body.message.join('；'):body?.message||'请求失败');return body;
}
async function run(fn:()=>Promise<void>){if(busy.value)return;busy.value=true;error.value='';try{await fn()}catch(e){error.value=e instanceof Error?e.message:'操作失败'}finally{busy.value=false}}
function start(){void run(async()=>{
 const r=await request<{item:Task|null}>('',{mode:mode.value,support:support.value,...(props.bankId?{bankId:props.bankId}:{}),...(level.value?{level:level.value}:{})});
 task.value=r.item;result.value=null;historyOpen.value=false;entries.value=[];answer.value='';pending.value='';empty.value=!r.item;
})}
function submit(){void run(async()=>{if(!task.value||!answer.value.trim()||result.value)return;pending.value ||= answer.value.trim();result.value=await request<Result>('/'+encodeURIComponent(task.value.id)+'/answer',{response:pending.value});pending.value='';historyOpen.value=false})}
function closeTask(){if(!busy.value&&(!task.value||result.value||window.confirm('退出未提交的表达任务？'))){task.value=null;result.value=null;pending.value='';answer.value=''}}
function loadHistory(){void run(async()=>{const params=new URLSearchParams({mode:mode.value,support:support.value,...(props.bankId?{bankId:props.bankId}:{})});entries.value=(await request<{items:Entry[]}>('/history?'+params)).items;historyOpen.value=true})}
</script>
<template>
 <section class="composition">
  <button type="button" class="quiet" :aria-expanded="opened" :disabled="busy" @click="opened=!opened">{{opened?'收起综合表达':'多词块综合表达'}}</button>
  <template v-if="opened">
   <p class="sub">使用同一课程主题下已收藏且含义一致的 2–3 个词块，完成一段英文表达。可口头准备后记录文字；系统保存原文与目标词块原形命中，语法、逻辑、发音及雅思分数需独立评估。</p>
   <template v-if="!task"><label>训练类型 <select v-model="mode" :disabled="busy" @change="historyOpen=false;empty=false"><option v-for="(label,key) in modes" :key="key" :value="key">{{label}}</option></select></label> <label>提示等级 <select v-model="support" :disabled="busy" @change="historyOpen=false;empty=false"><option v-for="(label,key) in supports" :key="key" :value="key">{{label}}</option></select></label> <label>难度 <select v-model="level" :disabled="busy"><option value="">全部（优先 A2–B2）</option><option v-for="l in ['A1','A2','B1','B2','C1','C2']" :key="l">{{l}}</option></select></label> <p class="sub">{{support==='full'?'显示英文词块与中文含义，练习组织表达。':support==='meaning'?'仅显示中文词块提示，回忆合适的英文表达。':'仅显示任务题面，不额外提供目标词块及组织提示。提交后查看命中。'}} 可按需要切换；各等级历史独立。</p><button type="button" :disabled="busy" @click="start">开始综合表达</button><p v-if="empty" class="sub">暂无符合当前类型与难度的主题。请收藏适合该任务的同主题课程参考词块（至少两个），或扩大难度范围。</p></template>
   <template v-else>
    <div class="row"><strong>{{modes[task.mode]}} · {{task.title}} · {{task.level}} · {{supports[task.support]}}</strong><button type="button" class="quiet" :disabled="busy" @click="closeTask">返回</button></div>
    <p>{{task.prompt}}</p><div v-if="task.mode!=='general'" class="exam-guide"><p class="sub">自编 IELTS 风格分项练习 · {{task.mode==='speaking-p1'?'建议 2–4 句':task.mode==='speaking-p2'?'建议先准备要点，再口头表达约 1–2 分钟':task.mode==='speaking-p3'?'建议给出观点、理由与例子':'建议一个论证段落，约 60–100 词'}}；初级等级可缩短。口语以文字稿记录，不测发音。</p><ul><li v-for="g in task.guidance" :key="g">{{g}}</li></ul></div><template v-if="!result"><p v-if="task.support==='independent'" class="sub">独立回答：根据题面自然表达，目标词块在提交后揭晓。可以使用其他合理表达。</p><p v-else class="sub">{{task.support==='meaning'?'尝试回忆与以下中文提示对应的英文词块。':'在语义合适时使用以下目标词块，保持表达连贯。'}}</p>
    <div v-for="(t,i) in task.targets" :key="i"><strong v-if="t.phrase">{{t.phrase}} · </strong>{{t.meaning}}</div></template>
    <form v-if="!result" class="composition-form" @submit.prevent="submit"><textarea v-model="answer" rows="6" maxlength="4000" aria-label="综合英文表达" placeholder="Write a short connected response..." :disabled="busy||!!pending"/><button :disabled="busy||!answer.trim()">{{pending?'重试原文':'提交表达'}}</button></form>
    <template v-else><p class="sub">已保存 · {{supports[task.support]}} · 原形命中 {{result.evidence.filter(e=>e.hit).length}} / {{result.evidence.length}} 个目标词块</p><p class="composition-text">{{result.response}}</p><div v-for="e in result.evidence" :key="e.phrase">{{e.phrase}} · {{e.hit?'检测到原形':'未检测到原形'}}</div><details><summary>课程参考例句</summary><div v-for="e in result.examples" :key="e.phrase"><strong>{{e.phrase}} · {{e.meaning}}</strong><p>{{e.example}}</p></div></details><CollocationCompositionFeedback :key="task.id" :composition-id="task.id" /><button type="button" :disabled="busy" @click="start">下一主题</button></template>
   </template>
   <button v-if="!task||result" type="button" class="quiet" :disabled="busy" @click="loadHistory">当前类型与提示等级最近 10 条历史</button>
   <template v-if="historyOpen"><p v-if="!entries.length" class="sub">暂无记录</p><details v-for="e in entries" :key="e.id"><summary>{{modes[e.mode]}} · {{supports[e.support]}} · {{e.title}} · {{e.level}} · {{new Date(e.answeredAt).toLocaleString()}}</summary><p>{{e.prompt}}</p><p class="composition-text">{{e.response}}</p><p v-for="hit in e.evidence" :key="hit.phrase">{{hit.phrase}} · {{hit.hit?'命中':'未命中'}}</p><CollocationCompositionFeedback :composition-id="e.id" /></details></template>
   <p v-if="error" role="alert">{{error}}</p><p v-if="busy" class="sub" role="status">正在处理…</p>
  </template>
 </section>
</template>
<style scoped>
.composition{border-top:1px solid #8884;margin:14px 0;padding-top:12px;overflow-wrap:anywhere}.composition-form{display:grid;gap:8px;margin:10px 0}.composition-form textarea{width:100%;box-sizing:border-box;resize:vertical;color:inherit;background:var(--surface,#fff);border:1px solid #8886;border-radius:8px;padding:10px}.composition-text{white-space:pre-wrap}
</style>
