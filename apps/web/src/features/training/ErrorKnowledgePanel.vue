<script setup lang="ts">
import LoadingSkeleton from '../../shared/components/LoadingSkeleton.vue';
import {computed,onMounted,onUnmounted,ref,watch} from 'vue';
import GrammarPathPanel from './GrammarPathPanel.vue';
type Stage={stage:number;correct:boolean|null;answeredAt:string|null};
type Topic={id:string;title:string;rule:string;issueCount:number;rewriteCount:number;initialCorrect:boolean|null;initialIssued:boolean;attempts:Stage[];plan:{status:'locked'|'scheduled'|'due'|'pending'|'finished';stage:number;dueAt:string|null}};
type Report={scanned:number;total:number;unmatched:number;topics:Topic[]};
type Question={id:string;topicId:string;stage:number;prompt:string;options:string[]};
type Feedback=Question&{selected:number;answer:number;correct:boolean;explanation:string;example:string;answeredAt:string};
const emit=defineEmits<{back:[];busy:[value:boolean]}>();
const report=ref<Report|null>(null),loading=ref(true),busy=ref(false),error=ref(''),filter=ref<'all'|'evidence'|'due'>('all');
const grammarOpen=ref(false),grammarBusy=ref(false);
watch(grammarBusy,v=>emit('busy',v),{flush:'sync'});
const question=ref<Question|null>(null),feedback=ref<Feedback|null>(null),selected=ref<number|null>(null);
const topics=computed(()=>{
 const rows=report.value?.topics||[];
 const rank=(t:Topic)=>t.plan.status==='pending'||t.plan.status==='due'?0:t.initialCorrect===false?1:t.issueCount>0?2:t.initialIssued?3:4;
 return rows.filter(t=>filter.value==='all'||(filter.value==='evidence'?t.issueCount>0||t.initialIssued:t.plan.status==='due'||t.plan.status==='pending')).slice().sort((a,b)=>rank(a)-rank(b)||b.rewriteCount-a.rewriteCount);
});
const due=computed(()=>report.value?.topics.filter(t=>t.plan.status==='due'||t.plan.status==='pending').length||0);
let active=true,epoch=0;
watch(busy,v=>emit('busy',v),{flush:'sync'});
async function api<T>(path:string,body?:unknown):Promise<T>{
 const r=await fetch('/api/register-rewrite/error-knowledge'+path,body===undefined?{}:{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify(body)});
 const d=await r.json();if(!r.ok)throw Error(Array.isArray(d.message)?d.message.join('；'):d.message||'请求失败');return d;
}
async function load(){
 const token=++epoch;loading.value=true;error.value='';
 try{const data=await api<Report>('');if(active&&token===epoch)report.value=data}
 catch(e){if(active&&token===epoch)error.value=e instanceof Error?e.message:'读取失败'}finally{if(active&&token===epoch)loading.value=false}
}
function status(t:Topic){
 if(t.plan.status==='finished')return '两次检测已完成';
 if(t.plan.status==='pending')return '可恢复未答题';
 if(t.plan.status==='due')return '第 '+t.plan.stage+' 次检测已到期';
 if(t.plan.status==='scheduled')return '第 '+t.plan.stage+' 次 · '+(t.plan.dueAt?new Date(t.plan.dueAt).toLocaleString():'');
 return t.initialIssued?'先完成首次迁移题':t.issueCount?'先在错误训练中做首次迁移':'暂无符合规则的证据';
}
function evidence(t:Topic){return t.initialCorrect===null?'尚无首次迁移结果':t.initialCorrect?'首次迁移正确':'首次迁移答错'}
async function start(topic:Topic){
 if(busy.value||loading.value)return;
 busy.value=true;error.value='';
 try{const row=await api<Question>('/next',{topicId:topic.id});if(active){question.value=row;feedback.value=null;selected.value=null}}
 catch(e){if(active)error.value=e instanceof Error?e.message:'加载失败，请刷新'}finally{if(active)busy.value=false}
}
async function answer(index:number){
 if(busy.value||!question.value||feedback.value||selected.value!==null&&selected.value!==index)return;
 selected.value=index;busy.value=true;error.value='';
 try{const row=await api<Feedback>('/answers',{id:question.value.id,selected:index});if(active)feedback.value=row}
 catch(e){if(active)error.value='提交未确认，请重试同一选项：'+(e instanceof Error?e.message:'请求失败')}finally{if(active)busy.value=false}
}
function canLeave(){return !busy.value&&(!question.value||!!feedback.value||window.confirm('暂时离开检测？未答题可恢复。'))}
function finish(){if(!canLeave())return;question.value=null;feedback.value=null;selected.value=null;void load()}
function back(){if(canLeave())emit('back')}
onMounted(()=>void load());onUnmounted(()=>{active=false;epoch++;emit('busy',false)});
</script>
<template>
<GrammarPathPanel v-if="grammarOpen" @back="grammarOpen=false;void load()" @busy="grammarBusy=$event"/>
<section v-else class="knowledge" aria-label="个人知识点地图">
 <div class="row controls"><h3>个人知识点地图</h3><button class="quiet" type="button" :disabled="busy" @click="back">返回错误训练</button></div>
 <p v-if="error" role="alert" class="error">{{error}}</p>
 <template v-if="!question">
  <button type="button" :disabled="busy||loading" @click="grammarOpen=true">进入语法知识树</button>
  <p class="sub">根据明确匹配的已确认建议归类，展示实际记录与延迟测试。没有证据的知识点保留为未评估。</p>
  <div class="row controls"><label>知识点范围 <select v-model="filter" :disabled="busy||loading"><option value="all">全部</option><option value="evidence">已有证据</option><option value="due">到期与待答</option></select></label><button class="quiet" type="button" :disabled="busy||loading" @click="load">刷新</button></div>
  <LoadingSkeleton v-if="loading&&!report" layout="list" label="正在读取学习证据" /><LoadingSkeleton v-else-if="loading" layout="lines" :rows="1" label="正在刷新学习证据，保留上次结果"/>
  <template v-if="report">
   <div class="metrics"><article><small>预设知识点</small><strong>{{report.topics.length}}</strong></article><article><small>有匹配建议</small><strong>{{report.topics.filter(t=>t.issueCount>0).length}}</strong></article><article><small>到期／待答</small><strong>{{due}}</strong></article><article><small>未匹配建议</small><strong>{{report.unmatched}}</strong></article></div>
   <p class="sub">已扫描最近 {{report.scanned}} / {{report.total}} 条确认建议。首次迁移后至少 24 小时进行第一次检测；答对后至少 7 天、答错后至少 1 天进行第二次检测。</p>
   <p v-if="!topics.length" class="sub">当前范围暂无知识点。</p>
   <article v-for="topic in topics" :key="topic.id" class="topic">
    <div class="row controls"><strong>{{topic.title}}</strong><span class="sub">{{topic.issueCount}} 条建议 · {{topic.rewriteCount}} 次不同改写</span></div>
    <p>{{topic.rule}}</p><p class="sub">{{evidence(topic)}}</p>
    <div class="stage-row"><div v-for="stage in [1,2]" :key="stage"><small>第 {{stage}} 次延迟检测</small><strong>{{topic.attempts.find(x=>x.stage===stage)?.correct===true?'正确':topic.attempts.find(x=>x.stage===stage)?.correct===false?'答错':topic.attempts.some(x=>x.stage===stage)?'待答':'尚无结果'}}</strong></div></div>
    <p class="sub">{{status(topic)}}</p><button v-if="topic.plan.status==='due'||topic.plan.status==='pending'" type="button" :disabled="loading||busy" @click="start(topic)">{{topic.plan.status==='pending'?'恢复检测':'开始延迟检测'}}</button>
   </article>
  </template>
 </template>
 <article v-else class="topic"><p class="sub">第 {{question.stage}} 次延迟检测</p><h4 lang="en">{{question.prompt}}</h4><div class="options"><button v-for="(option,i) in question.options" :key="i" type="button" class="quiet" :disabled="busy||!!feedback||selected!==null&&selected!==i" :aria-pressed="selected===i" @click="answer(i)">{{option}}</button></div><div v-if="feedback" role="status"><h4>{{feedback.correct?'回答正确':'参考答案：'+feedback.options[feedback.answer]}}</h4><p>{{feedback.explanation}}</p><p lang="en">{{feedback.example}}</p></div><button class="quiet" type="button" :disabled="busy" @click="finish">{{feedback?'返回地图':'暂时离开'}}</button></article>
 <p class="sub">两阶段检测使用预设不同语境，结果仅代表对应题目的识别表现。无外部模型调用，不修改个人星级或 FSRS。</p>
</section>
</template>
<style scoped>
.knowledge{min-width:0;overflow-wrap:anywhere}.controls{align-items:center;flex-wrap:wrap;gap:8px;margin:8px 0}.controls h3{margin:0}.metrics,.stage-row{display:grid;grid-template-columns:repeat(auto-fit,minmax(130px,1fr));gap:8px;margin:12px 0}.metrics article,.stage-row>div,.topic{border:1px solid #8884;border-radius:8px;padding:12px}.metrics article,.stage-row>div{display:grid;gap:4px}.topic{margin:8px 0}.options{display:grid;gap:8px;margin:12px 0}.options button{text-align:left;white-space:normal}.options button[aria-pressed=true]{outline:2px solid currentColor;outline-offset:-2px}.error{color:#b42318}
</style>
