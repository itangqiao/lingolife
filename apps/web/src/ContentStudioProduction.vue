<script setup lang="ts">
import {computed,onMounted,ref,watch} from 'vue';
import type {ProductionKind,ProductionState,ProductionTarget,ProductionPlan,ProductionTask} from './studio-production-types';
const props=defineProps<{disabled:boolean}>();
const emit=defineEmits<{busy:[value:boolean];open:[target:ProductionTarget]}>();
const kindLabels:Record<ProductionKind,string>={bank:'词库补全',quality:'质量审核',review:'草稿流程',coverage:'等级分布',recurrence:'词汇复现'};
const stateLabels:Record<ProductionState,string>={planned:'待处理','in-progress':'进行中',done:'已完成',deferred:'暂缓'};
const transitions:Record<ProductionState,ProductionState[]>={planned:['in-progress','deferred','done'],'in-progress':['planned','done','deferred'],done:['planned'],deferred:['planned','in-progress']};
const view=ref<'suggestions'|'tasks'>('suggestions'),plan=ref<ProductionPlan|null>(null),tasks=ref<ProductionTask[]>([]),counts=ref<{state:ProductionState;total:number}[]>([]),total=ref(0),page=ref(1),suggestionPage=ref(1),state=ref<ProductionState|''>(''),kind=ref<ProductionKind|''>(''),priority=ref(''),query=ref(''),selected=ref<string[]>([]),busy=ref(false),error=ref(''),notice=ref('');
const editing=ref<ProductionTask|null>(null),nextState=ref<ProductionState|''>(''),note=ref('');
const locked=computed(()=>props.disabled||busy.value);
watch(busy,b=>emit('busy',b),{flush:'sync'});
const filtered=computed(()=>plan.value?.suggestions.filter(s=>(!kind.value||s.kind===kind.value)&&(!priority.value||s.priority===priority.value)&&[s.title,s.detail,s.level].join(' ').toLowerCase().includes(query.value.trim().toLowerCase()))??[]);
const suggestionPages=computed(()=>Math.max(1,Math.ceil(filtered.value.length/30)));
const visible=computed(()=>filtered.value.slice((suggestionPage.value-1)*30,suggestionPage.value*30));
watch([kind,priority,query],()=>suggestionPage.value=1);watch(suggestionPages,n=>suggestionPage.value=Math.min(suggestionPage.value,n));
async function request<T>(path:string,body?:unknown):Promise<T>{
 const r=await fetch('/api/cms/story/production'+path,{method:body===undefined?'GET':'POST',headers:{'Content-Type':'application/json','X-Lingo-Local-Studio':'1'},...(body===undefined?{}:{body:JSON.stringify(body)})});
 const data=await r.json().catch(()=>null);if(!r.ok)throw Error(Array.isArray(data?.message)?data.message.join('；'):data?.message||'生产计划操作失败');return data;
}
async function run(fn:()=>Promise<void>){if(locked.value)return;busy.value=true;error.value='';notice.value='';try{await fn()}catch(e){error.value=e instanceof Error?e.message:'操作失败'}finally{busy.value=false}}
async function loadPlan(){const data=await request<ProductionPlan>('/suggestions');plan.value=data;selected.value=[];suggestionPage.value=1}
async function loadTasks(){const data=await request<{items:ProductionTask[];total:number;counts:{state:ProductionState;total:number}[]}>('/tasks?'+new URLSearchParams({state:state.value,page:String(page.value)}).toString());tasks.value=data.items;total.value=data.total;counts.value=data.counts;editing.value=null}
onMounted(()=>void run(async()=>{await Promise.all([loadPlan(),loadTasks()])}));
function switchView(v:typeof view.value){if(locked.value)return;view.value=v;if(v==='tasks')void run(loadTasks)}
function toggle(id:string,checked:boolean){if(locked.value)return;if(checked&&selected.value.length<20&&!selected.value.includes(id))selected.value=[...selected.value,id];else if(!checked)selected.value=selected.value.filter(x=>x!==id)}
function selectVisible(){const ids=new Set(selected.value);for(const s of visible.value){if(ids.size>=20)break;if(!s.trackedState)ids.add(s.id)}selected.value=[...ids]}
function adopt(){if(!selected.value.length||!window.confirm('认领 '+selected.value.length+' 项生产建议？仅创建管理任务。'))return;const ids=[...selected.value];void run(async()=>{const result=await request<{created:number;existing:number}>('/adopt',{ids,confirmed:true});notice.value='已新增 '+result.created+' 项任务 · 已存在 '+result.existing+' 项';selected.value=[];try{await Promise.all([loadPlan(),loadTasks()])}catch(e){error.value='认领已保存，刷新失败：'+(e as Error).message}})}
function filterState(value:ProductionState|''){if(locked.value)return;state.value=value;page.value=1;void run(loadTasks)}
function move(delta:number){if(page.value+delta<1||delta>0&&page.value*30>=total.value)return;void run(async()=>{const prior=page.value;page.value+=delta;try{await loadTasks()}catch(e){page.value=prior;throw e}})}
function edit(task:ProductionTask){editing.value=task;nextState.value='';note.value=''}
function change(){const task=editing.value,target=nextState.value;if(!task||!target||!transitions[task.state].includes(target)||(['done','deferred'].includes(target)&&!note.value.trim()))return;if(!window.confirm('更新任务状态为「'+stateLabels[target]+'」？内容资料及审核状态保持原样。'))return;void run(async()=>{await request('/tasks/'+encodeURIComponent(task.id),{state:target,note:note.value,expectedVersion:task.version,confirmed:true});notice.value='任务状态已更新';editing.value=null;try{await loadTasks();if(plan.value)plan.value={...plan.value,suggestions:plan.value.suggestions.map(s=>s.id===task.id?{...s,trackedState:target}:s)}}catch(e){error.value='状态已保存，刷新失败：'+(e as Error).message}})}
</script>
<template>
<section class="panel production">
 <div class="section-title"><div><h2>内容生产计划</h2><p class="sub">从实际内容缺口生成建议，人工认领后形成持久化任务。</p></div><button type="button" class="quiet" :disabled="locked" @click="run(view==='suggestions'?loadPlan:loadTasks)">刷新当前视图</button></div>
 <p v-if="error" role="alert">{{error}}</p><p v-if="notice" role="status">{{notice}}</p><p v-if="busy" role="status" class="sub">正在处理…</p>
 <div class="plan-metrics"><button v-for="(label,key) in stateLabels" :key="key" type="button" class="quiet" :disabled="locked" @click="view='tasks';filterState(key)"><strong>{{counts.find(c=>c.state===key)?.total??0}}</strong><span>{{label}}</span></button></div>
 <div class="row"><button type="button" class="quiet" :class="{selected:view==='suggestions'}" :disabled="locked" @click="switchView('suggestions')">生产建议</button><button type="button" class="quiet" :class="{selected:view==='tasks'}" :disabled="locked" @click="switchView('tasks')">已认领任务</button></div>
 <template v-if="view==='suggestions'">
  <p v-if="!plan" class="sub">尚未生成建议。</p>
  <template v-else><p class="sub">生成时间 {{new Date(plan.generatedAt).toLocaleString()}} · {{plan.suggestions.length}} 项建议 · {{plan.suggestions.filter(s=>!s.trackedState).length}} 项未认领</p>
   <details><summary>数据来源与覆盖范围</summary><p v-for="c in plan.coverage" :key="c.source" class="sub">{{c.source}}：{{c.detail}}{{c.limited?' · 受限':''}}</p></details>
   <div class="row"><input v-model="query" placeholder="筛选生产建议" aria-label="搜索建议" :disabled="locked"><select v-model="kind" aria-label="建议类型" :disabled="locked"><option value="">全部类型</option><option v-for="(label,key) in kindLabels" :key="key" :value="key">{{label}}</option></select><select v-model="priority" aria-label="优先级" :disabled="locked"><option value="">全部优先级</option><option v-for="p in ['P1','P2','P3']" :key="p">{{p}}</option></select></div>
   <div class="row"><button type="button" class="quiet" :disabled="locked||selected.length>=20" @click="selectVisible">选择当前页未认领项</button><button type="button" class="quiet" :disabled="locked" @click="selected=[]">清空</button><span class="sub">已选 {{selected.length}} / 20</span><button type="button" :disabled="locked||!selected.length" @click="adopt">认领任务</button></div>
   <article v-for="s in visible" :key="s.id" class="plan-row"><input type="checkbox" :aria-label="'选择 '+s.title" :checked="selected.includes(s.id)" :disabled="locked||!!s.trackedState||!selected.includes(s.id)&&selected.length>=20" @change="toggle(s.id,($event.target as HTMLInputElement).checked)"><div><span class="sub">{{s.priority}} · {{kindLabels[s.kind]}}<template v-if="s.level"> · {{s.level}}</template><template v-if="s.trackedState"> · {{stateLabels[s.trackedState]}}</template></span><strong>{{s.title}}</strong><p>{{s.detail}}</p></div><button type="button" class="quiet" :disabled="locked" @click="emit('open',s.target)">处理入口</button></article>
   <p v-if="!visible.length" class="sub">当前范围暂无建议。</p><div class="row"><button type="button" class="quiet" :disabled="locked||suggestionPage<=1" @click="suggestionPage--">上一页</button><span>{{suggestionPage}} / {{suggestionPages}}</span><button type="button" class="quiet" :disabled="locked||suggestionPage>=suggestionPages" @click="suggestionPage++">下一页</button></div>
  </template>
 </template>
 <template v-else>
  <div class="row"><select :value="state" :disabled="locked" aria-label="任务状态" @change="filterState(($event.target as HTMLSelectElement).value as ProductionState|'')"><option value="">所有状态</option><option v-for="(label,key) in stateLabels" :key="key" :value="key">{{label}}</option></select><span class="sub">{{total}} 项任务</span></div>
  <p class="sub">任务状态由人工维护，完成记录不自动确认内容质量或改变发布状态。</p>
  <article v-for="task in tasks" :key="task.id" class="plan-row"><div><span class="sub">{{task.snapshot.priority}} · {{kindLabels[task.snapshot.kind]}} · {{stateLabels[task.state]}}</span><strong>{{task.snapshot.title}}</strong><p>{{task.snapshot.detail}}</p><p v-if="task.note">处理备注：{{task.note}}</p><small class="sub">{{new Date(task.updatedAt).toLocaleString()}} · V{{task.version}}</small></div><div class="row"><button type="button" class="quiet" :disabled="locked" @click="emit('open',task.snapshot.target)">处理入口</button><button type="button" class="quiet" :disabled="locked" @click="edit(task)">更新状态</button></div></article>
  <p v-if="!tasks.length" class="sub">暂无符合条件的任务。</p><div class="row"><button type="button" class="quiet" :disabled="locked||page<=1" @click="move(-1)">上一页</button><span>{{page}} / {{Math.max(1,Math.ceil(total/30))}}</span><button type="button" class="quiet" :disabled="locked||page*30>=total" @click="move(1)">下一页</button></div>
  <section v-if="editing" class="task-editor"><h3>{{editing.snapshot.title}}</h3><label>下一状态<select v-model="nextState" :disabled="locked"><option value="">选择状态</option><option v-for="v in transitions[editing.state]" :key="v" :value="v">{{stateLabels[v]}}</option></select></label><label>处理备注<textarea v-model="note" rows="3" maxlength="2000" :disabled="locked" placeholder="完成依据或暂缓原因"/></label><div class="row"><button type="button" :disabled="locked||!nextState||(['done','deferred'].includes(nextState)&&!note.trim())" @click="change">确认更新</button><button type="button" class="quiet" :disabled="locked" @click="editing=null">取消</button></div></section>
 </template>
</section>
</template>
<style scoped>
.production{min-width:0}.production .row{flex-wrap:wrap;gap:8px}.production input:not([type=checkbox]){flex:1;min-width:150px}.production input[type=checkbox]{width:auto;flex:none}.plan-metrics{display:grid;grid-template-columns:repeat(auto-fit,minmax(110px,1fr));gap:8px;margin:12px 0}.plan-metrics button{display:grid;gap:4px}.plan-metrics strong{font-size:22px}.plan-metrics span{font-size:12px;font-weight:400}.production .selected{border-color:#5268d8;background:#5268d815;color:#4056bd}.plan-row{display:flex;align-items:flex-start;gap:12px;padding:12px 0;border-top:1px solid #8884;overflow-wrap:anywhere}.plan-row>div:first-of-type{display:grid;gap:5px;flex:1;min-width:0}.plan-row p{margin:0;font-size:13px}.task-editor{border:1px solid #8884;border-radius:8px;padding:12px;margin:12px 0}.task-editor label{display:grid;gap:4px;margin:10px 0}@media(max-width:650px){.plan-row{flex-wrap:wrap}}
</style>
