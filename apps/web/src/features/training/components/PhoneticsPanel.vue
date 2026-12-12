<script setup lang="ts">
import { computed, onMounted, ref } from 'vue';
import { useWordSpeech } from '../../../composables/useWordSpeech';
type Kind='minimal-pair'|'syllables'|'stress';
type Question={id:string;kind:Kind;word:string;options:string[]};
type Result={correct:boolean;answer:number;explanation:string};
type Stat={kind:Kind;total:number;correct:number};
const modes:{id:Kind;title:string;hint:string}[]=[
  {id:'minimal-pair',title:'最小音对辨析',hint:'听一个单词，区分相近的元音或辅音'},
  {id:'syllables',title:'音节计数',hint:'听单词并数出音节'},
  {id:'stress',title:'单词主重音',hint:'听清哪个音节最突出'}
];
const {supported,locale,voiceLabel,playing,error:audioError,play,stop}=useWordSpeech();
const kind=ref<Kind|null>(null),queue=ref<Question[]>([]),index=ref(0),heard=ref(false),result=ref<Result|null>(null),chosen=ref<number|null>(null),attemptId=ref(''),busy=ref(false),error=ref(''),statsError=ref(''),correct=ref(0),stats=ref<Stat[]>([]);
const current=computed(()=>queue.value[index.value]);
const modeTitle=computed(()=>modes.find(m=>m.id===kind.value)?.title||'基础语音训练');
async function api<T>(path:string,init?:RequestInit):Promise<T>{
  const response=await fetch('/api/practice/phonetics'+path,{...init,headers:{'Content-Type':'application/json'}});
  if(!response.ok){const data=await response.json().catch(()=>null);throw Error(Array.isArray(data?.message)?data.message.join('；'):data?.message||'请求失败')}
  return response.json();
}
async function refreshStats(){try{stats.value=await api<Stat[]>('/stats');statsError.value=''}catch{statsError.value='暂时无法读取历史统计。'}}
function setup(){stop();heard.value=false;result.value=null;chosen.value=null;attemptId.value=crypto.randomUUID();error.value=''}
async function start(nextKind:Kind){
  if(busy.value||!supported)return;
  busy.value=true;error.value='';
  try{
    const questions=await api<Question[]>('/questions?kind='+nextKind);
    const shuffled=[...questions];for(let i=shuffled.length-1;i>0;i--){const j=Math.floor(Math.random()*(i+1));[shuffled[i],shuffled[j]]=[shuffled[j],shuffled[i]]}
    if(!shuffled.length)throw Error('暂无可用练习');
    kind.value=nextKind;queue.value=shuffled.slice(0,6);index.value=0;correct.value=0;setup();
  }catch(e){error.value=e instanceof Error?e.message:'加载失败'}finally{busy.value=false}
}
function listen(slow=false){if(!current.value)return;const id=attemptId.value;play(current.value.word,slow,()=>{if(attemptId.value===id)heard.value=true})}
function compare(word:string){if(result.value&&!busy.value)play(word)}
async function answer(selected:number){
  if(!current.value||busy.value||playing.value||!heard.value||result.value||chosen.value!==null&&chosen.value!==selected)return;
  chosen.value=selected;busy.value=true;error.value='';stop();
  try{
    const response=await api<Result>('/answers',{method:'POST',body:JSON.stringify({id:attemptId.value,questionId:current.value.id,selected,locale:locale.value})});
    result.value=response;if(response.correct)correct.value++;await refreshStats();
  }catch(e){error.value='保存失败，请使用原选项重试：'+(e instanceof Error?e.message:'请求失败')}finally{busy.value=false}
}
function next(){if(busy.value||!result.value)return;stop();index.value++;setup()}
function back(){if(busy.value)return;stop();kind.value=null;queue.value=[];setup()}
function changeLocale(){stop();heard.value=false}
function restart(){if(kind.value)void start(kind.value)}
function hasUnsavedWork(){return busy.value||!!(current.value&&chosen.value!==null&&result.value===null)}
function allowLeave(){return !busy.value&&(!hasUnsavedWork()||window.confirm('离开未保存的语音答案？'))}
defineExpose({allowLeave,hasUnsavedWork});
onMounted(()=>void refreshStats());
</script>
<template>
<section class="panel phonetics-panel" aria-label="基础语音训练">
  <div class="section-title"><div><h2>{{modeTitle}}</h2><p class="sub">独立语音练习 · 使用常见基础词汇，每轮 6 题</p></div><button v-if="kind" type="button" class="quiet" :disabled="busy" @click="back">返回专项</button></div>
  <p v-if="!supported" class="sub">当前浏览器没有语音合成能力，请使用支持朗读的浏览器。</p>
  <p v-if="error" role="alert" class="error">{{error}}</p>
  <template v-if="!kind">
    <div class="phonetics-modes"><button v-for="m in modes" :key="m.id" type="button" class="quiet" :disabled="busy||!supported" @click="start(m.id)"><strong>{{m.title}}</strong><span class="sub">{{m.hint}}</span><span v-if="stats.find(s=>s.kind===m.id)?.total" class="sub">累计 {{stats.find(s=>s.kind===m.id)?.correct}} / {{stats.find(s=>s.kind===m.id)?.total}} 题正确</span><span v-else class="sub">暂无作答记录</span></button></div>
    <p v-if="statsError" class="sub" role="status">{{statsError}}</p>
  </template>
  <template v-else-if="current">
    <p class="sub">第 {{index+1}} / {{queue.length}} 题</p>
    <h3 v-if="current.kind!=='minimal-pair'" lang="en">{{current.word}}</h3>
    <div class="row phonetics-actions"><label>口音 <select v-model="locale" :disabled="playing||busy||chosen!==null" @change="changeLocale"><option value="en-US">美式</option><option value="en-GB">英式</option></select></label><button type="button" class="quiet" :disabled="busy" @click="listen()">播放</button><button type="button" class="quiet" :disabled="busy" @click="listen(true)">慢速</button><button v-if="playing" type="button" class="quiet" @click="stop">停止</button></div>
    <p class="sub">{{voiceLabel}} · 合成语音</p>
    <p v-if="audioError" role="alert" class="error">{{audioError}}</p>
    <p class="sub" aria-live="polite">{{playing?'正在播放…':heard?'请选择答案':'先完整播放一次'}}</p>
    <div class="phonetics-options"><button v-for="(option,i) in current.options" :key="i" type="button" class="quiet" :disabled="!heard||playing||busy||!!result||(chosen!==null&&chosen!==i)" :class="{correct:result&&result.answer===i,incorrect:result&&chosen===i&&!result.correct}" @click="answer(i)">{{option}}</button></div>
    <template v-if="result"><p role="status"><strong>{{result.correct?'答对了':'正确答案：'+current.options[result.answer]}}</strong> · {{result.explanation}}</p><div v-if="current.kind==='minimal-pair'" class="row"><button v-for="option in current.options" :key="option" type="button" class="quiet" :disabled="busy" @click="compare(option)">复听 {{option}}</button></div><button type="button" :disabled="busy" @click="next">{{index+1===queue.length?'查看结果':'下一题'}}</button></template>
  </template>
  <template v-else><h3>本轮完成</h3><p>答对 {{correct}} / {{queue.length}} 题，已保存实际作答。</p><button type="button" :disabled="busy" @click="restart">再练一轮</button></template>
  <p class="sub">训练仅衡量辨音和语音知识；合成音色、实际口音和单词读法可能因地区及设备而异。</p>
</section>
</template>
<style scoped>
.phonetics-panel{margin-top:18px;min-width:0}.phonetics-modes{display:grid;grid-template-columns:repeat(auto-fit,minmax(150px,1fr));gap:10px}.phonetics-modes button{text-align:left;white-space:normal;display:grid;gap:6px;padding:14px}.phonetics-actions{flex-wrap:wrap;align-items:center}.phonetics-actions label{display:flex;align-items:center;gap:6px}.phonetics-actions select{font:inherit;padding:6px}.phonetics-options{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:8px;margin:14px 0}.phonetics-options button{font-size:1.05rem;min-height:44px}.correct{outline:2px solid #16804a}.incorrect{outline:2px solid #b42318}.error{color:#b42318}
</style>
