<script setup lang="ts">
import { ref,onMounted } from 'vue';
type Revision={quizId:string;response:string;targetHit:boolean;createdAt:string};
const props=defineProps<{quizId:string;original:string;initial?:Revision|null}>();
const emit=defineEmits<{saved:[Revision]}>();
const text=ref(props.original),saved=ref<Revision|null>(props.initial??null),busy=ref(false),error=ref(''),ready=ref(false),pending=ref('');
const base='/api/practice/collocation-quiz/'+encodeURIComponent(props.quizId)+'/revision';
async function request<T>(init?:RequestInit):Promise<T>{
 const r=await fetch(base,{...init,headers:{'Content-Type':'application/json'}});
 const data=await r.json().catch(()=>null);
 if(!r.ok)throw Error(Array.isArray(data?.message)?data.message.join('；'):data?.message||'改写请求失败');
 return data;
}
async function load(){
 if(busy.value)return;busy.value=true;error.value='';
 try{const result=await request<{item:Revision|null}>();saved.value=result.item;ready.value=true;pending.value=''}catch(e){error.value=e instanceof Error?e.message:'读取失败'}finally{busy.value=false}
}
async function save(){
 if(busy.value||!ready.value||saved.value||!text.value.trim())return;
 busy.value=true;error.value='';pending.value ||= text.value.trim();
 try{saved.value=await request<Revision>({method:'POST',body:JSON.stringify({response:pending.value})});pending.value='';emit('saved',saved.value)}catch(e){error.value=e instanceof Error?e.message:'保存失败'}finally{busy.value=false}
}
onMounted(load);
</script>
<template>
 <section class="revision-panel">
  <h4>二次改写</h4>
  <p class="sub">结合建议，自己修改原句。本次改写独立保存；词块命中仅表示原形出现，语法仍需核对。</p>
  <p v-if="error" role="alert">{{error}} <button type="button" class="quiet" :disabled="busy" @click="load">重新读取</button></p>
  <p v-if="busy" role="status" class="sub">正在处理…</p>
  <template v-if="saved"><p class="sub">已保存 · {{new Date(saved.createdAt).toLocaleString()}}</p><p class="revision-text">{{saved.response}}</p><p class="sub">{{saved.targetHit?'检测到目标词块及额外英文词':'未检测到完整原形及额外英文词'}}</p></template>
  <form v-else-if="ready" class="revision-form" @submit.prevent="save"><textarea v-model="text" rows="4" maxlength="2000" aria-label="修改后的英文表达" :disabled="busy||!!pending"></textarea><button type="submit" :disabled="busy||!text.trim()||text.trim()===original.trim()">{{pending?'重试保存':'保存二次改写'}}</button></form>
 </section>
</template>
<style scoped>
.revision-panel{border-top:1px solid #8884;padding-top:10px;margin-top:10px}.revision-form{display:grid;gap:8px}.revision-form textarea{box-sizing:border-box;width:100%;resize:vertical;color:inherit;background:var(--surface,#fff);border:1px solid #8886;border-radius:8px;padding:10px}.revision-text{white-space:pre-wrap;overflow-wrap:anywhere}
</style>
