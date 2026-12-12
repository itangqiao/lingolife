<script setup lang="ts">
import LoadingSkeleton from '../../shared/components/LoadingSkeleton.vue';
import {computed,onMounted,onUnmounted,ref,watch} from 'vue';
import ErrorDrillPanel from './ErrorDrillPanel.vue';
type Kind='grammar'|'collocation'|'meaning'|'register'|'spelling';
type Issue={id:string;index:number;kind:Kind;quote:string;replacement:string;reason:string;start:number;end:number;status:'pending'|'accepted'|'dismissed';createdAt:string;reviewedAt:string|null};
type Diagnosis={id:string;attemptId:string;provider:'api'|'codex';summary:string;revision:string;issues:Issue[];createdAt:string};
type Entry=Issue&{diagnostic:{attemptId:string;attempt:{title:string;kind:string}}};
type Archive={counts:{kind:Kind;accepted:number;pending:number;dismissed:number}[];entries:Entry[]};
const props=defineProps<{attemptId?:string;original?:string}>();
const emit=defineEmits<{back:[];busy:[value:boolean]}>();
const labels:Record<Kind,string>={grammar:'语法',collocation:'搭配',meaning:'语义',register:'语域',spelling:'拼写'};
const diagnosis=ref<Diagnosis|null>(null),archive=ref<Archive|null>(null),filter=ref<Kind|'all'>('all'),provider=ref<'api'|'codex'>('codex'),consent=ref(false),loading=ref(true),busy=ref(false),error=ref(''),notice=ref('');
const drillsOpen=ref(false),drillBusy=ref(false);
watch(drillBusy,value=>emit('busy',value),{flush:'sync'});
const entries=computed(()=>archive.value?.entries.filter(x=>filter.value==='all'||x.kind===filter.value)||[]);
let active=true,epoch=0;
watch(busy,value=>emit('busy',value),{flush:'sync'});
async function api<T>(path:string,body?:unknown):Promise<T>{
 const r=await fetch('/api/register-rewrite/diagnostics'+path,body===undefined?{}:{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify(body)});
 const d=await r.json();if(!r.ok)throw Error(Array.isArray(d.message)?d.message.join('；'):d.message||'请求失败');return d;
}
async function load(){
 const token=++epoch;loading.value=true;error.value='';
 try{if(props.attemptId){const row=await api<Diagnosis|null>('/'+encodeURIComponent(props.attemptId));if(active&&token===epoch)diagnosis.value=row}else{const rows=await api<Archive>('/archive');if(active&&token===epoch)archive.value=rows}}
 catch(e){if(active&&token===epoch)error.value=e instanceof Error?e.message:'读取失败'}finally{if(active&&token===epoch)loading.value=false}
}
async function analyze(){
 if(!props.attemptId||busy.value||loading.value||diagnosis.value||!consent.value)return;
 const id=props.attemptId;busy.value=true;error.value='';notice.value='';
 try{const row=await api<Diagnosis>('/'+encodeURIComponent(id)+'/analyze',{provider:provider.value,consent:true});if(active&&props.attemptId===id){diagnosis.value=row;consent.value=false}}
 catch(e){if(active)error.value=e instanceof Error?e.message:'诊断失败'}finally{if(active)busy.value=false}
}
async function review(issue:Issue,status:'accepted'|'dismissed'){
 if(!props.attemptId||busy.value||issue.status!=='pending'||!diagnosis.value)return;
 const id=props.attemptId;busy.value=true;error.value='';notice.value='';
 try{const row=await api<Issue>('/'+encodeURIComponent(id)+'/review',{index:issue.index,status});if(active&&props.attemptId===id&&diagnosis.value){diagnosis.value.issues=diagnosis.value.issues.map(x=>x.index===row.index?row:x);notice.value=status==='accepted'?'已加入个人错误档案。':'已忽略该建议。'}}
 catch(e){if(active)error.value=e instanceof Error?e.message:'审核失败，请刷新核对'}finally{if(active)busy.value=false}
}
onMounted(()=>void load());onUnmounted(()=>{active=false;epoch++;emit('busy',false)});
</script>
<template>
<ErrorDrillPanel v-if="drillsOpen" @back="drillsOpen=false" @busy="drillBusy=$event"/>
<section v-else class="diagnostic-panel" :aria-label="attemptId?'智能改写诊断':'个人表达错误档案'">
 <div class="row diagnostic-controls"><h3>{{attemptId?'智能改写诊断':'个人表达错误档案'}}</h3><button type="button" class="quiet" :disabled="busy" @click="emit('back')">返回</button><button type="button" class="quiet" :disabled="busy||loading" @click="load">刷新</button></div>
 <p v-if="error" role="alert" class="error">{{error}}</p><p v-if="notice" role="status" class="sub">{{notice}}</p><LoadingSkeleton v-if="loading&&!diagnosis&&!archive" layout="list" label="正在读取诊断记录" /><LoadingSkeleton v-else-if="loading" layout="lines" :rows="1" label="正在刷新诊断记录，保留上次结果"/>
 <template v-if="attemptId">
  <p v-if="original" class="original" lang="en">{{original}}</p>
  <template v-if="!diagnosis&&!loading">
   <p>选择现有模型服务。仅发送本次改写原文、题目、目标语域和要求；调用可能消耗模型额度或产生 API 费用。</p>
   <div class="row diagnostic-controls"><label>模型来源 <select v-model="provider" :disabled="busy"><option value="codex">Codex CLI</option><option value="api">已配置第三方 API</option></select></label></div>
   <label class="consent"><input type="checkbox" v-model="consent" :disabled="busy">我同意向所选模型发送本次任务和回答以获得诊断。</label>
   <button type="button" :disabled="busy||!consent" @click="analyze">{{busy?'正在诊断…':'生成智能诊断'}}</button>
  </template>
  <template v-if="diagnosis">
   <p class="sub">{{diagnosis.provider==='codex'?'Codex CLI':'第三方 API'}} · {{new Date(diagnosis.createdAt).toLocaleString()}} · AI 建议需核对</p>
   <p>{{diagnosis.summary}}</p><h4>建议表达</h4><p class="revision" lang="en">{{diagnosis.revision}}</p>
   <h4>逐项核对</h4><p v-if="!diagnosis.issues.length" class="sub">模型未提出具体修改项，仍可自行检查语义与语域。</p>
   <article v-for="issue in diagnosis.issues" :key="issue.id" class="issue">
    <div class="row diagnostic-controls"><strong>{{labels[issue.kind]}}</strong><span class="sub">{{issue.status==='accepted'?'已确认':issue.status==='dismissed'?'已忽略':'待审核'}}</span></div>
    <div class="comparison"><div><small>原文片段</small><p lang="en">{{issue.quote}}</p></div><div><small>建议替换</small><p lang="en">{{issue.replacement||'（删除该片段）'}}</p></div></div>
    <p>{{issue.reason}}</p>
    <div v-if="issue.status==='pending'" class="row diagnostic-controls"><button type="button" :disabled="busy" @click="review(issue,'accepted')">确认并记入档案</button><button type="button" class="quiet" :disabled="busy" @click="review(issue,'dismissed')">忽略建议</button></div>
   </article>
  </template>
 </template>
 <template v-else-if="archive">
  <button type="button" :disabled="busy||loading" @click="drillsOpen=true">个人错误专项训练</button>
  <p class="sub">仅统计用户确认的建议；AI 提议、待审核和忽略项分别保留。确认数量代表已记录的建议次数，不代表错误率。</p>
  <div class="archive-stats"><button type="button" class="quiet" :aria-pressed="filter==='all'" @click="filter='all'">全部类别</button><button v-for="count in archive.counts" :key="count.kind" type="button" class="quiet" :aria-pressed="filter===count.kind" @click="filter=count.kind"><strong>{{labels[count.kind]}}</strong><small>已确认 {{count.accepted}} · 待审核 {{count.pending}} · 忽略 {{count.dismissed}}</small></button></div>
  <p class="sub">最近 100 条已确认建议（当前类别筛选）</p><p v-if="!entries.length" class="sub">暂无符合条件的确认记录。</p>
  <article v-for="entry in entries" :key="entry.id" class="issue"><div class="row diagnostic-controls"><strong>{{labels[entry.kind]}}</strong><span class="sub">{{entry.diagnostic.attempt.title}} · {{entry.reviewedAt?new Date(entry.reviewedAt).toLocaleDateString():''}}</span></div><div class="comparison"><div><small>原文</small><p lang="en">{{entry.quote}}</p></div><div><small>建议</small><p lang="en">{{entry.replacement||'（删除该片段）'}}</p></div></div><p>{{entry.reason}}</p></article>
 </template>
 <p class="sub">原答案、自评与学习星级独立保留。模型建议可能有误，审核记录不会自动改写原文或生成 IELTS 分数。</p>
</section>
</template>
<style scoped>
.diagnostic-panel{min-width:0;border:1px solid #8884;border-radius:8px;padding:12px;margin:12px 0;overflow-wrap:anywhere}.diagnostic-controls{align-items:center;flex-wrap:wrap;gap:8px;margin:8px 0}.diagnostic-controls h3{margin:0}.consent{display:flex;align-items:flex-start;gap:8px;margin:12px 0}.consent input{flex:none}.original,.revision,.issue{border:1px solid #8884;border-radius:6px;padding:10px;white-space:pre-wrap}.issue{margin:10px 0}.comparison{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:8px}.comparison>div{border:1px solid #8884;border-radius:6px;padding:8px;min-width:0}.comparison small{opacity:.7}.comparison p{margin:5px 0;white-space:pre-wrap}.archive-stats{display:grid;grid-template-columns:repeat(auto-fit,minmax(145px,1fr));gap:8px;margin:10px 0}.archive-stats button{display:grid;text-align:left;gap:4px;white-space:normal}.archive-stats button[aria-pressed=true]{outline:2px solid currentColor;outline-offset:-2px}.error{color:#b42318}@media(max-width:550px){.comparison{grid-template-columns:1fr}}
</style>
