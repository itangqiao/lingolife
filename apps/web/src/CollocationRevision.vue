<script setup lang="ts">
import { ref,onMounted } from 'vue';
type Feedback={corrected:string;natural:string;issues:{category:string;excerpt:string;replacement:string;reason:string}[];note:string};
type Revision={quizId:string;response:string;targetHit:boolean;createdAt:string;recheckProvider?:string|null;recheck?:Feedback|null;recheckedAt?:string|null};
const provider=ref<'api'|'codex'>('codex');
const categories:Record<string,string>={grammar:'语法',collocation:'搭配','word-choice':'用词',spelling:'拼写',punctuation:'标点',clarity:'清晰度'};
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
async function recheck(){
 if(busy.value||!saved.value||saved.value.recheckedAt)return;
 if(!window.confirm('将已保存的修改稿、目标词块和含义发送至所选模型服务？请确认无敏感信息。可能消耗模型额度。'))return;
 busy.value=true;error.value='';
 try{
  const r=await fetch(base+'/recheck',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({provider:provider.value,consent:true})});
  const data=await r.json().catch(()=>null);if(!r.ok)throw Error(Array.isArray(data?.message)?data.message.join('；'):data?.message||'复检失败');
  saved.value={...saved.value,recheckProvider:data.provider,recheck:data.feedback,recheckedAt:data.createdAt};
 }catch(e){error.value=e instanceof Error?e.message:'复检失败'}finally{busy.value=false}
}
onMounted(load);
function hasUnsavedWork(){return busy.value||!!pending.value||(!saved.value&&text.value!==props.original)}
function allowLeave(){return !busy.value&&(!hasUnsavedWork()||window.confirm('离开未保存的表达改写？'))}
defineExpose({hasUnsavedWork,allowLeave});
</script>
<template>
 <section class="revision-panel">
  <h4>二次改写</h4>
  <p class="sub">结合建议，自己修改原句。本次改写独立保存；词块命中仅表示原形出现，语法仍需核对。</p>
  <p v-if="error" role="alert">{{error}} <button type="button" class="quiet" :disabled="busy" @click="load">重新读取</button></p>
  <p v-if="busy" role="status" class="sub">正在处理…</p>
  <template v-if="saved"><p class="sub">已保存 · {{new Date(saved.createdAt).toLocaleString()}}</p><p class="revision-text">{{saved.response}}</p><p class="sub">{{saved.targetHit?'检测到目标词块及额外英文词':'未检测到完整原形及额外英文词'}}</p>
   <div class="recheck"><h4>修改后复检</h4><p class="sub">可选模型建议，独立保存，原始记录不变。</p><template v-if="saved.recheck"><p class="sub">{{saved.recheckProvider}} · {{new Date(saved.recheckedAt!).toLocaleString()}}</p><strong>最小修改</strong><p class="revision-text">{{saved.recheck.corrected}}</p><strong>自然表达参考</strong><p class="revision-text">{{saved.recheck.natural}}</p><article v-for="(issue,i) in saved.recheck.issues" :key="i"><strong>{{categories[issue.category]??issue.category}}</strong><p>{{issue.excerpt}} → {{issue.replacement||'（删除）'}}</p><p>{{issue.reason}}</p></article><p v-if="!saved.recheck.issues.length" class="sub">模型未列出具体问题。</p><p>{{saved.recheck.note}}</p></template><template v-else><label>模型 <select v-model="provider" :disabled="busy"><option value="codex">Codex CLI</option><option value="api">第三方 API</option></select></label> <button type="button" class="quiet" :disabled="busy" @click="recheck">复检改写稿</button></template></div></template>
  <form v-else-if="ready" class="revision-form" @submit.prevent="save"><textarea v-model="text" rows="4" maxlength="2000" aria-label="修改后的英文表达" :disabled="busy||!!pending"></textarea><button type="submit" :disabled="busy||!text.trim()||text.trim()===original.trim()">{{pending?'重试保存':'保存二次改写'}}</button></form>
 </section>
</template>
<style scoped>
.revision-panel{border-top:1px solid #8884;padding-top:10px;margin-top:10px}.revision-form{display:grid;gap:8px}.revision-form textarea{box-sizing:border-box;width:100%;resize:vertical;color:inherit;background:var(--surface,#fff);border:1px solid #8886;border-radius:8px;padding:10px}.revision-text{white-space:pre-wrap;overflow-wrap:anywhere}
</style>
