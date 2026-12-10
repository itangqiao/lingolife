<script setup lang="ts">
import {computed,onMounted,ref,watch} from 'vue';
type Action='assign-bank'|'archive-history'|'restore-history';
type Row={id:string;title:string;before:string;after:string;eligible:boolean;reason:string;stamp:string};
type Input={action:Action;ids:string[];bankId:string|null;note:string};
type Preview={input:Input;rows:Row[];bank:{id:string;name:string}|null;token:string;eligible:number};
type Batch={id:string;action:Action;createdAt:string;plan:Preview;results:{id:string;before:string;after:string}[]};
const props=defineProps<{mode:'history'|'repair';action:Action|null;ids:string[];disabled:boolean}>();
const emit=defineEmits<{busy:[value:boolean];saved:[]}>();
const labels:Record<Action,string>={'assign-bank':'补全词库归属','archive-history':'归档历史草稿','restore-history':'恢复历史草稿'};
const stateLabels:Record<string,string>={draft:'草稿','in-review':'待审核','revision-requested':'待修订',approved:'审核通过',archived:'已归档'};
const banks=ref<{id:string;name:string}[]>([]),bankId=ref(''),note=ref(''),preview=ref<Preview|null>(null),confirmed=ref(false),busy=ref(false),error=ref(''),notice=ref(''),history=ref<{total:number;page:number;size:number;items:Batch[]}|null>(null);
const locked=computed(()=>props.disabled||busy.value);
const ready=computed(()=>!!props.action&&props.ids.length>0&&!!note.value.trim()&&(props.action!=='assign-bank'||!!bankId.value));
watch(busy,v=>emit('busy',v),{flush:'sync'});
watch(()=>[props.action,props.ids.join('|'),bankId.value,note.value],()=>{preview.value=null;confirmed.value=false},{flush:'sync'});
async function request<T>(path:string,body?:unknown):Promise<T>{
 const r=await fetch('/api/cms/story/governance'+path,{method:body===undefined?'GET':'POST',headers:{'Content-Type':'application/json','X-Lingo-Local-Studio':'1'},...(body===undefined?{}:{body:JSON.stringify(body)})});
 const data=await r.json().catch(()=>null);if(!r.ok)throw Error(Array.isArray(data?.message)?data.message.join('；'):data?.message||'治理操作失败');return data;
}
async function run(fn:()=>Promise<void>){if(locked.value)return;busy.value=true;error.value='';notice.value='';try{await fn()}catch(e){error.value=e instanceof Error?e.message:'操作失败'}finally{busy.value=false}}
async function loadBanks(){banks.value=await request('/banks')}
async function loadHistory(page=1){history.value=await request('/history?page='+page)}
onMounted(()=>{if(props.mode==='history')void run(()=>loadHistory());else if(props.action==='assign-bank')void run(loadBanks)});
watch(()=>props.action,a=>{bankId.value='';note.value='';if(a==='assign-bank'&&!banks.value.length)void run(loadBanks)});
function inspect(){if(!ready.value)return;preview.value=null;confirmed.value=false;void run(async()=>{preview.value=await request<Preview>('/preview',{action:props.action,ids:props.ids,bankId:props.action==='assign-bank'?bankId.value:null,note:note.value})})}
async function execute(){
 const p=preview.value;if(!p||!confirmed.value||p.eligible!==p.rows.length||!p.rows.length||locked.value||!window.confirm('确认执行 '+labels[p.input.action]+'，共 '+p.rows.length+' 项？保留内容及学习记录。'))return;
 let saved=false;
 await run(async()=>{const result=await request<{id:string;results:unknown[];unchanged:boolean}>('/execute',{...p.input,token:p.token,confirmed:true});notice.value='治理批次 '+result.id+' · '+result.results.length+' 项'+(result.unchanged?'（已有执行记录）':'已完成');preview.value=null;confirmed.value=false;saved=true});
 if(saved)emit('saved');
}
function display(value:string){return stateLabels[value]||value}
</script>
<template>
<section class="governance">
 <p v-if="error" role="alert">{{error}}</p><p v-if="notice" role="status">{{notice}}</p>
 <template v-if="mode==='history'">
  <div class="section-title"><h3>治理操作历史</h3><button type="button" class="quiet" :disabled="locked" @click="run(()=>loadHistory())">刷新</button></div>
  <template v-if="history"><p class="sub">{{history.total}} 批记录</p><details v-for="batch in history.items" :key="batch.id"><summary>{{labels[batch.action]}} · {{batch.results.length}} 项 · {{new Date(batch.createdAt).toLocaleString()}}</summary><p>备注：{{batch.plan.input.note}}</p><p class="sub">批次 {{batch.id}}</p><article v-for="r in batch.results" :key="r.id" class="gov-row"><strong>{{batch.plan.rows.find(x=>x.id===r.id)?.title||r.id}}</strong><span>{{display(r.before)}} → {{display(r.after)}}</span></article></details><p v-if="!history.items.length" class="sub">暂无治理记录。</p><div class="row"><button class="quiet" type="button" :disabled="locked||history.page<=1" @click="run(()=>loadHistory(history!.page-1))">上一页</button><span>{{history.page}} / {{Math.max(1,Math.ceil(history.total/history.size))}}</span><button class="quiet" type="button" :disabled="locked||history.page*history.size>=history.total" @click="run(()=>loadHistory(history!.page+1))">下一页</button></div></template>
 </template>
 <template v-else-if="action">
  <h3>{{labels[action]}}</h3><p class="sub">已选 {{ids.length}} 项 · 先预览、再人工确认，任一记录失效则整批拒绝。词库归属仅新增关联，历史草稿仅更新管理状态。</p>
  <label v-if="action==='assign-bank'">目标词库<select v-model="bankId" :disabled="locked"><option value="">选择已有词库</option><option v-for="b in banks" :key="b.id" :value="b.id">{{b.name}}</option></select></label>
  <p v-if="action==='assign-bank'" class="sub">移除归属请使用原有词库维护入口，防止误移除后来重新建立的关联。</p>
  <p v-if="action==='restore-history'" class="sub">恢复为历史草稿，先前的审核批准及归档事件保留。</p>
  <label>治理备注<textarea v-model="note" rows="2" maxlength="2000" :disabled="locked" placeholder="记录处理理由"/></label>
  <button type="button" class="quiet" :disabled="locked||!ready" @click="inspect">预览变更</button>
  <template v-if="preview"><p class="sub">{{preview.eligible}} / {{preview.rows.length}} 项符合条件</p><article v-for="r in preview.rows" :key="r.id" class="gov-row"><strong>{{r.title}}</strong><span v-if="r.eligible">{{display(r.before)}} → {{display(r.after)}}</span><span v-else>跳过原因：{{r.reason}}</span></article><label class="row"><input type="checkbox" v-model="confirmed" :disabled="locked||preview.eligible!==preview.rows.length">已核对预览，确认执行整批操作</label><button type="button" :disabled="locked||!confirmed||preview.eligible!==preview.rows.length" @click="execute">执行治理</button></template>
 </template>
</section>
</template>
<style scoped>
.governance{border:1px solid #8884;border-radius:8px;padding:12px;margin:12px 0;min-width:0}.governance label{display:grid;gap:4px;margin:8px 0}.governance .row{display:flex;flex-wrap:wrap;gap:8px;align-items:center}.governance input[type=checkbox]{width:auto;flex:none}.gov-row{display:grid;gap:4px;padding:8px 0;border-top:1px solid #8883;overflow-wrap:anywhere}.gov-row span{font-size:13px}.governance details{margin:8px 0;padding:8px;border:1px solid #8883;border-radius:6px}
</style>
