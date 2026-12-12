<script setup lang="ts">
import LoadingSkeleton from '../../shared/components/LoadingSkeleton.vue';
import { computed, onMounted, onUnmounted, ref, watch } from 'vue';
import type { StoryLevel } from './story-dashboard';
import TrainingModuleHeader from '../../shared/components/TrainingModuleHeader.vue';
type Turn={speaker:string;text:string};
type Question={question:string;options:string[]};
type Lesson={id:string;revisionId:string;title:string;topic:string;turns:Turn[];questions:Question[]};
type Catalog={items:{id:string;chapterId:string;chapterTitle:string;title:string;topic:string;index:number;unlocked:boolean;questionCount:number;latest:{correct:number;total:number;createdAt:string}|null}[];completed:number;total:number;attempts:number;correct:number;questions:number;notice:string};
type Result={id:string;correct:number;total:number;turns:Turn[];questions:(Question&{selected:number;correct:number;evidence:string;explanation:string})[]};
const props=defineProps<{level:StoryLevel}>();
const catalog=ref<Catalog|null>(null),lesson=ref<Lesson|null>(null),result=ref<Result|null>(null),answers=ref<(number|null)[]>([]),busy=ref(false),error=ref(''),audioError=ref(''),playing=ref(false),rate=ref(.9),playbacks=ref(0),showTranscript=ref(false),requestId=ref(''),pending=ref(false),filter=ref('available');
const rates=[{value:.75,label:'慢速'},{value:.9,label:'练习'},{value:1,label:'自然'}];
let epoch=0,audioToken=0;
const voices=ref<SpeechSynthesisVoice[]>([]);
const supportsAudio=typeof window!=='undefined'&&'speechSynthesis' in window;
const visible=computed(()=>catalog.value?.items.filter(i=>filter.value==='all'||(filter.value==='available'&&i.unlocked)||(filter.value==='unpractised'&&i.unlocked&&!i.latest))||[]);
const ready=computed(()=>answers.value.length>0&&answers.value.every(a=>a!==null));
function loadVoices(){if(supportsAudio)voices.value=window.speechSynthesis.getVoices().filter(v=>v.lang.toLowerCase().startsWith('en'))}
function stop(){audioToken++;playing.value=false;if(supportsAudio)window.speechSynthesis.cancel()}
function play(turns:Turn[]){
 stop();audioError.value='';
 if(!supportsAudio){audioError.value='当前浏览器不支持英语语音合成，请换用支持该功能的浏览器。';return}
 loadVoices();const token=audioToken;playing.value=true;
 const preferred=[...voices.value].sort((a,b)=>Number(b.lang.toLowerCase()==='en-nz')-Number(a.lang.toLowerCase()==='en-nz'));
 const speakers=[...new Set(turns.map(t=>t.speaker))];
 let i=0;
 function next(){
  if(token!==audioToken)return;
  if(i>=turns.length){playing.value=false;playbacks.value++;return}
  const t=turns[i++],u=new SpeechSynthesisUtterance(t.text);
  const voice=preferred[speakers.indexOf(t.speaker)%Math.max(1,preferred.length)];
  if(voice){u.voice=voice;u.lang=voice.lang}else u.lang='en-NZ';
  u.rate=rate.value;u.onend=next;u.onerror=()=>{if(token===audioToken){playing.value=false;audioError.value='朗读中断，请检查浏览器英语语音设置后重试。'}};
  window.speechSynthesis.speak(u);
 }
 next();
}
async function request<T>(path='',body?:unknown):Promise<T>{
 const r=await fetch('/api/story/listening'+path+'?level='+props.level,body===undefined?{}:{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify(body)});
 const data=await r.json();if(!r.ok)throw Error(Array.isArray(data.message)?data.message.join('；'):data.message||'请求失败');return data
}
async function load(){const e=++epoch;busy.value=true;error.value='';try{const c=await request<Catalog>();if(e===epoch)catalog.value=c}catch(err){if(e===epoch)error.value=err instanceof Error?err.message:'读取失败'}finally{if(e===epoch)busy.value=false}}
function reset(){stop();lesson.value=null;result.value=null;answers.value=[];showTranscript.value=false;playbacks.value=0;pending.value=false;audioError.value='';requestId.value=''}
async function open(id:string){
 if(busy.value)return;const e=++epoch;busy.value=true;error.value='';reset();
 try{const l=await request<Lesson>('/'+encodeURIComponent(id));if(e!==epoch)return;lesson.value=l;answers.value=l.questions.map(()=>null);requestId.value=crypto.randomUUID()}
 catch(err){if(e===epoch)error.value=err instanceof Error?err.message:'读取失败'}finally{if(e===epoch)busy.value=false}
}
function allowLeave(){if(busy.value)return false;return !lesson.value||!!result.value||(!pending.value&&!answers.value.some(a=>a!==null))||window.confirm('离开本次听力？已保存的练习记录会保留，当前未提交答案将丢失。')}
async function back(){if(!allowLeave())return;reset();await load()}
async function submit(){
 if(busy.value||!lesson.value||!ready.value||result.value)return;
 const e=epoch;busy.value=true;pending.value=true;error.value='';stop();
 try{const r=await request<Result>('/'+encodeURIComponent(lesson.value.id),{id:requestId.value,answers:answers.value});if(e===epoch){result.value=r;showTranscript.value=true;pending.value=false}}
 catch(err){if(e===epoch)error.value=(err instanceof Error?err.message:'保存失败')+'。可重试同一答案。'}finally{if(e===epoch)busy.value=false}
}
watch(()=>props.level,()=>{reset();catalog.value=null;void load()});onMounted(()=>{loadVoices();if(supportsAudio)window.speechSynthesis.addEventListener('voiceschanged',loadVoices);void load()});onUnmounted(()=>{epoch++;stop();if(supportsAudio)window.speechSynthesis.removeEventListener('voiceschanged',loadVoices)});
function hasUnsavedWork(){return busy.value||!!(lesson.value&&!result.value&&(pending.value||answers.value.some(a=>a!==null)))}
defineExpose({allowLeave,hasUnsavedWork});
</script>
<template>
<section class="panel listening training-module">
 <TrainingModuleHeader eyebrow="LISTEN & UNDERSTAND" title="故事听力实验室" description="先听情境对话，再回答问题，提交后查看原文与依据。" :level="level" :stage="2">
  <template #actions><button v-if="lesson" class="quiet" :disabled="busy" @click="back">返回材料目录</button><button v-else class="quiet" :disabled="busy" @click="load">刷新</button></template>
 </TrainingModuleHeader>
 <p v-if="error" role="alert" class="note">{{error}}</p>
 <template v-if="!lesson&&catalog">
  <div class="listen-metrics training-metrics"><div class="training-metric"><small>已练材料</small><strong>{{catalog.completed}} / {{catalog.total}}</strong></div><div class="training-metric"><small>实际作答</small><strong>{{catalog.attempts}} 次</strong></div><div class="training-metric"><small>累计答对 / 总题</small><strong>{{catalog.correct}} / {{catalog.questions}}</strong></div></div>
  <p class="note">{{catalog.notice}}</p><label>材料筛选 <select v-model="filter"><option value="available">已解锁</option><option value="unpractised">待首次练习</option><option value="all">全部</option></select></label>
  <div class="listen-grid"><article v-for="l in visible" :key="l.id" class="listen-card training-content-card"><small>第 {{l.index+1}} 章 · {{l.topic}}</small><h3 lang="en">{{l.title}}</h3><p class="note">{{l.chapterTitle}} · {{l.questionCount}} 题</p><p class="note">{{l.latest?'最近答对 '+l.latest.correct+' / '+l.latest.total:'尚未作答'}}</p><button :disabled="busy||!l.unlocked" @click="open(l.id)">{{l.unlocked?'进入听力':'完成上一章解锁'}}</button></article></div><p v-if="!visible.length" class="note">暂无符合条件的材料。</p>
 </template>
 <template v-else-if="lesson">
  <div class="player training-practice-card"><small>{{lesson.topic}} · 配套材料版本 {{lesson.revisionId}}</small><h3 lang="en">{{lesson.title}}</h3><p class="note">浏览器英语合成语音；不同设备音色可能不同。可重复播放，建议首次完整听完。</p><div class="listen-actions"><button :disabled="playing||busy" @click="play(lesson.turns)">{{playing?'播放中…':'播放完整对话'}}</button><button class="quiet" :disabled="!playing" @click="stop">停止</button><label>语速 <select v-model.number="rate" :disabled="playing"><option v-for="r in rates" :key="r.value" :value="r.value">{{r.label}} · {{r.value}}×</option></select></label><small>完整播放 {{playbacks}} 次（本次）</small></div><p v-if="audioError" role="alert" class="note">{{audioError}}</p></div>
  <div v-for="(q,i) in lesson.questions" :key="i" class="listen-question training-question-card"><h3 lang="en">{{i+1}}. {{q.question}}</h3><button v-for="(option,j) in q.options" :key="j" class="quiet option training-choice" :class="{selected:answers[i]===j,correct:result&&result.questions[i].correct===j}" :disabled="busy||pending||!!result" :aria-pressed="answers[i]===j" @click="answers[i]=j" lang="en">{{option}}</button><template v-if="result"><p>{{result.questions[i].selected===result.questions[i].correct?'答对':'待复习'}} · {{result.questions[i].explanation}}</p><p class="evidence" lang="en">{{result.questions[i].evidence}}</p></template></div>
  <button v-if="!result" :disabled="!ready||busy" @click="submit">{{busy?'保存中…':pending?'重试同一答案':'提交并查看解析'}}</button>
  <template v-else><h3>本次答对 {{result.correct}} / {{result.total}} 题</h3><p class="note">已保存真实答案与正确结果，可结合原文复听。此结果仅衡量本材料的理解。</p><button class="quiet" @click="showTranscript=!showTranscript">{{showTranscript?'隐藏原文':'查看原文'}}</button><div v-if="showTranscript" class="transcript training-content-card"><article v-for="(t,i) in result.turns" :key="i"><small>{{t.speaker}}</small><p lang="en">{{t.text}}</p><button class="quiet" :disabled="playing" @click="play([t])">单句复听</button></article></div><div class="listen-actions"><button @click="open(lesson.id)" :disabled="busy">重新练习</button><button class="quiet" @click="back">返回目录</button></div></template>
 </template><LoadingSkeleton v-else-if="busy" layout="list" label="正在读取听力材料" />
</section>
</template>
<style scoped>
.listen-head,.listen-actions{display:flex;justify-content:space-between;align-items:center;flex-wrap:wrap;gap:10px}.listen-actions{justify-content:flex-start;margin:12px 0}.note,small{font-size:13px;opacity:.8;line-height:1.6}.listen-grid,.listen-metrics{display:grid;grid-template-columns:repeat(auto-fit,minmax(170px,1fr));gap:10px;margin:12px 0}.listen-card,.listen-metrics>div,.player,.listen-question,.transcript{border:1px solid #99999940;border-radius:12px;padding:14px;margin-bottom:10px}.listen-metrics strong{display:block;font-size:24px;margin:6px 0}.listen-card h3{margin:8px 0}.listen-card button,.option{width:100%}.option{display:block;text-align:left;white-space:normal;margin:8px 0}.selected{outline:2px solid #5268d8;outline-offset:-2px}.correct{background:#dff2e7;color:#186448}.evidence{border-left:3px solid #8898bc;padding:8px 12px;line-height:1.7}.transcript article{border-bottom:1px solid #99999940;padding:10px 0}.transcript p{line-height:1.75;margin:6px 0}
</style>
