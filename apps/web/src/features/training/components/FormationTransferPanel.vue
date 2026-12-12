<script setup lang="ts">
import {computed,onMounted,onUnmounted,ref} from 'vue';
type Kind='all'|'prefix'|'suffix';
type Mode='first'|'review';
type Stats={kind:Kind;available:number;unlocked:number;total:number;first:{issued:number;answered:number;correct:number};review:{issued:number;answered:number;correct:number}};
type Question={id:string;firstExposure:boolean;kind:string;base:string;part:string;prompt:string;hint:string;issuedAt:string};
type Feedback={id:string;correct:boolean;response:string;expected:string;note:string;example:string;translation:string;firstExposure:boolean};
const emit=defineEmits<{back:[]}>();
const kind=ref<Kind>('all'),mode=ref<Mode>('first'),stats=ref<Stats[]>([]),question=ref<Question|null>(null),feedback=ref<Feedback|null>(null),input=ref(''),pending=ref<string|null>(null),busy=ref(false),loading=ref(true),error=ref(''),notice=ref('');
const parts:Record<string,string>={noun:'名词',verb:'动词',adjective:'形容词',adverb:'副词'};
const currentStats=computed(()=>stats.value.find(x=>x.kind===kind.value));
let active=true;
async function api<T>(path:string,body?:unknown):Promise<T>{
 const r=await fetch('/api/word-formation/transfer'+path,body===undefined?{}:{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify(body)});
 const d=await r.json();if(!r.ok)throw Error(Array.isArray(d.message)?d.message.join('；'):d.message||'请求失败');return d;
}
async function refresh(){try{const rows=await api<Stats[]>('/stats');if(active)stats.value=rows}catch{if(active)notice.value='统计暂时无法读取。'}finally{if(active)loading.value=false}}
async function next(){
 if(busy.value||question.value&&!feedback.value)return;
 busy.value=true;error.value='';notice.value='';
 try{
  const data=await api<{question:Question|null;resumed:boolean}>('/next',{kind:kind.value,mode:mode.value});if(!active)return;
  question.value=data.question;feedback.value=null;input.value='';pending.value=null;
  if(!data.question)notice.value=mode.value==='first'?'暂无未发放的迁移题。请先完成对应构词专项题。':'先完成至少一道首次迁移题。';
  else if(data.resumed)notice.value='恢复此前已发放、尚未提交的题目。';
  await refresh();
 }catch(e){if(active)error.value=e instanceof Error?e.message:'读取失败'}finally{if(active)busy.value=false}
}
async function submit(blank=false){
 if(!question.value||feedback.value||busy.value)return;
 const response=pending.value??(blank?'':input.value.trim());if(pending.value===null&&!blank&&!response)return;
 pending.value=response;busy.value=true;error.value='';
 try{const data=await api<Feedback>('/answers',{id:question.value.id,response});if(active){feedback.value=data;pending.value=null;await refresh()}}
 catch(e){if(active)error.value='提交失败，请重试同一答案：'+(e instanceof Error?e.message:'请求失败')}finally{if(active)busy.value=false}
}
function reset(){if(busy.value)return;if(question.value&&!feedback.value&&!window.confirm('返回后可以恢复这道已发放的题目，继续？'))return;question.value=null;feedback.value=null;input.value='';pending.value=null;error.value='';notice.value=''}
function hasUnsavedWork(){return busy.value||!!(question.value&&!feedback.value&&(input.value.trim()||pending.value!==null))}
function allowLeave(){return !busy.value&&(!hasUnsavedWork()||window.confirm('离开本题？题目可以恢复，尚未提交的输入将丢失。'))}
function back(){if(allowLeave())emit('back')}
defineExpose({hasUnsavedWork,allowLeave});
onMounted(()=>void refresh());onUnmounted(()=>active=false);
</script>
<template>
<section class="transfer" aria-label="构词迁移测试">
 <div class="section-title"><div><h2>构词规律迁移</h2><p class="sub">在新词和新句子中主动拼写派生词。</p></div><button type="button" class="quiet" :disabled="busy" @click="back">返回构词法</button></div>
 <p class="sub">每种构词规律至少有一次正确专项答题才开放对应迁移题。首次发放即记录；未答可恢复，首次成绩与重复回练分开统计。首次仅指本站迁移题的首次发放，学习者可能已认识该词。</p>
 <p v-if="error" class="error" role="alert">{{error}}</p><p v-if="notice" class="sub" role="status">{{notice}}</p>
 <div class="row controls"><label>类别 <select v-model="kind" :disabled="busy||!!question"><option value="all">全部</option><option value="prefix">前缀</option><option value="suffix">后缀</option></select></label><label>模式 <select v-model="mode" :disabled="busy||!!question"><option value="first">首次迁移</option><option value="review">重复回练</option></select></label></div>
 <div v-if="currentStats" class="transfer-stats"><article><small>已解锁规律</small><strong>{{currentStats.unlocked}} / {{currentStats.total}}</strong><span class="sub">{{currentStats.available}} 道尚未发放</span></article><article><small>首次迁移</small><strong>{{currentStats.first.correct}} / {{currentStats.first.answered}} 正确</strong><span class="sub">{{currentStats.first.issued-currentStats.first.answered}} 道未答</span></article><article><small>重复回练</small><strong>{{currentStats.review.correct}} / {{currentStats.review.answered}} 正确</strong><span class="sub">{{currentStats.review.issued-currentStats.review.answered}} 道未答</span></article></div>
 <div v-if="!question" class="row controls"><button type="button" :disabled="busy||loading" @click="next">开始 / 恢复{{mode==='first'?'首次迁移':'重复回练'}}</button><button type="button" class="quiet" :disabled="busy||loading" @click="refresh">刷新统计</button></div>
 <article v-else class="transfer-question"><p class="sub">{{question.firstExposure?'首次发放题':'重复回练题'}} · 词基 {{question.base}} · 目标词性 {{parts[question.part]||question.part}}</p><h3 lang="en">{{question.prompt}}</h3><p>语义提示：{{question.hint}}</p>
  <form v-if="!feedback" @submit.prevent="submit()"><label>填写完整派生词<input v-model="input" maxlength="100" autocomplete="off" autocapitalize="off" spellcheck="false" :disabled="busy||pending!==null" placeholder="输入英文单词"></label><div class="row controls"><button type="submit" :disabled="busy||pending!==null||!input.trim()">提交答案</button><button v-if="pending===null" type="button" class="quiet" :disabled="busy" @click="submit(true)">不会，查看解析</button><button v-else type="button" :disabled="busy" @click="submit()">重试提交</button></div></form>
  <div v-else role="status"><strong>{{feedback.correct?'回答正确':'正确答案：'+feedback.expected}}</strong><p v-if="!feedback.correct" class="sub">你的答案：{{feedback.response||'未填写'}}</p><p>{{feedback.note}}</p><p lang="en">{{feedback.example}}</p><p>{{feedback.translation}}</p><div class="row controls"><button type="button" :disabled="busy" @click="next">下一题</button><button type="button" class="quiet" :disabled="busy" @click="reset">结束本轮</button></div></div>
  <button v-if="!feedback" type="button" class="quiet" :disabled="busy" @click="reset">暂时离开此题</button>
 </article>
 <p class="sub">拼写忽略大小写和首尾空白；成绩仅反映此处指定语境中的派生词输出，独立于星级、FSRS 与 IELTS。</p>
</section>
</template>
<style scoped>
.transfer{min-width:0}.controls{flex-wrap:wrap;align-items:center;gap:8px;margin:10px 0}.transfer-stats{display:grid;grid-template-columns:repeat(auto-fit,minmax(145px,1fr));gap:8px;margin:12px 0}.transfer-stats article,.transfer-question{border:1px solid #8884;border-radius:8px;padding:14px;overflow-wrap:anywhere}.transfer-stats article{display:grid;gap:5px}.transfer-stats strong{font-size:1.1rem}.transfer-question input{display:block;width:100%;box-sizing:border-box;margin:6px 0}.error{color:#b42318}
</style>
