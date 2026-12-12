<script setup lang="ts">
import { computed, onMounted, ref } from 'vue';
import { useWordSpeech } from '../../../composables/useWordSpeech';
type Kind='linking'|'weak'|'reduction'|'elision'|'rhythm';
type Level='A2'|'B1'|'B2';
type Question={id:string;level:Level;kind:Kind;context:string;speech:string;prompt:string;options:string[]};
type Result={correct:boolean;answer:number;speech:string;cue:string;note:string;translation:string};
type Stat={kind:Kind;total:number;correct:number};
const kinds:{id:Kind;label:string;hint:string}[]=[
 {id:'linking',label:'连读',hint:'跨词连接与词界识别'},
 {id:'weak',label:'弱读',hint:'听清轻读的功能词'},
 {id:'reduction',label:'口语缩读',hint:'还原自然口语短语'},
 {id:'elision',label:'省音与辅音释放',hint:'理解快速语流中的辅音变化'},
 {id:'rhythm',label:'意群与节奏',hint:'把句子听成信息组'}
];
const labels=Object.fromEntries(kinds.map(k=>[k.id,k.label])) as Record<Kind,string>;
const emit=defineEmits<{back:[]}>();
const {supported,locale,voiceLabel,playing,error:audioError,play,stop}=useWordSpeech();
const level=ref<Level|'all'>('all'),kind=ref<Kind|'all'>('all'),phase=ref<'menu'|'practice'|'done'>('menu');
const queue=ref<Question[]>([]),index=ref(0),heard=ref(false),chosen=ref<number|null>(null),result=ref<Result|null>(null),attemptId=ref(''),busy=ref(false),error=ref(''),statsError=ref(''),stats=ref<Stat[]>([]),correct=ref(0);
const current=computed(()=>queue.value[index.value]);
const total=computed(()=>stats.value.reduce((n,s)=>n+s.total,0));
async function api<T>(path:string,init?:RequestInit):Promise<T>{
 const response=await fetch('/api/practice/connected-speech'+path,{...init,headers:{'Content-Type':'application/json'}});
 if(!response.ok){const data=await response.json().catch(()=>null);throw Error(Array.isArray(data?.message)?data.message.join('；'):data?.message||'请求失败')}
 return response.json();
}
async function refreshStats(){try{stats.value=await api<Stat[]>('/stats');statsError.value=''}catch{statsError.value='历史统计暂不可用。'}}
function setup(){stop();heard.value=false;chosen.value=null;result.value=null;attemptId.value=crypto.randomUUID();error.value=''}
async function start(){
 if(busy.value||!supported)return;
 busy.value=true;error.value='';
 try{
  const questions=await api<Question[]>('/questions?'+new URLSearchParams({level:level.value,kind:kind.value}).toString());
  if(!questions.length)throw Error('暂无该范围的材料');
  queue.value=questions;index.value=0;correct.value=0;setup();phase.value='practice';
 }catch(e){error.value=e instanceof Error?e.message:'读取失败'}finally{busy.value=false}
}
function listen(slow=false){
 if(!current.value||busy.value)return;
 const id=attemptId.value;play(current.value.speech,slow,()=>{if(attemptId.value===id)heard.value=true});
}
function changeAccent(){stop();heard.value=false}
async function answer(i:number){
 if(!current.value||!heard.value||playing.value||busy.value||result.value||chosen.value!==null&&chosen.value!==i)return;
 chosen.value=i;busy.value=true;error.value='';stop();
 try{
  const response=await api<Result>('/answers',{method:'POST',body:JSON.stringify({id:attemptId.value,questionId:current.value.id,selected:i,locale:locale.value})});
  result.value=response;if(response.correct)correct.value++;await refreshStats();
 }catch(e){error.value='保存失败，请重试原选项：'+(e instanceof Error?e.message:'请求失败')}finally{busy.value=false}
}
function next(){if(busy.value||!result.value)return;stop();index.value++;if(index.value>=queue.value.length){phase.value='done';return}setup()}
function menu(){if(busy.value)return;stop();phase.value='menu';error.value=''}
function back(){if(busy.value)return;stop();emit('back')}
onMounted(()=>void refreshStats());
function hasUnsavedWork(){return busy.value||!!current.value&&!result.value}
function allowLeave(){return !busy.value&&(!hasUnsavedWork()||window.confirm('离开未完成的自然语流训练？已提交记录保留。'))}
defineExpose({allowLeave,hasUnsavedWork});
</script>
<template>
<section class="panel flow-panel" aria-label="自然语流训练">
 <div class="section-title"><div><h2>自然语流训练</h2><p class="sub">从听懂单词到听懂连续表达 · A2–B2</p></div><button type="button" class="quiet" :disabled="busy" @click="back">返回练习中心</button></div>
 <p class="sub">参考语音使用浏览器合成；注释描述常见自然口语现象，实际声音随语音引擎、口音、语速和强调变化。成绩衡量短句听力补全。</p>
 <p v-if="!supported" class="sub">当前浏览器不支持朗读。</p><p v-if="error" role="alert" class="error">{{error}}</p>
 <template v-if="phase==='menu'">
  <div class="row controls"><label>目标难度 <select v-model="level" :disabled="busy"><option value="all">混合 A2–B2</option><option v-for="l in (['A2','B1','B2'] as const)" :key="l" :value="l">{{l}}</option></select></label><button type="button" class="quiet" :disabled="busy" :aria-pressed="kind==='all'" @click="kind='all'">综合训练</button></div>
  <div class="flow-modes"><button v-for="k in kinds" :key="k.id" type="button" class="quiet" :disabled="busy" :aria-pressed="kind===k.id" @click="kind=k.id"><strong>{{k.label}}</strong><small>{{k.hint}}</small><small v-if="stats.find(s=>s.kind===k.id)?.total">累计 {{stats.find(s=>s.kind===k.id)?.correct}} / {{stats.find(s=>s.kind===k.id)?.total}} 正确</small><small v-else>待练习</small></button></div>
  <p class="sub" v-if="statsError">{{statsError}}</p><p class="sub" v-else>累计 {{total}} 次已答 · 最近 500 条同范围记录内，最近一次答错的材料优先复现。</p>
  <button type="button" :disabled="busy||!supported" @click="start">{{busy?'加载中…':'开始训练（最多 5 题）'}}</button>
 </template>
 <template v-else-if="phase==='practice'&&current">
  <div class="row controls"><span class="sub">{{current.level}} · {{labels[current.kind]}} · {{index+1}} / {{queue.length}}</span><button type="button" class="quiet" :disabled="busy" @click="menu">结束本轮</button></div>
  <p>{{current.context}}</p>
  <div class="audio-box"><label>口音 <select v-model="locale" :disabled="playing||busy||chosen!==null" @change="changeAccent"><option value="en-US">美式</option><option value="en-GB">英式</option></select></label><p class="sub">{{voiceLabel}}</p><div class="row controls"><button type="button" class="quiet" :disabled="busy" @click="listen()">完整播放</button><button type="button" class="quiet" :disabled="busy" @click="listen(true)">慢速复听</button><button v-if="playing" type="button" class="quiet" @click="stop">停止</button></div><p aria-live="polite" class="sub">{{playing?'播放中…':heard?'可以作答':'先完整播放一次'}}</p><p v-if="audioError" role="alert" class="error">{{audioError}}</p></div>
  <h3 lang="en">{{current.prompt}}</h3>
  <div class="flow-options"><button v-for="(option,i) in current.options" :key="i" type="button" class="quiet" :disabled="busy||playing||!heard||!!result||(chosen!==null&&chosen!==i)" :class="{correct:result&&result.answer===i,incorrect:result&&chosen===i&&!result.correct}" @click="answer(i)">{{option}}</button></div>
  <div v-if="result" class="feedback" role="status"><strong>{{result.correct?'答对了':'正确选项：'+current.options[result.answer]}}</strong><p lang="en">{{result.speech}}</p><p>{{result.translation}}</p><p class="cue" lang="en">{{result.cue}}</p><p>{{result.note}}</p><button type="button" :disabled="busy" @click="next">{{index+1===queue.length?'查看结果':'下一题'}}</button></div>
 </template>
 <template v-else-if="phase==='done'"><h3>本轮完成</h3><p>答对 {{correct}} / {{queue.length}} 题，已保存实际作答。</p><button type="button" class="quiet" @click="menu">返回专项</button><button type="button" :disabled="busy" @click="start">再练一轮</button></template>
 <p class="sub">项目原创例句；语音知识参考 <a href="https://www.teachingenglish.org.uk/professional-development/teachers/knowing-subject/connected-speech-part-1" target="_blank" rel="noopener noreferrer">British Council · Connected speech</a>。难度为教学目标，未逐句做 CEFR 外部审核。</p>
</section>
</template>
<style scoped>
.flow-panel{min-width:0}.controls{flex-wrap:wrap;align-items:center;margin:10px 0}.controls label,.audio-box label{display:flex;align-items:center;gap:8px}.flow-panel select{font:inherit;padding:6px}.flow-modes{display:grid;grid-template-columns:repeat(auto-fit,minmax(155px,1fr));gap:8px;margin:12px 0}.flow-modes button{display:grid;gap:6px;text-align:left;white-space:normal;padding:12px}.flow-panel button[aria-pressed="true"]{outline:2px solid currentColor;outline-offset:-2px}.audio-box,.feedback{padding:12px;border:1px solid #8884;border-radius:8px;margin:12px 0}.flow-options{display:grid;gap:8px}.flow-options button{text-align:left;font-size:1rem;padding:12px}.cue{font-size:1.05rem;font-weight:600;overflow-wrap:anywhere}.correct{outline:2px solid #16804a}.incorrect{outline:2px solid #b42318}.error{color:#b42318}
</style>
