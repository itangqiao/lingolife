<script setup lang="ts">
import {computed,onMounted,onUnmounted,ref,watch,nextTick} from 'vue';
type Level='all'|'A2'|'B1'|'B2'|'C1';
type Q={id:string;level:string;sentence:string;options:string[];prompt:string};
type Result={answer:number;correct:boolean;explanation:string;translation:string;durationMs:number|null};
type Stats={attempts:number;correct:number;timedCorrect:number;medianCorrectMs:number|null};
const emit=defineEmits<{back:[];busy:[value:boolean]}>();
const level=ref<Level>('all'),timed=ref(true),target=ref(20),queue=ref<Q[]>([]),index=ref(0),phase=ref<'setup'|'quiz'|'done'>('setup'),busy=ref(false),error=ref(''),stats=ref<Stats|null>(null);
const choice=ref<number|null>(null),result=ref<Result|null>(null),attemptId=ref(''),elapsed=ref<number|null>(null),session=ref<Result[]>([]);
const question=computed(()=>queue.value[index.value]);
const correct=computed(()=>session.value.filter(r=>r.correct).length);
const median=computed(()=>{const values=session.value.filter(r=>r.correct&&r.durationMs!==null).map(r=>r.durationMs as number).sort((a,b)=>a-b);const i=Math.floor(values.length/2);return !values.length?null:values.length%2?values[i]:(values[i-1]+values[i])/2});
const withinTarget=computed(()=>session.value.filter(r=>r.correct&&r.durationMs!==null&&r.durationMs<=target.value*1000).length);
const seconds=(ms:number)=> (ms/1000).toFixed(1)+' 秒';
let active=true,started=0,interrupted=false,loadEpoch=0;
watch(busy,v=>emit('busy',v),{flush:'sync'});
function visibility(){if(document.visibilityState!=='visible'&&phase.value==='quiz'&&choice.value===null)interrupted=true}
async function api<T>(path:string,body?:unknown):Promise<T>{const r=await fetch('/api/sentence-structure/quick'+path,body===undefined?{}:{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify(body)});const d=await r.json();if(!r.ok)throw Error(Array.isArray(d.message)?d.message.join('；'):d.message||'请求失败');return d}
async function load(){const token=++loadEpoch;try{const row=await api<Stats>('/stats?level='+level.value);if(active&&token===loadEpoch)stats.value=row}catch(e){if(active&&token===loadEpoch)error.value=e instanceof Error?e.message:'统计读取失败'}}
async function present(){choice.value=null;result.value=null;elapsed.value=null;attemptId.value=crypto.randomUUID();started=0;interrupted=document.visibilityState!=='visible';await nextTick();if(active){started=performance.now();if(document.visibilityState!=='visible')interrupted=true}}
async function start(){if(busy.value)return;busy.value=true;error.value='';try{const list=await api<Q[]>('/questions?level='+level.value);if(active){if(!list.length)throw Error('暂无题目');queue.value=list;index.value=0;session.value=[];phase.value='quiz';await present()}}catch(e){if(active)error.value=e instanceof Error?e.message:'读取失败'}finally{if(active)busy.value=false}}
async function answer(i:number){if(busy.value||!question.value||result.value||choice.value!==null&&choice.value!==i)return;if(choice.value===null){choice.value=i;const ms=Math.max(1,Math.round(performance.now()-started));elapsed.value=timed.value&&started>0&&!interrupted&&document.visibilityState==='visible'&&ms<=1800000?ms:null}busy.value=true;error.value='';try{const row=await api<Result>('/answers',{id:attemptId.value,questionId:question.value.id,selected:i,durationMs:elapsed.value});if(active){result.value=row;session.value.push(row)}}catch(e){if(active)error.value='提交未确认，请重试原选项：'+(e instanceof Error?e.message:'请求失败')}finally{if(active)busy.value=false}}
async function next(){if(!result.value||busy.value)return;if(index.value+1>=queue.value.length){phase.value='done';void load();return}index.value++;await present()}
function back(){if(busy.value)return;if(phase.value==='quiz'&&!window.confirm('结束本轮？已提交答案保留。'))return;emit('back')}
function reset(){if(busy.value)return;phase.value='setup';error.value='';void load()}
watch(level,()=>{stats.value=null;error.value='';void load()});
onMounted(()=>{document.addEventListener('visibilitychange',visibility);void load()});onUnmounted(()=>{active=false;loadEpoch++;document.removeEventListener('visibilitychange',visibility);emit('busy',false)});
</script>
<template>
<section class="quick-reading" aria-label="主干快速识别">
 <div class="quick-head"><div><h3>主干快速识别</h3><p class="sub">完整句子识别 · 兼顾正确率与作答用时</p></div><button type="button" class="quiet" :disabled="busy" @click="back">返回长难句工作台</button></div>
 <p v-if="error" class="quick-error" role="alert">{{error}}</p>
 <template v-if="phase==='setup'"><div class="quick-controls"><label>建议等级 <select v-model="level" :disabled="busy"><option value="all">混合等级</option><option v-for="l in ['A2','B1','B2','C1']" :key="l" :value="l">{{l}}</option></select></label><label><input v-model="timed" type="checkbox" :disabled="busy">记录作答用时</label><label v-if="timed">每题参考目标 <select v-model.number="target" :disabled="busy"><option :value="10">10 秒</option><option :value="20">20 秒</option><option :value="30">30 秒</option><option :value="60">60 秒</option></select></label></div>
 <p class="sub">选择最能保留核心信息的完整表达。时间目标仅供参考，超时仍可作答；切换后台的题目不计时。</p>
 <div v-if="stats" class="quick-card"><strong>所选等级 · 最近最多 100 次</strong><p>正确 {{stats.correct}} / {{stats.attempts}} · 有计时的正确作答 {{stats.timedCorrect}} 次</p><p>正确作答用时中位数：{{stats.medianCorrectMs===null?'暂无':seconds(stats.medianCorrectMs)}}</p></div><button type="button" :disabled="busy" @click="start">开始识别</button></template>
 <article v-else-if="phase==='quiz'&&question" class="quick-card"><p class="sub">{{index+1}} / {{queue.length}} · {{question.level}}<span v-if="timed"> · 参考目标 {{target}} 秒</span></p><p class="english" lang="en">{{question.sentence}}</p><h4>{{question.prompt}}</h4><div class="quick-options"><button v-for="(option,i) in question.options" :key="i" type="button" class="quiet" lang="en" :aria-pressed="choice===i" :disabled="busy||!!result||choice!==null&&choice!==i" @click="answer(i)">{{option}}</button></div>
 <div v-if="result" role="status"><h4>{{result.correct?'回答正确':'参考答案：'+question.options[result.answer]}}</h4><p>{{result.explanation}}</p><p>{{result.translation}}</p><p class="sub">作答用时：{{result.durationMs===null?'未计时':seconds(result.durationMs)}}</p><button type="button" :disabled="busy" @click="next">{{index+1===queue.length?'查看本轮结果':'下一题'}}</button></div></article>
 <article v-else-if="phase==='done'" class="quick-card"><h4>本轮结果</h4><p>答对 {{correct}} / {{session.length}} 题</p><p v-if="timed">正确题用时中位数：{{median===null?'暂无':seconds(median)}} · 在参考目标内答对 {{withinTarget}} 题</p><p class="sub">用时包含阅读、思考与选择，仅用于本站同类题目练习参考；重复题可能存在熟悉效应。</p><button type="button" @click="reset">返回设置</button></article>
 <p class="sub">首批 8 道项目原创题，每级 2 道；客观判分独立于个人词汇星级和 FSRS。浏览器用时属于自报测量，非标准化阅读速度。</p>
</section>
</template>
<style scoped>
.quick-reading{min-width:0;overflow-wrap:anywhere}.quick-head,.quick-controls{display:flex;align-items:center;flex-wrap:wrap;gap:10px;justify-content:space-between}.quick-head h3{margin:0}.quick-controls{justify-content:flex-start;margin:12px 0}.quick-controls label{display:flex;align-items:center;gap:5px}.quick-card{padding:14px;border:1px solid #8884;border-radius:9px;margin:12px 0}.english{font-size:1.2rem;line-height:1.75}.quick-options{display:grid;gap:8px;margin:12px 0}.quick-options button{text-align:left;white-space:normal;overflow-wrap:anywhere}.quick-options button[aria-pressed=true]{outline:2px solid currentColor;outline-offset:-2px}.quick-error{color:#b42318}
</style>
