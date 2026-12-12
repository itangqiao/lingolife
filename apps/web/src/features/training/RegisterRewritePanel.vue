<script setup lang="ts">
import LoadingSkeleton from '../../shared/components/LoadingSkeleton.vue';
import { onBeforeRouteLeave } from 'vue-router';
import {computed,onMounted,onUnmounted,ref} from 'vue';
import RewriteDiagnosticPanel from './RewriteDiagnosticPanel.vue';
type Kind='casual'|'workplace'|'academic';
type Rating='retry'|'mostly'|'comfortable';
type Task={id:string;kind:Kind;level:string;title:string;source:string;instruction:string;criteria:string[]};
type Result=Omit<Task,'id'>&{id:string;taskId:string;references:string[];note:string;response:string;rating:Rating|null;createdAt:string;ratedAt:string|null};
type Stat={kind:Kind;submitted:number;pending:number;retry:number;mostly:number;comfortable:number};
const emit=defineEmits<{back:[]}>();
const labels:Record<Kind,string>={casual:'日常口语',workplace:'职场沟通',academic:'学术论述'};
const ratings:Record<Rating,string>={retry:'需要重练',mostly:'基本符合',comfortable:'可以独立表达'};
const kind=ref<Kind|'all'>('all'),tasks=ref<Task[]>([]),history=ref<Result[]>([]),stats=ref<Stat[]>([]);
const task=ref<Task|null>(null),result=ref<Result|null>(null),response=ref(''),attemptId=ref(''),pending=ref<string|null>(null),busy=ref(false),loading=ref(true),error=ref(''),notice=ref(''),historyOpen=ref(false);
const checks=ref<boolean[]>([false,false,false]);
const diagnosticOpen=ref(false),archiveOpen=ref(false),diagnosticBusy=ref(false);
function closeDiagnostic(){diagnosticOpen.value=false;diagnosticBusy.value=false}
function closeArchive(){archiveOpen.value=false;diagnosticBusy.value=false}
const relevant=computed(()=>tasks.value.filter(t=>kind.value==='all'||t.kind===kind.value));
const visibleHistory=computed(()=>history.value.filter(t=>kind.value==='all'||t.kind===kind.value));
let active=true,epoch=0;
async function api<T>(path:string,body?:unknown):Promise<T>{
 const r=await fetch('/api/register-rewrite'+path,body===undefined?{}:{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify(body)});
 const d=await r.json();if(!r.ok)throw Error(Array.isArray(d.message)?d.message.join('；'):d.message||'请求失败');return d;
}
async function load(){
 const token=++epoch;loading.value=true;error.value='';
 try{const [list,rows,metrics]=await Promise.all([api<Task[]>('/tasks?kind=all'),api<Result[]>('/history'),api<Stat[]>('/stats')]);if(active&&token===epoch){tasks.value=list;history.value=rows;stats.value=metrics}}
 catch(e){if(active&&token===epoch)error.value=e instanceof Error?e.message:'读取失败'}finally{if(active&&token===epoch)loading.value=false}
}
function canLeave(){
 if(busy.value||diagnosticBusy.value)return false;
 if(task.value&&!result.value&&(response.value.trim()||pending.value!==null))return window.confirm('离开当前草稿？未确认提交的记录请在历史中核对。');
 return true;
}
onBeforeRouteLeave(canLeave);
function start(t:Task){if(!canLeave())return;closeDiagnostic();task.value=t;result.value=null;response.value='';attemptId.value=crypto.randomUUID();pending.value=null;checks.value=[false,false,false];error.value='';notice.value=''}
function show(row:Result){if(!canLeave())return;closeDiagnostic();task.value=null;result.value=row;response.value='';pending.value=null;checks.value=[false,false,false];error.value='';notice.value=''}
async function submit(){
 if(!task.value||busy.value||result.value)return;
 const text=pending.value??response.value.trim();if(!text)return;
 pending.value=text;busy.value=true;error.value='';
 try{const row=await api<Result>('/submit',{id:attemptId.value,taskId:task.value.id,response:text});if(!active)return;result.value=row;pending.value=null;checks.value=[false,false,false];await load()}
 catch(e){if(active)error.value='提交未确认，请重试同一内容：'+(e instanceof Error?e.message:'请求失败')}finally{if(active)busy.value=false}
}
async function rate(rating:Rating){
 if(!result.value||result.value.rating||busy.value||diagnosticBusy.value)return;
 if(rating==='comfortable'&&!checks.value.every(Boolean))return;
 busy.value=true;error.value='';
 try{const row=await api<Result>('/rate',{id:result.value.id,rating});if(!active)return;result.value=row;notice.value='自评已保存。';await load()}
 catch(e){if(active)error.value=e instanceof Error?e.message:'自评保存失败，请刷新历史核对'}finally{if(active)busy.value=false}
}
function clear(){if(!canLeave())return;closeDiagnostic();task.value=null;result.value=null;response.value='';pending.value=null;checks.value=[false,false,false];error.value='';notice.value=''}
function retry(){const t=tasks.value.find(t=>t.id===result.value?.taskId);if(t)start(t)}
function back(){if(canLeave())emit('back')}
onMounted(()=>void load());onUnmounted(()=>{active=false;epoch++});
</script>
<template>
<section class="rewrite-panel" aria-label="情景表达改写">
 <div class="section-title"><div><h2>情景表达改写</h2><p class="sub">保留原意，根据沟通对象与场合重新表达。</p></div><button type="button" class="quiet" :disabled="busy||diagnosticBusy" @click="back">返回语义辨析</button></div>
 <p v-if="error" role="alert" class="error">{{error}}</p><p v-if="notice" role="status" class="sub">{{notice}}</p>
 <RewriteDiagnosticPanel v-if="archiveOpen" @back="closeArchive" @busy="diagnosticBusy=$event"/>
 <div v-else-if="!task&&!result">
  <div class="row rewrite-controls"><label>目标语域 <select v-model="kind" :disabled="loading||busy"><option value="all">全部</option><option v-for="(label,key) in labels" :key="key" :value="key">{{label}}</option></select></label><button type="button" class="quiet" :disabled="loading||busy" @click="load">刷新</button><button type="button" class="quiet" :disabled="busy" @click="historyOpen=!historyOpen">{{historyOpen?'返回任务列表':'查看历史'}}</button><button type="button" class="quiet" :disabled="busy||loading" @click="archiveOpen=true">个人错误档案</button></div>
  <LoadingSkeleton v-if="loading" layout="list" label="正在读取任务与自评记录" />
  <div class="rewrite-stats"><article v-for="stat in stats" :key="stat.kind"><strong>{{labels[stat.kind]}}</strong><small>提交 {{stat.submitted}} 次 · 待自评 {{stat.pending}}</small><small>需重练 {{stat.retry}} · 基本符合 {{stat.mostly}} · 独立表达 {{stat.comfortable}}</small></article></div>
  <template v-if="historyOpen"><h3>最近提交记录（最多 50 条）</h3><p v-if="!visibleHistory.length&&!loading" class="sub">暂无记录。</p><div class="rewrite-list"><button v-for="row in visibleHistory" :key="row.id" type="button" class="quiet" :disabled="busy" @click="show(row)"><strong>{{row.title}} · {{labels[row.kind]}}</strong><small>{{row.rating?ratings[row.rating]:'待自评'}} · {{new Date(row.createdAt).toLocaleString()}}</small><span class="preview" lang="en">{{row.response}}</span></button></div></template>
  <template v-else><p class="sub">待自评、需要重练的任务优先排列。完成后可在历史中恢复自评。</p><div class="rewrite-list"><button v-for="item in relevant" :key="item.id" type="button" class="quiet" :disabled="loading||busy" @click="start(item)"><strong>{{item.title}}</strong><small>{{labels[item.kind]}} · 建议 {{item.level}}</small><span lang="en">{{item.source}}</span></button></div></template>
 </div>
 <article v-if="task&&!result" class="rewrite-detail"><div class="row rewrite-controls"><h3>{{task.title}}</h3><span class="sub">{{labels[task.kind]}} · 建议 {{task.level}}</span></div><p class="source" lang="en">{{task.source}}</p><p>{{task.instruction}}</p><ul><li v-for="criterion in task.criteria" :key="criterion">{{criterion}}</li></ul>
  <form @submit.prevent="submit"><label>你的英文改写<textarea v-model="response" :disabled="busy||pending!==null" maxlength="2000" rows="5" placeholder="写出完整句子…"></textarea></label><p class="sub">{{response.length}} / 2000 字符 · 提交后显示参考表达</p><div class="row rewrite-controls"><button type="submit" :disabled="busy||!response.trim()">{{pending!==null?'重试提交':'提交并查看参考'}}</button><button type="button" class="quiet" :disabled="busy||diagnosticBusy" @click="clear">返回任务</button></div></form>
 </article>
 <article v-if="result&&!archiveOpen" class="rewrite-detail"><div class="row rewrite-controls"><h3>{{result.title}}</h3><span class="sub">{{labels[result.kind]}} · 建议 {{result.level}}</span></div><p class="sub">原句</p><p class="source" lang="en">{{result.source}}</p><p>{{result.instruction}}</p><h4>你的表达</h4><p class="response" lang="en">{{result.response}}</p><h4>参考表达（两种）</h4><div v-for="reference in result.references" :key="reference" class="reference" lang="en">{{reference}}</div><p>{{result.note}}</p><button v-if="!diagnosticOpen" type="button" class="quiet" :disabled="busy" @click="diagnosticOpen=true">智能纠错与诊断</button><RewriteDiagnosticPanel v-else :key="result.id" :attempt-id="result.id" :original="result.response" @back="closeDiagnostic" @busy="diagnosticBusy=$event"/>
  <template v-if="!result.rating"><h4>对照自评</h4><p class="sub">逐项核对自己的表达；勾选代表你认为已达到要求，不是机器评分。</p><label v-for="(criterion,i) in result.criteria" :key="criterion" class="check"><input v-model="checks[i]" type="checkbox" :disabled="busy">{{criterion}}</label><div class="row rewrite-controls"><button type="button" class="quiet" :disabled="busy||diagnosticBusy" @click="rate('retry')">需要重练</button><button type="button" class="quiet" :disabled="busy||diagnosticBusy" @click="rate('mostly')">基本符合</button><button type="button" :disabled="busy||diagnosticBusy||!checks.every(Boolean)" @click="rate('comfortable')">可以独立表达</button></div><p class="sub">暂时离开也会保留已提交的改写，之后可在历史中自评。</p></template>
  <p v-else class="sub">已保存自评：{{ratings[result.rating]}}</p>
  <div class="row rewrite-controls"><button type="button" :disabled="busy||diagnosticBusy||!tasks.some(t=>t.id===result?.taskId)" @click="retry">再写一遍</button><button type="button" class="quiet" :disabled="busy||diagnosticBusy" @click="clear">返回任务</button></div>
 </article>
 <p class="sub">参考表达为项目原创示例。自由改写允许多种合理答案；系统保存原文与自主评价，不自动判定 IELTS 分数；仅在主动启用智能诊断并明确同意时向所选模型发送当前任务与回答。</p>
</section>
</template>
<style scoped>
.rewrite-panel{min-width:0}.rewrite-controls{flex-wrap:wrap;align-items:center;gap:8px;margin:8px 0}.rewrite-stats,.rewrite-list{display:grid;grid-template-columns:repeat(auto-fit,minmax(180px,1fr));gap:8px;margin:12px 0}.rewrite-stats article,.rewrite-detail{border:1px solid #8884;border-radius:8px;padding:14px;overflow-wrap:anywhere}.rewrite-stats article,.rewrite-list button{display:grid;gap:5px;text-align:left;white-space:normal}.rewrite-list button{overflow-wrap:anywhere}.preview{white-space:pre-wrap;display:-webkit-box;-webkit-line-clamp:2;-webkit-box-orient:vertical;overflow:hidden}.rewrite-detail textarea{display:block;box-sizing:border-box;width:100%;margin:6px 0;resize:vertical}.source,.response,.reference{white-space:pre-wrap;overflow-wrap:anywhere;padding:10px;border:1px solid #8884;border-radius:6px}.reference{margin:8px 0}.check{display:flex;align-items:center;gap:8px;margin:8px 0}.check input{flex:none}.error{color:#b42318}
</style>
