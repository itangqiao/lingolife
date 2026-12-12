<script setup lang="ts">
import LoadingSkeleton from '../../../components/LoadingSkeleton.vue';
import {computed,onMounted,onUnmounted,ref} from 'vue';
import FormationTransferPanel from '../../training/components/FormationTransferPanel.vue';
import FormationVocabularyPanel from './FormationVocabularyPanel.vue';
type Kind='prefix'|'suffix';
type Lesson={id:string;affix:string;kind:Kind;from:string;to:string;rule:string;base:string;derived:string;breakdown:string;note:string;example:string;translation:string};
type Question={id:string;kind:Kind;prompt:string;options:string[];base:string;to:string};
type Feedback={correct:boolean;answer:number;base:string;derived:string;breakdown:string;note:string;example:string;translation:string};
type Stat={kind:Kind;total:number;correct:number};
const emit=defineEmits<{back:[]}>();
const transferOpen=ref(false),analysisOpen=ref(false);
const lessons=ref<Lesson[]>([]),stats=ref<Stat[]>([]),kind=ref<'all'|Kind>('all'),selected=ref(''),loading=ref(true),busy=ref(false),error=ref(''),statsError=ref(''),mode=ref<'study'|'quiz'>('study');
const queue=ref<Question[]>([]),index=ref(0),choice=ref<number|null>(null),feedback=ref<Feedback|null>(null),attemptId=ref(''),answered=ref(0),correct=ref(0);
const labels={prefix:'前缀',suffix:'后缀'};
const parts:Record<string,string>={noun:'名词',verb:'动词',adjective:'形容词',adverb:'副词'};
const filtered=computed(()=>lessons.value.filter(l=>kind.value==='all'||l.kind===kind.value));
const current=computed(()=>filtered.value.find(l=>l.id===selected.value)||filtered.value[0]);
const question=computed(()=>queue.value[index.value]);
let active=true;
async function api<T>(path:string,body?:unknown):Promise<T>{
 const r=await fetch('/api/word-formation'+path,body===undefined?{}:{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify(body)});
 const d=await r.json();if(!r.ok)throw Error(Array.isArray(d.message)?d.message.join('；'):d.message||'请求失败');return d;
}
async function refreshStats(){statsError.value='';try{const rows=await api<Stat[]>('/stats');if(active)stats.value=rows}catch{if(active)statsError.value='暂时无法读取历史成绩。'}}
async function load(){loading.value=true;error.value='';try{const rows=await api<Lesson[]>('/lessons');if(active){lessons.value=rows;selected.value=rows[0]?.id||''}}catch(e){if(active)error.value=e instanceof Error?e.message:'读取失败'}finally{if(active)loading.value=false}await refreshStats()}
function reset(){choice.value=null;feedback.value=null;attemptId.value=crypto.randomUUID();error.value=''}
async function start(lessonId?:string){
 if(busy.value)return;busy.value=true;error.value='';
 try{const rows=await api<Question[]>('/questions?kind='+kind.value+(lessonId?'&lessonId='+encodeURIComponent(lessonId):''));if(!rows.length)throw Error('暂无练习题');if(!active)return;queue.value=rows;index.value=0;answered.value=0;correct.value=0;reset();mode.value='quiz'}
 catch(e){if(active)error.value=e instanceof Error?e.message:'加载失败'}finally{if(active)busy.value=false}
}
async function submit(i:number){
 if(busy.value||feedback.value||!question.value||(choice.value!==null&&choice.value!==i))return;
 choice.value=i;busy.value=true;error.value='';
 try{const result=await api<Feedback>('/answers',{id:attemptId.value,questionId:question.value.id,selected:i});if(!active)return;feedback.value=result;answered.value++;if(result.correct)correct.value++}
 catch(e){if(active)error.value='保存失败，请重试原答案：'+(e instanceof Error?e.message:'请求失败')}finally{if(active)busy.value=false}
}
function practiceRule(id:string){kind.value='all';selected.value=id;analysisOpen.value=false;void start(id)}
function next(){if(!feedback.value||busy.value)return;index.value++;reset()}
function canLeave(){return !busy.value&&(!question.value||mode.value!=='quiz'||window.confirm('结束本轮练习？已提交的记录会保留。'))}
function finish(){if(!canLeave())return;mode.value='study';error.value='';void refreshStats()}
const transferPanel=ref<InstanceType<typeof FormationTransferPanel>|null>(null);
function hasUnsavedWork(){return busy.value||mode.value==='quiz'&&!!question.value||!!transferPanel.value?.hasUnsavedWork()}
function allowLeave(){return (transferPanel.value?.allowLeave()??true)&&canLeave()}
function back(){if(allowLeave())emit('back')}
defineExpose({hasUnsavedWork,allowLeave});
onMounted(()=>void load());onUnmounted(()=>active=false);
</script>
<template>
<FormationTransferPanel ref="transferPanel" v-if="transferOpen" @back="transferOpen=false"/>
<FormationVocabularyPanel v-else-if="analysisOpen" @back="analysisOpen=false" @practice="practiceRule"/>
<section v-else class="formation" aria-label="构词法专项">
 <div class="section-title"><div><h2>构词法专项</h2><p class="sub">词基、前缀、后缀与词性转换</p></div><button type="button" class="quiet" :disabled="busy" @click="back">返回词族工作台</button></div>
 <p v-if="error" role="alert" class="error">{{error}}</p>
 <template v-if="mode==='study'">
  <div class="row controls"><label>学习类别 <select v-model="kind" :disabled="busy||loading"><option value="all">全部</option><option value="prefix">前缀</option><option value="suffix">后缀</option></select></label><button type="button" :disabled="busy||loading||!filtered.length" @click="start()">开始专项练习</button><button type="button" class="quiet" :disabled="busy||loading" @click="transferOpen=true">构词迁移测试</button><button type="button" class="quiet" :disabled="busy||loading" @click="analysisOpen=true">个人词汇分析</button><button type="button" class="quiet" :disabled="loading||busy" @click="load">刷新</button></div>
  <LoadingSkeleton v-if="loading&&!lessons.length" layout="list" label="正在读取课程" /><LoadingSkeleton v-else-if="loading" layout="lines" :rows="1" label="正在刷新课程"/><p v-if="statsError" class="sub">{{statsError}}</p>
  <div class="row controls"><span v-for="stat in stats" :key="stat.kind" class="sub">{{labels[stat.kind]}} · 历史 {{stat.correct}} / {{stat.total}} 正确</span></div>
  <div class="formation-layout"><div class="affixes"><button v-for="lesson in filtered" :key="lesson.id" type="button" class="quiet" :aria-pressed="current?.id===lesson.id" :disabled="busy" @click="selected=lesson.id"><strong>{{lesson.affix}}</strong><small>{{lesson.base}} → {{lesson.derived}}</small></button></div>
   <article v-if="current" class="lesson"><div class="row controls"><h3>{{current.affix}}</h3><span class="sub">{{labels[current.kind]}}</span></div><p>{{current.rule}}</p><div class="structure"><strong lang="en">{{current.base}}</strong><span aria-hidden="true">→</span><strong lang="en">{{current.derived}}</strong></div><p class="sub">{{parts[current.from]||current.from}} → {{parts[current.to]||current.to}}</p><p class="breakdown" lang="en">{{current.breakdown}}</p><p>{{current.note}}</p><div class="example"><p lang="en">{{current.example}}</p><p class="sub">{{current.translation}}</p></div></article>
  </div>
 </template>
 <template v-else>
  <div class="row controls"><span class="sub">第 {{Math.min(index+1,queue.length)}} / {{queue.length}} 题</span><button type="button" class="quiet" :disabled="busy" @click="finish">结束本轮</button></div>
  <template v-if="question"><p class="sub">词基：{{question.base}} · 目标词性：{{parts[question.to]||question.to}}</p><h3 lang="en">{{question.prompt}}</h3>
   <div class="options"><button v-for="(option,i) in question.options" :key="option" type="button" class="quiet" :aria-pressed="choice===i" :disabled="busy||!!feedback||(choice!==null&&choice!==i)" @click="submit(i)">{{option}}</button></div>
   <article v-if="feedback" class="lesson" role="status"><strong>{{feedback.correct?'回答正确':'正确答案：'+question.options[feedback.answer]}}</strong><p class="breakdown" lang="en">{{feedback.breakdown}}</p><p>{{feedback.note}}</p><p lang="en">{{feedback.example}}</p><p class="sub">{{feedback.translation}}</p><button type="button" @click="next">{{index+1===queue.length?'查看结果':'下一题'}}</button></article>
  </template>
  <template v-else><h3>本轮完成</h3><p>已提交 {{answered}} 题，答对 {{correct}} 题。</p><button type="button" @click="finish">返回学习</button></template>
 </template>
 <p class="sub">现代构词教学示例，存在例外，例句为项目原创。词基与前后缀分析不等同于历史词源；成绩独立于个人掌握度和 FSRS。</p>
</section>
</template>
<style scoped>
.formation{min-width:0}.controls{flex-wrap:wrap;align-items:center;gap:8px;margin:8px 0}.formation-layout{display:grid;grid-template-columns:minmax(150px,220px) minmax(0,1fr);gap:12px;margin:12px 0}.affixes,.options{display:grid;gap:6px;align-content:start}.affixes{max-height:440px;overflow:auto}.affixes button,.options button{display:grid;text-align:left;gap:4px;white-space:normal}.formation button[aria-pressed=true]{outline:2px solid currentColor;outline-offset:-2px}.lesson{border:1px solid #8884;border-radius:8px;padding:16px;overflow-wrap:anywhere}.structure{display:flex;align-items:center;flex-wrap:wrap;gap:12px;font-size:1.4rem;margin:14px 0}.breakdown{font-size:1.15rem;font-weight:600}.example{border-top:1px solid #8884;padding-top:8px}.error{color:#b42318}@media(max-width:650px){.formation-layout{grid-template-columns:1fr}.affixes{max-height:220px}}
</style>
