<script setup lang="ts">
import LoadingSkeleton from '../../shared/components/LoadingSkeleton.vue';
import {computed,onMounted,onUnmounted,ref,watch} from 'vue';
import SentenceStructurePanel from './SentenceStructurePanel.vue';
type Level='A1'|'A2'|'B1'|'B2'|'C1';
type Progress={assessed:number;correct:number;missed:number;results:{id:string;correct:boolean|null}[]};
type Course={id:string;level:Level;title:string;category:string;requires:string[];example:string;translation:string;note:string;questionCount:number;progress:Progress;recommendation:{prerequisites:string[];linked:number;reason:'recent-miss'|'linked-error'|'unassessed'|'latest-correct'};story:{unitId:string;title:string;summary:{total:number;assessed:number;missed:number;correct:number}}|null};
type Catalog={level:Level;scanned:number;total:number;unmatched:number;recommended:{targetId:string;recommendedId:string}|null;courses:Course[]};
type Question={id:string;prompt:string;options:string[]};
type Feedback={correct:boolean;answer:number;explanation:string};
const props=defineProps<{initialLevel?:Level}>();
const emit=defineEmits<{back:[];busy:[value:boolean]}>();
const levels:Level[]=['A1','A2','B1','B2','C1'];
const level=ref<Level>(props.initialLevel||'A2'),catalog=ref<Catalog|null>(null),selected=ref(''),loading=ref(true),busy=ref(false),error=ref(''),notice=ref('');
const sentencePanel=ref<InstanceType<typeof SentenceStructurePanel>|null>(null);
const sentenceOpen=ref(false),sentenceCourse=ref(''),sentenceBusy=ref(false);
watch(sentenceBusy,v=>emit('busy',v),{flush:'sync'});
function openSentences(courseId=''){sentenceCourse.value=courseId;sentenceOpen.value=true}
const queue=ref<Question[]>([]),index=ref(0),quiz=ref(false),choice=ref<number|null>(null),attemptId=ref(''),feedback=ref<Feedback|null>(null),answered=ref(0),correct=ref(0);
const current=computed(()=>catalog.value?.courses.find(c=>c.id===selected.value));
const courses=computed(()=>catalog.value?.courses.filter(c=>c.level===level.value)||[]);
const question=computed(()=>queue.value[index.value]);
const recommended=computed(()=>catalog.value?.courses.find(c=>c.id===catalog.value?.recommended?.recommendedId));
const target=computed(()=>catalog.value?.courses.find(c=>c.id===catalog.value?.recommended?.targetId));
const reasonLabels:Record<Course['recommendation']['reason'],string>={'recent-miss':'近期答错','linked-error':'有关联错误','unassessed':'待评估','latest-correct':'本课最近全对'};
let active=true,epoch=0;
watch(busy,v=>emit('busy',v),{flush:'sync'});
async function api<T>(path:string,body?:unknown):Promise<T>{
 const r=await fetch('/api/grammar-path'+path,body===undefined?{}:{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify(body)});
 const data=await r.json();if(!r.ok)throw Error(Array.isArray(data.message)?data.message.join('；'):data.message||'请求失败');return data;
}
async function load(){
 const token=++epoch;loading.value=true;error.value='';
 try{const data=await api<Catalog>('?level='+encodeURIComponent(level.value));if(!active||token!==epoch)return;catalog.value=data;if(!data.courses.some(c=>c.id===selected.value&&c.level===level.value))selected.value=data.courses.find(c=>c.level===level.value)?.id||''}
 catch(e){if(active&&token===epoch)error.value=e instanceof Error?e.message:'读取失败'}finally{if(active&&token===epoch)loading.value=false}
}
function chooseLevel(next:Level){if(busy.value||quiz.value)return;level.value=next;selected.value='';void load()}
function chooseCourse(c:Course){if(busy.value||quiz.value)return;selected.value=c.id;if(level.value!==c.level){level.value=c.level;void load()}}
function findCourse(id:string){return catalog.value?.courses.find(c=>c.id===id)}
function openCourse(id:string){const c=findCourse(id);if(c)chooseCourse(c)}
function resetQuestion(){choice.value=null;feedback.value=null;attemptId.value=crypto.randomUUID();error.value=''}
async function start(){
 if(!current.value||busy.value||loading.value)return;
 busy.value=true;error.value='';notice.value='';
 try{const rows=await api<Question[]>('/questions?courseId='+encodeURIComponent(current.value.id));if(!active)return;if(!rows.length)throw Error('暂无题目');queue.value=rows;index.value=0;answered.value=0;correct.value=0;resetQuestion();quiz.value=true}
 catch(e){if(active)error.value=e instanceof Error?e.message:'加载失败'}finally{if(active)busy.value=false}
}
async function submit(i:number){
 if(!question.value||busy.value||feedback.value||choice.value!==null&&choice.value!==i)return;
 choice.value=i;busy.value=true;error.value='';
 try{const data=await api<Feedback>('/answers',{id:attemptId.value,questionId:question.value.id,selected:i});if(active){feedback.value=data;answered.value++;if(data.correct)correct.value++}}
 catch(e){if(active)error.value='提交未确认，请重试同一选项：'+(e instanceof Error?e.message:'请求失败')}finally{if(active)busy.value=false}
}
function next(){if(busy.value||!feedback.value)return;index.value++;resetQuestion()}
function canLeave(){return !busy.value&&(!quiz.value||!question.value||window.confirm('结束本轮？已提交记录保留。'))}
function finish(){if(!canLeave())return;quiz.value=false;notice.value='本轮提交 '+answered.value+' 题，答对 '+correct.value+' 题。';void load()}
function back(){if(canLeave())emit('back')}
onMounted(()=>void load());onUnmounted(()=>{active=false;epoch++;emit('busy',false)});
function hasUnsavedWork(){return busy.value||sentenceBusy.value||!!sentencePanel.value?.hasUnsavedWork()||quiz.value&&!!question.value&&!feedback.value}
function allowLeave(){if(busy.value||sentenceBusy.value)return false;if(sentenceOpen.value)return sentencePanel.value?.allowLeave()??true;return !hasUnsavedWork()||window.confirm('离开当前练习？已提交记录会保留，未完成内容将丢失。')}
defineExpose({allowLeave,hasUnsavedWork});
</script>
<template>
<SentenceStructurePanel v-if="sentenceOpen" ref="sentencePanel" :initial-course="sentenceCourse" @back="sentenceOpen=false" @busy="sentenceBusy=$event"/>
<section v-else class="panel grammar-path" aria-label="语法知识树与学习路径">
 <div class="section-title"><div><h2>语法知识树</h2><p class="sub">从完整句子理解结构，按学习证据安排补弱课程。</p></div><button type="button" class="quiet" :disabled="busy" @click="back">返回</button></div>
 <p v-if="error" role="alert" class="error">{{error}}</p><p v-if="notice" role="status" class="sub">{{notice}}</p>
 <template v-if="!quiz">
  <button type="button" :disabled="busy||loading" @click="openSentences()">长难句解析工作台</button>
  <div class="row controls"><button v-for="item in levels" :key="item" type="button" class="quiet" :disabled="busy||loading" :aria-pressed="level===item" @click="chooseLevel(item)">{{item}}</button><button type="button" class="quiet" :disabled="busy||loading" @click="load">刷新</button></div>
  <LoadingSkeleton v-if="loading&&!catalog" layout="list" label="正在读取语法学习证据" /><LoadingSkeleton v-else-if="loading" layout="lines" :rows="1" label="正在读取所选等级，当前显示上次结果"/>
  <template v-if="catalog">
   <div class="summary-grid"><article><small>本级课程</small><strong>{{courses.length}}</strong></article><article><small>本级最近全对</small><strong>{{courses.filter(c=>c.progress.correct===c.questionCount).length}}</strong></article><article><small>本级有错题</small><strong>{{courses.filter(c=>c.progress.missed>0).length}}</strong></article></div>
   <article v-if="recommended" class="recommendation"><div class="row controls"><strong>推荐下一课：{{recommended.title}}</strong><span class="sub">{{recommended.level}}</span></div><p v-if="target&&target.id!==recommended.id">目标课：{{target.title}} · {{reasonLabels[target.recommendation.reason]}}。建议先学习前置课。</p><p v-else>{{reasonLabels[recommended.recommendation.reason]}}</p><button type="button" :disabled="busy||loading" @click="chooseCourse(recommended)">查看推荐课程</button></article>
   <p v-else class="sub">本级题目最近均答对，可主动复练或切换其他等级。</p>
   <div class="course-layout"><nav class="course-nav" aria-label="本级课程"><button v-for="course in courses" :key="course.id" type="button" class="quiet" :aria-pressed="selected===course.id" :disabled="busy||loading" @click="chooseCourse(course)"><small>{{course.category}}</small><strong>{{course.title}}</strong><small>{{course.progress.correct}} / {{course.questionCount}} 最近正确 · {{reasonLabels[course.recommendation.reason]}}</small></button></nav>
    <article v-if="current" class="course"><div class="row controls"><h3>{{current.title}}</h3><span class="sub">{{current.level}} · {{current.category}}</span></div><p class="example" lang="en">{{current.example}}</p><p>{{current.translation}}</p><p>{{current.note}}</p>
     <div v-if="current.requires.length" class="dependencies"><h4>建议前置课程</h4><button v-for="id in current.requires" :key="id" type="button" class="quiet" :disabled="busy||loading" @click="openCourse(id)">{{findCourse(id)?.title||id}} · {{current.recommendation.prerequisites.includes(id)?'待巩固／评估':'最近全对'}}</button></div>
     <div class="course-evidence"><p>本课题目：已评估 {{current.progress.assessed}} / {{current.questionCount}}，最近正确 {{current.progress.correct}}，最近答错 {{current.progress.missed}}。</p><p>关联已确认建议：{{current.recommendation.linked}} 条（最近扫描范围）。</p><p v-if="current.story">故事微课「{{current.story.title}}」：{{current.story.summary.correct}} / {{current.story.summary.total}} 最近正确（独立证据）。</p></div>
     <button type="button" :disabled="busy||loading" @click="start">开始本课识别练习（{{current.questionCount}} 题）</button><button type="button" class="quiet" :disabled="busy||loading" @click="openSentences(current.id)">查看关联长难句</button>
    </article>
   </div>
   <p class="sub">错误证据扫描 {{catalog.scanned}} / {{catalog.total}} 条，{{catalog.unmatched}} 条未匹配现有错误规则。建议前置课程可跳过。</p>
  </template>
 </template>
 <template v-else>
  <div class="row controls"><strong>{{current?.title}}</strong><span class="sub">{{Math.min(index+1,queue.length)}} / {{queue.length}}</span><button type="button" class="quiet" :disabled="busy" @click="finish">结束本轮</button></div>
  <article v-if="question" class="course"><h3>{{question.prompt}}</h3><div class="options"><button v-for="(option,i) in question.options" :key="i" type="button" class="quiet" lang="en" :aria-pressed="choice===i" :disabled="busy||!!feedback||choice!==null&&choice!==i" @click="submit(i)">{{option}}</button></div>
   <div v-if="feedback" role="status"><h4>{{feedback.correct?'回答正确':'参考答案：'+question.options[feedback.answer]}}</h4><p>{{feedback.explanation}}</p><button type="button" :disabled="busy" @click="next">{{index+1===queue.length?'查看结果':'下一题'}}</button></div></article>
  <article v-else class="course"><h3>本轮完成</h3><p>已提交 {{answered}} 题，答对 {{correct}} 题。</p><button type="button" @click="finish">返回学习路径</button></article>
 </template>
 <p class="sub">课程难度为教学编辑建议，题目最近全对仅代表本课识别证据；故事和个人错误记录独立展示。不修改个人词汇星级或 FSRS。</p>
</section>
</template>
<style scoped>
.grammar-path{min-width:0;overflow-wrap:anywhere}.controls{align-items:center;flex-wrap:wrap;gap:8px;margin:8px 0}.controls h3{margin:0}.summary-grid{display:grid;grid-template-columns:repeat(auto-fit,minmax(110px,1fr));gap:8px;margin:12px 0}.summary-grid article,.recommendation,.course{border:1px solid #8884;border-radius:8px;padding:12px}.summary-grid article{display:grid;gap:4px}.course-layout{display:grid;grid-template-columns:minmax(180px,250px) minmax(0,1fr);gap:12px;margin:12px 0}.course-nav,.dependencies,.options{display:grid;align-content:start;gap:8px}.course-nav button,.dependencies button,.options button{display:grid;gap:4px;text-align:left;white-space:normal;overflow-wrap:anywhere}.grammar-path button[aria-pressed=true]{outline:2px solid currentColor;outline-offset:-2px}.example{font-weight:600;font-size:1.1rem}.course-evidence{margin:12px 0;padding:8px;border:1px solid #8884;border-radius:6px}.course-evidence p{margin:6px 0}.error{color:#b42318}@media(max-width:720px){.course-layout{grid-template-columns:1fr}}
</style>
