<script setup lang="ts">
import { computed, ref } from 'vue';
const props=defineProps<{wordId:string;wordText:string;senseId:string;version:number;primary:string;archived:boolean}>();
type Example={id:string;text:string;sourceKind:string;sourceLabel:string|null;sourceLocation:string|null;sourceLevel:string|null};
const opened=ref(false),busy=ref(false),error=ref(''),draft=ref(''),rows=ref<Example[]>([]);
const base='/api/words/'+encodeURIComponent(props.wordId)+'/senses/'+encodeURIComponent(props.senseId)+'/examples';
const showPrimary=computed(()=>!!props.primary&&!rows.value.some(row=>row.text===props.primary));
async function request<T>(init?:RequestInit):Promise<T>{
 const res=await fetch(base,{...init,headers:{'Content-Type':'application/json'}});
 const body=await res.json().catch(()=>null);
 if(!res.ok)throw Error(Array.isArray(body?.message)?body.message.join('；'):body?.message||'请求失败');
 return body;
}
async function load(){if(busy.value)return;busy.value=true;error.value='';try{rows.value=await request<Example[]>()}catch(e){error.value=e instanceof Error?e.message:'读取失败'}finally{busy.value=false}}
function toggle(){opened.value=!opened.value;if(opened.value)void load()}
async function save(){
 if(busy.value||props.archived||!draft.value.trim())return;
 busy.value=true;error.value='';
 try{await request({method:'POST',body:JSON.stringify({example:draft.value,version:props.version,text:props.wordText})});draft.value='';rows.value=await request<Example[]>()}catch(e){error.value=e instanceof Error?e.message:'保存失败'}finally{busy.value=false}
}
</script>
<template>
 <div class="example-library">
  <button type="button" class="quiet" :aria-expanded="opened" :disabled="busy" @click="toggle">{{opened?'收起':'查看多语境例句'}}</button>
  <template v-if="opened">
   <p class="sub">辅助例句独立保存，现有主例句继续用于当前复习和客观题。</p>
   <p v-if="error" role="alert">{{error}}</p>
   <p v-if="busy" class="sub" role="status">正在读取或保存…</p>
   <article v-if="showPrimary"><span class="sub">当前主例句 · 原有记录</span><p>{{primary}}</p></article>
   <article v-for="row in rows" :key="row.id"><span class="sub">{{row.text===primary?'主例句 · ':''}}{{row.sourceKind==='story'?'故事':row.sourceKind==='reading'?'阅读收藏':row.sourceKind==='legacy'?'历史例句':'人工例句'}}<template v-if="row.sourceLabel"> · {{row.sourceLevel}} · {{row.sourceLabel}} · {{row.sourceLocation}}</template></span><p>{{row.text}}</p></article>
   <form v-if="!archived" @submit.prevent="save"><label>新增辅助例句<textarea v-model="draft" maxlength="4000" rows="2" :disabled="busy" required placeholder="包含一次完整目标词原形的例句"></textarea></label><button type="submit" :disabled="busy||!draft.trim()">保存辅助例句</button></form>
  </template>
 </div>
</template>
<style scoped>
.example-library{margin:8px 0;overflow-wrap:anywhere}.example-library article{border-top:1px solid #8884;padding:8px 0}.example-library form{display:grid;gap:6px}.example-library label{display:grid;gap:4px}.example-library textarea{width:100%;box-sizing:border-box}
</style>
