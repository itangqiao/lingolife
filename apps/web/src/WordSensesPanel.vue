<script setup lang="ts">
import { computed, onMounted, ref } from 'vue';
const props=defineProps<{wordId:string}>();
type Sense={id:string;part:string;meaning:string;example:string;archivedAt:string|null};
const senses=ref<Sense[]>([]),busy=ref(false),error=ref(''),loaded=ref(false),showArchived=ref(false);
const editing=ref<string|null>(null);
const draft=ref({part:'',meaning:'',example:''});
const visible=computed(()=>senses.value.filter(s=>showArchived.value||!s.archivedAt));
const base='/api/words/'+encodeURIComponent(props.wordId)+'/senses';
async function request<T>(path='',init?:RequestInit):Promise<T>{
  const response=await fetch(base+path,{...init,headers:{'Content-Type':'application/json'}});
  if(!response.ok){
    const body=await response.json().catch(()=>null);
    throw new Error(Array.isArray(body?.message)?body.message.join('；'):body?.message||'义项请求失败');
  }
  return response.json();
}
async function run(action:()=>Promise<void>){
  if(busy.value)return;
  busy.value=true;error.value='';
  try{await action()}catch(e){error.value=e instanceof Error?e.message:'操作失败'}finally{busy.value=false}
}
async function load(){senses.value=await request<Sense[]>();loaded.value=true}
function reset(){editing.value=null;draft.value={part:'',meaning:'',example:''}}
function edit(s:Sense){editing.value=s.id;draft.value={part:s.part,meaning:s.meaning,example:s.example}}
function save(){void run(async()=>{
  await request(editing.value?'/'+encodeURIComponent(editing.value):'',{
    method:editing.value?'PATCH':'POST',body:JSON.stringify(draft.value)
  });reset();await load();
})}
function archive(s:Sense){void run(async()=>{
  if(!s.archivedAt&&!window.confirm('归档此义项？可随时恢复。'))return;
  await request('/'+encodeURIComponent(s.id)+'/archive',{method:'PATCH',body:JSON.stringify({archived:!s.archivedAt})});
  if(editing.value===s.id)reset();await load();
})}
onMounted(()=>void run(load));
</script>

<template>
  <section class="sense-panel" aria-label="个人义项">
    <h3>个人义项 · 多词性</h3>
    <p class="sub">每条记录保存一个词性及具体释义。个人笔记独立于原词条摘要、审核词典和学习记录；目前星级仍按整个词条统计。</p>
    <p v-if="error" role="alert">{{error}} <button type="button" class="quiet" :disabled="busy" @click="run(load)">重新读取</button></p>
    <template v-if="loaded">
      <div class="row"><span>{{senses.filter(s=>!s.archivedAt).length}} 条有效义项</span><label><input type="checkbox" v-model="showArchived"> 显示归档义项</label></div>
      <p v-if="!visible.length" class="sub">暂无义项，可以手动添加，例如 n. 书、v. 预订。</p>
      <article v-for="s in visible" :key="s.id" class="sense-entry">
        <div><strong>{{s.part}}</strong> {{s.meaning}} <span v-if="s.archivedAt" class="sub">（已归档）</span></div>
        <p v-if="s.example" class="sub">{{s.example}}</p>
        <div class="row"><button v-if="!s.archivedAt" type="button" class="quiet" :disabled="busy" @click="edit(s)">编辑义项</button><button type="button" class="quiet" :disabled="busy" @click="archive(s)">{{s.archivedAt?'恢复':'归档'}}</button></div>
      </article>
      <form @submit.prevent="save">
        <h4>{{editing?'修改义项':'新增义项'}}</h4>
        <label>词性 <input v-model="draft.part" required maxlength="100" placeholder="n. / v. / adj."></label>
        <label>具体释义 <input v-model="draft.meaning" required maxlength="2000" placeholder="填写一个具体含义"></label>
        <label>语境例句 <textarea v-model="draft.example" rows="2" maxlength="4000"></textarea></label>
        <div class="row"><button :disabled="busy||!draft.part.trim()||!draft.meaning.trim()">{{editing?'保存修改':'添加义项'}}</button><button v-if="editing" type="button" class="quiet" :disabled="busy" @click="reset">取消编辑</button></div>
      </form>
    </template>
    <p v-else-if="busy" class="sub" aria-live="polite">正在读取个人义项…</p>
  </section>
</template>

<style scoped>
.sense-panel{border-top:1px solid #8884;margin-top:16px;padding-top:16px}
.sense-entry{border-bottom:1px solid #8884;padding:12px 0}
.sense-panel form{display:grid;gap:10px;margin-top:12px}
.sense-panel form label{display:grid;gap:4px}
.sense-panel form input,.sense-panel textarea{width:100%;box-sizing:border-box}
.sense-panel .row{flex-wrap:wrap}
</style>
