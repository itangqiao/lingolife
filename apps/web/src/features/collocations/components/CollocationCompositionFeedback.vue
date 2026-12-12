<script setup lang="ts">
import { ref } from 'vue';
const props=defineProps<{compositionId:string}>();
type Feedback={dimensions:{dimension:string;comment:string;excerpt:string}[];targets:{phrase:string;status:string;excerpt:string;comment:string}[];nextStep:string;revision:string};
type Saved={provider:string;createdAt:string;feedback:Feedback};
const open=ref(false),busy=ref(false),ready=ref(false),error=ref(''),provider=ref<'api'|'codex'>('codex'),saved=ref<Saved|null>(null);
const dimensions:Record<string,string>={task:'任务完成',coherence:'连贯与组织',grammar:'语法',vocabulary:'词汇与表达'};
const statuses:Record<string,string>={appropriate:'模型判断用法合适','needs-review':'建议核对','not-used':'模型未发现使用',uncertain:'暂无法判断'};
const base='/api/practice/collocation-composition/'+encodeURIComponent(props.compositionId)+'/feedback';
async function request<T>(data?:unknown):Promise<T>{
 const r=await fetch(base,data===undefined?undefined:{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify(data)});
 const body=await r.json().catch(()=>null);if(!r.ok)throw Error(Array.isArray(body?.message)?body.message.join('；'):body?.message||'反馈请求失败');return body;
}
async function load(){
 if(busy.value)return;busy.value=true;error.value='';
 try{saved.value=(await request<{item:Saved|null}>()).item;ready.value=true}catch(e){error.value=e instanceof Error?e.message:'读取失败'}finally{busy.value=false}
}
function toggle(){open.value=!open.value;if(open.value)void load()}
async function review(){
 if(busy.value||!ready.value||saved.value)return;
 if(!window.confirm('将已提交文字稿、题目、等级、提示及目标词块和含义发送至所选模型服务？请确认无敏感信息，可能消耗模型额度。'))return;
 busy.value=true;error.value='';
 try{saved.value=await request<Saved>({provider:provider.value,consent:true})}catch(e){error.value=e instanceof Error?e.message:'模型反馈失败'}finally{busy.value=false}
}
</script>
<template>
 <section class="feedback-panel">
  <button type="button" class="quiet" :disabled="busy" :aria-expanded="open" @click="toggle">{{open?'收起表达反馈':'综合表达反馈'}}</button>
  <template v-if="open">
   <p class="sub">模型仅根据文字稿提出学习建议，无法评估发音或实际口语流利度，也不提供 IELTS 分数。原文和词面命中保持独立。</p>
   <p v-if="error" role="alert">{{error}} <button type="button" class="quiet" :disabled="busy" @click="load">重新读取</button></p>
   <p v-if="busy" role="status" class="sub">正在处理…</p>
   <template v-if="saved">
    <p class="sub">已保存建议 · {{saved.provider==='codex'?'Codex CLI':'第三方 API'}} · {{new Date(saved.createdAt).toLocaleString()}}</p>
    <div class="dimension-grid"><article v-for="d in saved.feedback.dimensions" :key="d.dimension"><strong>{{dimensions[d.dimension]}}</strong><p v-if="d.excerpt" class="quote">{{d.excerpt}}</p><p>{{d.comment}}</p></article></div>
    <h4>目标词块使用</h4>
    <article v-for="t in saved.feedback.targets" :key="t.phrase" class="term"><strong>{{t.phrase}}</strong><span class="sub"> · {{statuses[t.status]}}</span><p v-if="t.excerpt" class="quote">{{t.excerpt}}</p><p>{{t.comment}}</p></article>
    <h4>下一步练习</h4><p>{{saved.feedback.nextStep}}</p>
    <details><summary>参考修改稿</summary><p class="quote">{{saved.feedback.revision}}</p></details>
   </template>
   <template v-else-if="ready"><label>模型 <select v-model="provider" :disabled="busy"><option value="codex">Codex CLI</option><option value="api">已配置的第三方 API</option></select></label> <button type="button" :disabled="busy" @click="review">检查本次表达</button></template>
  </template>
 </section>
</template>
<style scoped>
.feedback-panel{border-top:1px solid #8884;margin:14px 0;padding-top:12px;overflow-wrap:anywhere}.dimension-grid{display:grid;grid-template-columns:repeat(auto-fit,minmax(min(100%,220px),1fr));gap:8px;margin:10px 0}.dimension-grid article{border:1px solid #8884;border-radius:8px;padding:10px;min-width:0}.term{border-top:1px solid #8884;padding:8px 0}.quote{white-space:pre-wrap}.feedback-panel select{max-width:100%}
</style>
