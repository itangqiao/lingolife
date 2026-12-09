<script setup lang="ts">
import { computed, ref } from 'vue';
const props=defineProps<{wordId:string;wordText:string;senseId:string;version:number;primary:string;archived:boolean}>();
const emit=defineEmits<{'primary-changed':[]}>();
type Example={id:string;text:string;sourceKind:string;sourceLabel:string|null;sourceLocation:string|null;sourceLevel:string|null;archivedAt:string|null};
type Action='primary'|'archive'|'restore'|'replace';
const opened=ref(false),busy=ref(false),error=ref(''),draft=ref(''),rows=ref<Example[]>([]);
const showArchived=ref(false),editing=ref<string|null>(null),replacement=ref('');
const visible=computed(()=>rows.value.filter(row=>showArchived.value||!row.archivedAt));
const base='/api/words/'+encodeURIComponent(props.wordId)+'/senses/'+encodeURIComponent(props.senseId)+'/examples';
const showPrimary=computed(()=>!!props.primary&&!rows.value.some(row=>row.text===props.primary));
async function request<T>(init?:RequestInit,suffix=''):Promise<T>{
 const res=await fetch(base+suffix,{...init,headers:{'Content-Type':'application/json'}});
 const body=await res.json().catch(()=>null);
 if(!res.ok)throw Error(Array.isArray(body?.message)?body.message.join('；'):body?.message||'请求失败');
 return body;
}
async function load(){if(busy.value)return;busy.value=true;error.value='';try{rows.value=await request<Example[]>()}catch(e){error.value=e instanceof Error?e.message:'读取失败'}finally{busy.value=false}}
function toggle(){opened.value=!opened.value;if(opened.value)void load()}
function edit(row:Example){if(busy.value)return;editing.value=row.id;replacement.value=row.text}
function cancel(){editing.value=null;replacement.value=''}
async function manage(row:Example,action:Action){
 if(busy.value||props.archived)return;
 if(action==='archive'&&!window.confirm('归档此辅助例句？之后仍可恢复。'))return;
 if(action==='primary'&&!window.confirm('设为主例句？后续复习与客观题将使用此语境，已发出的旧题可能失效，历史及日程保持不变。'))return;
 busy.value=true;error.value='';
 try{
  await request({method:'PATCH',body:JSON.stringify({action,version:props.version,...(action==='replace'?{replacement:replacement.value}:{})})},'/'+encodeURIComponent(row.id));
  cancel();
  if(action==='primary'){emit('primary-changed');return}
  rows.value=await request<Example[]>();
 }catch(e){error.value=e instanceof Error?e.message:'操作失败，请重新读取'}finally{busy.value=false}
}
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
   <p class="sub">主例句用于当前复习和客观题；切换后保留原例句及学习历史。编辑辅助例句会保留旧版本，改写内容作为人工例句保存。</p>
   <p v-if="error" role="alert">{{error}}</p>
   <p v-if="busy" class="sub" role="status">正在读取或保存…</p>
   <article v-if="showPrimary"><span class="sub">当前主例句 · 原有记录</span><p>{{primary}}</p></article>
   <label class="sub"><input v-model="showArchived" type="checkbox"> 显示归档例句</label>
   <article v-for="row in visible" :key="row.id"><span class="sub">{{row.archivedAt?'已归档 · ':''}}{{row.text===primary?'主例句 · ':''}}{{row.sourceKind==='story'?'故事':row.sourceKind==='reading'?'阅读收藏':row.sourceKind==='legacy'?'历史例句':'人工例句'}}<template v-if="row.sourceLabel"> · {{row.sourceLevel}} · {{row.sourceLabel}} · {{row.sourceLocation}}</template></span><p>{{row.text}}</p>
    <div v-if="!archived" class="row"><button v-if="row.archivedAt" type="button" class="quiet" :disabled="busy" @click="manage(row,'restore')">恢复</button><template v-else-if="row.text!==primary"><button type="button" class="quiet" :disabled="busy" @click="manage(row,'primary')">设为主例句</button><button type="button" class="quiet" :disabled="busy" @click="edit(row)">编辑副本</button><button type="button" class="quiet" :disabled="busy" @click="manage(row,'archive')">归档</button></template></div>
    <form v-if="editing===row.id" @submit.prevent="manage(row,'replace')"><label>修改后的例句<textarea v-model="replacement" maxlength="4000" :disabled="busy" rows="2" required/></label><div class="row"><button type="submit" :disabled="busy||!replacement.trim()">保存新版本</button><button type="button" class="quiet" :disabled="busy" @click="cancel">取消</button></div></form>
   </article>
   <form v-if="!archived" @submit.prevent="save"><label>新增辅助例句<textarea v-model="draft" maxlength="4000" rows="2" :disabled="busy" required placeholder="包含一次完整目标词原形的例句"></textarea></label><button type="submit" :disabled="busy||!draft.trim()">保存辅助例句</button></form>
  </template>
 </div>
</template>
<style scoped>
.example-library{margin:8px 0;overflow-wrap:anywhere}.example-library article{border-top:1px solid #8884;padding:8px 0}.example-library form{display:grid;gap:6px}.example-library label{display:grid;gap:4px}.example-library textarea{width:100%;box-sizing:border-box}.example-library .row{flex-wrap:wrap}
</style>
