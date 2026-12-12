<script setup lang="ts">
import LoadingSkeleton from '../../shared/components/LoadingSkeleton.vue';
import {computed,onMounted,onUnmounted,ref,watch} from 'vue';
import ErrorKnowledgePanel from './ErrorKnowledgePanel.vue';
type Kind='grammar'|'collocation'|'meaning'|'register'|'spelling';
type Mode='recall'|'transfer-first'|'transfer-review';
type Group={id:string;kind:Kind;quote:string;replacement:string;reason:string;title:string;attemptCount:number;suggestionCount:number;recall:boolean;lastRecall:boolean|null;transfer:'unavailable'|'available'|'pending'|'completed';firstCorrect:boolean|null};
type Stat={mode:Mode;issued:number;answered:number;correct:number};
type Catalog={scanned:number;total:number;groups:Group[];stats:Stat[]};
type Question={id:string;issueId:string;kind:Kind;mode:Mode;questionId:string;prompt:string;options:string[]};
type Feedback=Question&{selected:number;answer:number;correct:boolean;explanation:string;example:string};
const emit=defineEmits<{back:[];busy:[value:boolean]}>();
const labels:Record<Kind,string>={grammar:'语法',collocation:'搭配',meaning:'语义',register:'语域',spelling:'拼写'};
const modes:Record<Mode,string>={recall:'原句回练','transfer-first':'首次新语境测试','transfer-review':'新语境重复回练'};
const catalog=ref<Catalog|null>(null),kind=ref<Kind|'all'>('all'),recurring=ref(false),page=ref(1),loading=ref(true),busy=ref(false),error=ref(''),notice=ref('');
const question=ref<Question|null>(null),feedback=ref<Feedback|null>(null),choice=ref<number|null>(null);
const knowledgeOpen=ref(false),knowledgeBusy=ref(false);
watch(knowledgeBusy,v=>emit('busy',v),{flush:'sync'});
const pageSize=15;
const filtered=computed(()=>catalog.value?.groups.filter(g=>(kind.value==='all'||g.kind===kind.value)&&(!recurring.value||g.attemptCount>1))||[]);
const pages=computed(()=>Math.max(1,Math.ceil(filtered.value.length/pageSize)));
const visible=computed(()=>filtered.value.slice((page.value-1)*pageSize,page.value*pageSize));
watch([kind,recurring],()=>page.value=1);
watch(busy,value=>emit('busy',value),{flush:'sync'});
let active=true,epoch=0;
async function api<T>(path:string,body?:unknown):Promise<T>{
 const r=await fetch('/api/register-rewrite/error-drills'+path,body===undefined?{}:{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify(body)});
 const d=await r.json();if(!r.ok)throw Error(Array.isArray(d.message)?d.message.join('；'):d.message||'请求失败');return d;
}
async function load(){
 const token=++epoch;loading.value=true;error.value='';
 try{const data=await api<Catalog>('/catalog');if(!active||token!==epoch)return;catalog.value=data;page.value=Math.min(page.value,pages.value)}
 catch(e){if(active&&token===epoch)error.value=e instanceof Error?e.message:'读取失败'}finally{if(active&&token===epoch)loading.value=false}
}
async function start(group:Group,mode:Mode){
 if(busy.value||loading.value)return;
 busy.value=true;error.value='';notice.value='';
 try{const data=await api<Question>('/next',{issueId:group.id,mode});if(active){question.value=data;feedback.value=null;choice.value=null}}
 catch(e){if(active)error.value=e instanceof Error?e.message:'加载失败，请刷新队列'}finally{if(active)busy.value=false}
}
async function submit(i:number){
 if(busy.value||!question.value||feedback.value||choice.value!==null&&choice.value!==i)return;
 choice.value=i;busy.value=true;error.value='';
 try{const data=await api<Feedback>('/answers',{id:question.value.id,selected:i});if(active)feedback.value=data}
 catch(e){if(active)error.value='提交未确认，请重试同一选项：'+(e instanceof Error?e.message:'请求失败')}finally{if(active)busy.value=false}
}
function canLeave(){return !busy.value&&(!question.value||!!feedback.value||window.confirm('离开此题？未答记录可以从训练队列恢复。'))}
function finish(){if(!canLeave())return;question.value=null;feedback.value=null;choice.value=null;void load()}
function back(){if(canLeave())emit('back')}
onMounted(()=>void load());onUnmounted(()=>{active=false;epoch++;emit('busy',false)});
</script>
<template>
<ErrorKnowledgePanel v-if="knowledgeOpen" @back="knowledgeOpen=false;void load()" @busy="knowledgeBusy=$event"/>
<section v-else class="error-drill-panel" aria-label="个人错误专项训练">
 <div class="row controls"><h3>个人错误专项训练</h3><button type="button" class="quiet" :disabled="busy" @click="back">返回错误档案</button></div>
 <p v-if="error" class="error" role="alert">{{error}}</p><p v-if="notice" class="sub" role="status">{{notice}}</p>
 <template v-if="!question">
  <button type="button" :disabled="busy||loading" @click="knowledgeOpen=true">个人知识点地图与延迟检测</button>
  <p class="sub">从人工确认的建议中优先回练上次答错、尚未练习的修改组合；同一组合在不同原改写记录中重复出现才计为重复记录。</p>
  <div class="row controls"><label>错误类别 <select v-model="kind" :disabled="busy||loading"><option value="all">全部</option><option v-for="(label,key) in labels" :key="key" :value="key">{{label}}</option></select></label><label class="check"><input v-model="recurring" type="checkbox" :disabled="busy||loading">仅重复出现</label><button type="button" class="quiet" :disabled="busy||loading" @click="load">刷新队列</button></div>
  <LoadingSkeleton v-if="loading&&!catalog" layout="list" label="正在读取训练记录" /><LoadingSkeleton v-else-if="loading" layout="lines" :rows="1" label="正在刷新训练队列，保留上次结果"/>
  <template v-if="catalog">
   <div class="metrics"><article v-for="stat in catalog.stats" :key="stat.mode"><strong>{{modes[stat.mode]}}</strong><span>{{stat.correct}} / {{stat.answered}} 正确</span><small>{{stat.issued-stat.answered}} 道未答</small></article></div>
   <p class="sub">已扫描最近 {{catalog.scanned}} / {{catalog.total}} 条确认建议，当前 {{filtered.length}} 个修改组合。重复次数仅覆盖该扫描范围。</p>
   <p v-if="!visible.length&&!loading" class="sub">暂无符合条件的训练项。先在智能诊断中确认需要练习的建议。</p>
   <article v-for="group in visible" :key="group.id" class="drill-item">
    <div class="row controls"><strong>{{labels[group.kind]}} · {{group.title}}</strong><span class="sub">{{group.attemptCount}} 次不同改写 · {{group.suggestionCount}} 条建议</span></div>
    <div class="pair"><span lang="en">{{group.quote}}</span><span aria-hidden="true">→</span><strong lang="en">{{group.replacement||'（删除片段）'}}</strong></div><p>{{group.reason}}</p>
    <p class="sub">原句回练：{{group.lastRecall===null?'暂无近期作答':group.lastRecall?'最近答对':'最近答错'}} · 新语境：{{group.transfer==='unavailable'?'暂无匹配规则':group.transfer==='pending'?'首次待作答':group.transfer==='available'?'可首次测试':group.firstCorrect?'首次正确':'首次答错'}}</p>
    <div class="row controls"><button type="button" class="quiet" :disabled="busy||loading||!group.recall" @click="start(group,'recall')">回练原句</button><button v-if="group.transfer==='available'||group.transfer==='pending'" type="button" :disabled="busy||loading" @click="start(group,'transfer-first')">{{group.transfer==='pending'?'恢复首次测试':'新语境测试'}}</button><button v-if="group.transfer==='completed'" type="button" :disabled="busy||loading" @click="start(group,'transfer-review')">新语境回练</button></div>
   </article>
   <div class="row controls"><button type="button" class="quiet" :disabled="busy||loading||page<=1" @click="page--">上一页</button><span>{{page}} / {{pages}}</span><button type="button" class="quiet" :disabled="busy||loading||page>=pages" @click="page++">下一页</button></div>
  </template>
 </template>
 <article v-else class="drill-item">
  <p class="sub">{{modes[question.mode]}} · {{labels[question.kind]}}</p>
  <p>{{question.mode==='recall'?'选择此前确认的修改片段。':'根据当前完整语境选择恰当表达。'}}</p>
  <h4 class="prompt" lang="en">{{question.prompt}}</h4>
  <div class="options"><button v-for="(option,i) in question.options" :key="i" type="button" class="quiet" :disabled="busy||!!feedback||choice!==null&&choice!==i" :aria-pressed="choice===i" @click="submit(i)">{{option}}</button></div>
  <div v-if="feedback" role="status"><h4>{{feedback.correct?'回答正确':'参考选项：'+feedback.options[feedback.answer]}}</h4><p>{{feedback.explanation}}</p><p lang="en">{{feedback.example}}</p><p v-if="feedback.mode==='recall'" class="sub">仅替换此处确认片段，句子其他部分可能仍需修订。</p></div>
  <button type="button" class="quiet" :disabled="busy" @click="finish">{{feedback?'返回训练队列':'暂时离开'}}</button>
 </article>
 <p class="sub">首次迁移仅指本站该题首次作答；重复回练成绩独立。重复出现的修改组合代表历史记录，不等同真实复发率。迁移题为有限的预设规则，无模型调用或星级修改。</p>
</section>
</template>
<style scoped>
.error-drill-panel{min-width:0;overflow-wrap:anywhere}.controls{align-items:center;flex-wrap:wrap;gap:8px;margin:8px 0}.controls h3{margin:0}.check{display:flex;align-items:center;gap:6px}.metrics{display:grid;grid-template-columns:repeat(auto-fit,minmax(145px,1fr));gap:8px;margin:12px 0}.metrics article,.drill-item{border:1px solid #8884;border-radius:8px;padding:12px}.metrics article{display:grid;gap:4px}.drill-item{margin:8px 0}.pair{display:flex;gap:8px;flex-wrap:wrap;align-items:center}.prompt{white-space:pre-wrap;font-size:1.1rem}.options{display:grid;gap:8px;margin:12px 0}.options button{white-space:normal;text-align:left}.options button[aria-pressed=true]{outline:2px solid currentColor;outline-offset:-2px}.error{color:#b42318}
</style>
