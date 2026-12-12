<script setup lang="ts">
import LoadingSkeleton from '../../../components/LoadingSkeleton.vue';
import {computed,onMounted,onUnmounted,ref,watch} from 'vue';
import PersonalSentencePanel from '../../immersion/components/PersonalSentencePanel.vue';
import QuickCoreReading from '../../reading/components/QuickCoreReading.vue';
type Level='A2'|'B1'|'B2'|'C1';
type Entry={id:string;level:Level;title:string;source:'story-original'|'project-original';unitId:string|null;courseIds:string[];questionCount:number;progress:{assessed:number;correct:number;missed:number}};
type Node={id:string;parent:string|null;start:number;end:number;label:string;note:string};
type Lesson=Omit<Entry,'progress'|'questionCount'>&{sentence:string;translation:string;core:string;chunks:string[];nodes:Node[]};
type Question={id:string;prompt:string;options:string[]};
type Feedback={answer:number;correct:boolean;explanation:string};
const props=defineProps<{initialCourse?:string}>();
const emit=defineEmits<{back:[];busy:[value:boolean]}>();
const entries=ref<Entry[]>([]),level=ref<Level|'all'>('all'),courseOnly=ref(!!props.initialCourse),lesson=ref<Lesson|null>(null),selected=ref(''),expanded=ref<string[]>([]),revealCore=ref(false),revealTranslation=ref(false);
const libraryOpen=ref(false),libraryLesson=ref(''),libraryBusy=ref(false);
const quickOpen=ref(false),quickBusy=ref(false);
function openLibrary(id=''){libraryLesson.value=id;libraryOpen.value=true}
const loading=ref(true),busy=ref(false),error=ref(''),notice=ref('');
const mode=ref<'study'|'quiz'>('study'),quizSentence=ref(''),queue=ref<Question[]>([]),index=ref(0),choice=ref<number|null>(null),feedback=ref<Feedback|null>(null),attemptId=ref(''),answered=ref(0),correct=ref(0);
const rank=(e:Entry)=>e.progress.missed?0:e.progress.assessed<e.questionCount?1:2;
const filtered=computed(()=>entries.value.filter(e=>(level.value==='all'||e.level===level.value)&&(!courseOnly.value||e.courseIds.includes(props.initialCourse||''))).slice().sort((a,b)=>rank(a)-rank(b)));
const selectedNode=computed(()=>lesson.value?.nodes.find(n=>n.id===selected.value));
const question=computed(()=>queue.value[index.value]);
const visibleNodes=computed(()=>{
 const result:{node:Node;depth:number;children:boolean}[]=[];
 const nodes=lesson.value?.nodes||[];
 function walk(parent:string|null,depth:number){for(const node of nodes.filter(n=>n.parent===parent)){const children=nodes.some(n=>n.parent===node.id);result.push({node,depth,children});if(children&&expanded.value.includes(node.id))walk(node.id,depth+1)}}
 walk(null,0);return result;
});
let active=true,epoch=0;
watch(()=>libraryBusy.value||quickBusy.value||busy.value,v=>emit('busy',v),{flush:'sync'});
async function api<T>(path:string,body?:unknown):Promise<T>{
 const r=await fetch('/api/sentence-structure'+path,body===undefined?{}:{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify(body)});
 const d=await r.json();if(!r.ok)throw Error(Array.isArray(d.message)?d.message.join('；'):d.message||'请求失败');return d;
}
async function load(){
 const token=++epoch;loading.value=true;error.value='';
 try{const rows=await api<Entry[]>('/catalog');if(active&&token===epoch)entries.value=rows}
 catch(e){if(active&&token===epoch)error.value=e instanceof Error?e.message:'读取失败'}finally{if(active&&token===epoch)loading.value=false}
}
async function open(entry:Entry){
 if(busy.value||loading.value)return;busy.value=true;error.value='';notice.value='';
 try{const data=await api<Lesson>('/lesson?id='+encodeURIComponent(entry.id));if(active){lesson.value=data;selected.value='';expanded.value=[];revealCore.value=false;revealTranslation.value=false}}
 catch(e){if(active)error.value=e instanceof Error?e.message:'读取失败'}finally{if(active)busy.value=false}
}
function toggle(id:string){if(expanded.value.includes(id))expanded.value=expanded.value.filter(x=>x!==id);else expanded.value=[...expanded.value,id]}
function select(node:Node){selected.value=node.id}
function allNodes(){expanded.value=lesson.value?.nodes.map(n=>n.id)||[]}
function collapse(){expanded.value=[];selected.value=''}
function clear(){if(busy.value)return;lesson.value=null;selected.value='';notice.value='';void load()}
function reset(){choice.value=null;feedback.value=null;attemptId.value=crypto.randomUUID();error.value=''}
async function start(id:string){
 if(busy.value||loading.value)return;busy.value=true;error.value='';notice.value='';
 try{const data=await api<{sentence:string;questions:Question[]}>('/questions?id='+encodeURIComponent(id));if(!active)return;if(!data.questions.length)throw Error('暂无题目');quizSentence.value=data.sentence;queue.value=data.questions;index.value=0;answered.value=0;correct.value=0;reset();mode.value='quiz'}
 catch(e){if(active)error.value=e instanceof Error?e.message:'读取失败'}finally{if(active)busy.value=false}
}
async function submit(i:number){
 if(busy.value||!question.value||feedback.value||choice.value!==null&&choice.value!==i)return;
 busy.value=true;choice.value=i;error.value='';
 try{const data=await api<Feedback>('/answers',{id:attemptId.value,questionId:question.value.id,selected:i});if(active){feedback.value=data;answered.value++;if(data.correct)correct.value++}}
 catch(e){if(active)error.value='提交未确认，请重试同一选项：'+(e instanceof Error?e.message:'请求失败')}finally{if(active)busy.value=false}
}
function next(){if(!feedback.value||busy.value)return;index.value++;reset()}
const personalLibrary=ref<InstanceType<typeof PersonalSentencePanel>|null>(null);
function ownUnsaved(){return busy.value||libraryBusy.value||quickBusy.value||mode.value==='quiz'&&!!question.value&&!feedback.value}
function hasUnsavedWork(){return ownUnsaved()||!!personalLibrary.value?.hasUnsavedWork()}
function allowLeave(){if(busy.value||libraryBusy.value||quickBusy.value)return false;return (!ownUnsaved()||window.confirm('离开本轮长难句练习？已提交答案会保留。'))&&(personalLibrary.value?.allowLeave()??true)}
defineExpose({allowLeave,hasUnsavedWork});
function canLeave(){return !busy.value&&(mode.value!=='quiz'||!question.value||window.confirm('结束本轮？已提交答案将保留。'))}
function finish(){if(!canLeave())return;mode.value='study';notice.value='本轮提交 '+answered.value+' 题，答对 '+correct.value+' 题。';void load()}
function back(){if(canLeave())emit('back')}
onMounted(()=>void load());onUnmounted(()=>{active=false;epoch++;emit('busy',false)});
</script>
<template>
<QuickCoreReading v-if="quickOpen" @back="quickOpen=false" @busy="quickBusy=$event"/>
<PersonalSentencePanel ref="personalLibrary" v-else-if="libraryOpen" :initial-lesson-id="libraryLesson" @back="libraryOpen=false" @busy="libraryBusy=$event"/>
<section v-else class="sentence-workbench" aria-label="长难句解析工作台">
 <div class="section-title"><div><h2>长难句解析工作台</h2><p class="sub">定位主干，逐层理解从句和修饰关系。</p></div><button type="button" class="quiet" :disabled="busy" @click="back">返回语法知识树</button></div>
 <p v-if="error" role="alert" class="error">{{error}}</p><p v-if="notice" role="status" class="sub">{{notice}}</p>
 <template v-if="mode==='study'">
  <template v-if="!lesson">
   <div class="row controls"><button type="button" :disabled="busy" @click="quickOpen=true">主干快速识别</button><button type="button" class="quiet" :disabled="busy" @click="openLibrary()">个人长难句收藏</button></div>
   <div class="row controls"><label>阅读等级 <select v-model="level" :disabled="busy||loading"><option value="all">全部</option><option v-for="item in ['A2','B1','B2','C1']" :key="item" :value="item">{{item}}</option></select></label><label v-if="initialCourse" class="check"><input type="checkbox" v-model="courseOnly" :disabled="busy||loading">仅本课程关联句</label><button type="button" class="quiet" :disabled="busy||loading" @click="load">刷新</button></div>
   <LoadingSkeleton v-if="loading&&!entries.length" layout="list" label="正在读取句子目录" /><LoadingSkeleton v-else-if="loading" layout="lines" :rows="1" label="正在刷新句子目录，保留上次结果"/><p v-if="!filtered.length&&!loading" class="sub">暂无符合条件的句子，可切换等级或取消课程筛选。</p>
   <div class="sentence-catalog"><article v-for="entry in filtered" :key="entry.id"><small>{{entry.level}} · {{entry.source==='story-original'?'咖啡店故事原句':'项目原创例句'}}</small><strong>{{entry.title}}</strong><small>最近正确 {{entry.progress.correct}} / {{entry.questionCount}} · 已评估 {{entry.progress.assessed}}</small><div class="row controls"><button type="button" :disabled="busy||loading" @click="open(entry)">逐层解析</button><button type="button" class="quiet" :disabled="busy||loading" @click="start(entry.id)">直接检测</button></div></article></div>
  </template>
  <article v-else class="sentence-detail">
   <div class="row controls"><h3>{{lesson.title}}</h3><span class="sub">{{lesson.level}} · {{lesson.source==='story-original'?'故事原句':'项目原创'}}</span><button type="button" class="quiet" :disabled="busy||loading" @click="clear">返回目录</button></div>
   <p v-if="lesson.unitId" class="sub">来源：{{lesson.unitId}}</p>
   <div class="original" lang="en" aria-label="原句"><span v-for="(chunk,i) in lesson.chunks" :key="i" :class="{highlight:selectedNode&&i>=selectedNode.start&&i<selectedNode.end}">{{chunk}}</span></div>
   <div class="row controls"><button type="button" class="quiet" @click="revealCore=!revealCore">{{revealCore?'收起主干':'查看简化主干'}}</button><button type="button" class="quiet" @click="revealTranslation=!revealTranslation">{{revealTranslation?'收起译文':'查看译文'}}</button></div>
   <div v-if="revealCore" class="core"><small>教学简化主干</small><p lang="en">{{lesson.core}}</p><small>可省略修饰及部分信息，帮助定位主要结构。</small></div><p v-if="revealTranslation">{{lesson.translation}}</p>
   <div class="row controls"><h4>句法层级</h4><button type="button" class="quiet" @click="allNodes">全部展开</button><button type="button" class="quiet" @click="collapse">收起层级</button></div>
   <div class="structure"><div v-for="row in visibleNodes" :key="row.node.id" class="node-row" :style="{paddingLeft:Math.min(row.depth,5)*14+'px'}"><button v-if="row.children" type="button" class="quiet expander" :aria-expanded="expanded.includes(row.node.id)" :aria-label="(expanded.includes(row.node.id)?'收起':'展开')+row.node.label" @click="toggle(row.node.id)">{{expanded.includes(row.node.id)?'−':'+'}}</button><span v-else class="expander"></span><button type="button" class="quiet node" :aria-pressed="selected===row.node.id" @click="select(row.node)"><small>{{row.node.label}}</small><span lang="en">{{lesson.chunks.slice(row.node.start,row.node.end).join('').trim()}}</span></button></div></div>
   <div v-if="selectedNode" class="core" role="status"><strong>{{selectedNode.label}}</strong><p>{{selectedNode.note}}</p></div><p v-else class="sub">点击任意节点，在原句中定位对应片段。</p>
   <button type="button" :disabled="busy||loading" @click="start(lesson.id)">开始理解检测</button><button type="button" class="quiet" :disabled="busy||loading" @click="openLibrary(lesson.id)">收藏此句及解析</button>
  </article>
 </template>
 <template v-else>
  <div class="row controls"><span class="sub">理解检测 · {{Math.min(index+1,queue.length)}} / {{queue.length}}</span><button class="quiet" type="button" :disabled="busy" @click="finish">结束本轮</button></div>
  <article v-if="question" class="sentence-detail"><p class="original" lang="en">{{quizSentence}}</p><h3>{{question.prompt}}</h3><div class="options"><button v-for="(option,i) in question.options" :key="i" type="button" class="quiet" :disabled="busy||!!feedback||choice!==null&&choice!==i" :aria-pressed="choice===i" @click="submit(i)">{{option}}</button></div><div v-if="feedback" role="status"><h4>{{feedback.correct?'回答正确':'参考答案：'+question.options[feedback.answer]}}</h4><p>{{feedback.explanation}}</p><button type="button" @click="next">{{index+1===queue.length?'查看结果':'下一题'}}</button></div></article>
  <article v-else class="sentence-detail"><h3>本轮完成</h3><p>提交 {{answered}} 题，答对 {{correct}} 题。</p><button type="button" @click="finish">返回学习</button></article>
 </template>
 <p class="sub">人工编辑解析，当前支持预设原句。识别练习与课程、个人词汇星级及 FSRS 独立记录。</p>
</section>
</template>
<style scoped>
.sentence-workbench{min-width:0;overflow-wrap:anywhere}.controls{align-items:center;flex-wrap:wrap;gap:8px;margin:8px 0}.controls h3,.controls h4{margin:0}.check{display:flex;align-items:center;gap:6px}.sentence-catalog{display:grid;grid-template-columns:repeat(auto-fit,minmax(210px,1fr));gap:10px;margin:12px 0}.sentence-catalog article,.sentence-detail,.core{border:1px solid #8884;border-radius:8px;padding:12px}.sentence-catalog article{display:grid;gap:5px}.original{font-size:1.2rem;line-height:1.8;white-space:pre-wrap;overflow-wrap:anywhere;margin:12px 0}.highlight{background:#b38b483b;text-decoration:underline;text-decoration-thickness:2px;text-underline-offset:4px}.core{margin:8px 0}.core p{margin:6px 0}.structure,.options{display:grid;gap:6px;margin:10px 0}.node-row{display:flex;gap:6px;align-items:flex-start}.expander{flex:0 0 28px;min-width:28px;padding:4px}.node,.options button{display:grid;flex:1;gap:4px;text-align:left;white-space:normal;min-width:0;overflow-wrap:anywhere}.sentence-workbench button[aria-pressed=true]{outline:2px solid currentColor;outline-offset:-2px}.error{color:#b42318}
</style>
