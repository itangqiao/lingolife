<script setup lang="ts">
import { computed, onMounted, ref } from 'vue';
import { useWordSpeech } from '../../shared/lib/use-word-speech';
import { useLocalRecording } from '../../shared/lib/use-local-recording';
import SpeechComparison from '../../shared/components/SpeechComparison.vue';
type Level='A2'|'B1'|'B2';
type Rating='retry'|'mostly'|'comfortable';
type Lesson={id:string;level:Level;text:string;translation:string;chunks:string[];focus:string};
type Stat={level:Level;completed:number;durationMs:number;comfortable:number};
const emit=defineEmits<{back:[]}>();
const {supported:speechSupported,locale,voiceLabel,playing,error:speechError,play,stop}=useWordSpeech();
const {supported:recordSupported,state:recordState,url:recordUrl,durationMs,elapsedMs,error:recordError,active:recordActive,start:startRecording,stop:stopRecording,discard}=useLocalRecording();
const recognitionActive=ref(false);
const levels:Level[]=['A2','B1','B2'];
function prepareRecognition(){stop();audio.value?.pause()}
const level=ref<Level>('A2'),lessons=ref<Lesson[]>([]),stats=ref<Stat[]>([]),lessonId=ref(''),audio=ref<HTMLAudioElement|null>(null);
const referencePlayed=ref(false),replayed=ref(false),rating=ref<Rating|null>(null),attemptId=ref(''),busy=ref(false),saved=ref(false),error=ref(''),statsError=ref(''),recordLocale=ref<'en-US'|'en-GB'>('en-US');
const filtered=computed(()=>lessons.value.filter(l=>l.level===level.value));
const current=computed(()=>filtered.value.find(l=>l.id===lessonId.value));
const currentStats=computed(()=>stats.value.find(s=>s.level===level.value));
const canSave=computed(()=>!!current.value&&!!recordUrl.value&&referencePlayed.value&&replayed.value&&!!rating.value&&!saved.value&&!busy.value&&!recordActive.value&&!recognitionActive.value);
let pending:{id:string;lessonId:string;locale:string;durationMs:number;rating:Rating}|null=null;
async function api<T>(path:string,init?:RequestInit):Promise<T>{
  const response=await fetch('/api/practice/shadowing'+path,{...init,headers:{'Content-Type':'application/json'}});
  if(!response.ok){const d=await response.json().catch(()=>null);throw Error(Array.isArray(d?.message)?d.message.join('；'):d?.message||'请求失败')}
  return response.json();
}
async function statsRefresh(){try{stats.value=await api<Stat[]>('/stats');statsError.value=''}catch{statsError.value='历史统计暂不可用。'}}
async function load(){busy.value=true;error.value='';try{lessons.value=await api<Lesson[]>('/lessons');lessonId.value=filtered.value[0]?.id||'';await statsRefresh()}catch(e){error.value=e instanceof Error?e.message:'读取失败'}finally{busy.value=false}}
function resetTake(){stop();audio.value?.pause();discard();referencePlayed.value=false;replayed.value=false;rating.value=null;attemptId.value='';pending=null;saved.value=false;error.value=''}
function canDiscard(){return !busy.value&&!recognitionActive.value&&(!recordActive.value||window.confirm('停止正在进行的录音？'))&&(!recordUrl.value||saved.value||window.confirm('丢弃尚未保存的本次练习？录音仅保留在当前页面。'))}
function changeLevel(next:Level){if(next===level.value||!canDiscard())return;resetTake();level.value=next;lessonId.value=filtered.value[0]?.id||''}
function choose(id:string){if(id===lessonId.value||!canDiscard())return;resetTake();lessonId.value=id}
function listen(text:string,slow=false,whole=false){
  if(recordActive.value||busy.value||recognitionActive.value)return;
  audio.value?.pause();
  play(text,slow,whole?()=>{referencePlayed.value=true}:undefined);
}
function changeAccent(){stop();referencePlayed.value=false}
async function record(){
  if(!current.value||!referencePlayed.value||busy.value||playing.value||recordActive.value||recognitionActive.value)return;
  if(recordUrl.value&&!saved.value&&!window.confirm('重新录制会替换本次录音，继续？'))return;
  stop();audio.value?.pause();replayed.value=false;rating.value=null;saved.value=false;pending=null;error.value='';attemptId.value=crypto.randomUUID();recordLocale.value=locale.value;
  await startRecording();
}
function audioStarted(){if(recognitionActive.value){audio.value?.pause();return}stop()}
function audioEnded(){if(recordUrl.value)replayed.value=true}
function discardTake(){if(!canDiscard())return;resetTake()}
function back(){if(!canDiscard())return;resetTake();emit('back')}
async function save(){
  if(!canSave.value||!current.value||!rating.value)return;
  const payload=pending??{id:attemptId.value,lessonId:current.value.id,locale:recordLocale.value,durationMs:durationMs.value,rating:rating.value};
  pending=payload;busy.value=true;error.value='';
  try{await api('/attempts',{method:'POST',body:JSON.stringify(payload)});saved.value=true;pending=null;await statsRefresh()}catch(e){error.value='保存失败，请重试原记录：'+(e instanceof Error?e.message:'请求失败')}finally{busy.value=false}
}
function next(){const i=filtered.value.findIndex(l=>l.id===lessonId.value);const next=filtered.value[i+1];if(next)choose(next.id);else discardTake()}
onMounted(()=>void load());
function hasUnsavedWork(){return busy.value||recognitionActive.value||recordActive.value||!!recordUrl.value&&!saved.value}
defineExpose({allowLeave:canDiscard,hasUnsavedWork});
</script>
<template>
<section class="panel shadowing-panel" aria-label="跟读录音工作台">
  <div class="section-title"><div><h2>跟读录音工作台</h2><p class="sub">听句子、模仿节奏、录音回听、记录自评。</p></div><button type="button" class="quiet" :disabled="busy||recognitionActive" @click="back">返回练习中心</button></div>
  <p class="privacy sub">录音仅在主动录制时启用，音频暂存在当前浏览器，离开页面即清除。可选语音识别需另行授权，浏览器可能使用在线服务；项目提交仅保存句子、请求口音、录音时长和自评。</p>
  <div class="row controls"><button v-for="item in levels" :key="item" type="button" class="quiet" :aria-pressed="level===item" :disabled="busy||recordActive||recognitionActive" @click="changeLevel(item)">{{item}}</button><span v-if="currentStats" class="sub">已提交 {{currentStats.completed}} 次 · 录音时长 {{Math.round(currentStats.durationMs/1000)}} 秒</span></div>
  <p v-if="statsError" class="sub">{{statsError}}</p>
  <p v-if="!speechSupported||!recordSupported" class="error" role="status">完整练习需要支持语音合成及麦克风录音的安全浏览器。</p>
  <p v-if="error" class="error" role="alert">{{error}}</p>
  <button v-if="!lessons.length&&!busy" type="button" class="quiet" @click="load">重新读取材料</button>
  <div v-if="current" class="workbench">
    <aside class="lesson-list"><button v-for="(lesson,i) in filtered" :key="lesson.id" type="button" class="quiet" :aria-pressed="lesson.id===lessonId" :disabled="busy||recordActive||recognitionActive" @click="choose(lesson.id)"><span>句子 {{i+1}}</span><strong>{{lesson.text}}</strong></button></aside>
    <div class="lesson-main">
      <h3 lang="en">{{current.text}}</h3><p>{{current.translation}}</p><p class="sub">{{current.focus}}</p>
      <div class="row chunks"><button v-for="chunk in current.chunks" :key="chunk" type="button" class="quiet" :disabled="!speechSupported||recordActive||busy||recognitionActive" @click="listen(chunk)">{{chunk}}</button></div>
      <div class="step"><h4>1 · 听参考朗读</h4><label>口音 <select v-model="locale" :disabled="playing||busy||recordActive||!!recordUrl||recognitionActive" @change="changeAccent"><option value="en-US">美式英语</option><option value="en-GB">英式英语</option></select></label><p class="sub">{{voiceLabel}} · 浏览器合成语音</p><div class="row controls"><button type="button" class="quiet" :disabled="!speechSupported||recordActive||busy||recognitionActive" @click="listen(current.text,false,true)">正常播放</button><button type="button" class="quiet" :disabled="!speechSupported||recordActive||busy||recognitionActive" @click="listen(current.text,true,true)">慢速播放</button><button v-if="playing" type="button" class="quiet" @click="stop">停止</button></div><p v-if="speechError" class="error" role="alert">{{speechError}}</p><p class="sub" aria-live="polite">{{playing?'朗读中…':referencePlayed?'已完整播放参考句':'先完整听一遍'}}</p></div>
      <div class="step"><h4>2 · 模仿并录音</h4><p class="sub">朗读整句，最长 45 秒。录音时暂停参考朗读。</p><div class="row controls"><button type="button" :disabled="!recordSupported||!referencePlayed||playing||recordActive||busy||!!pending||recognitionActive" @click="record">{{recordUrl?'重新录制':'开始录音'}}</button><button v-if="recordState==='recording'" type="button" @click="stopRecording">结束录音</button><button v-if="recordState==='requesting'" type="button" class="quiet" @click="discard">取消权限请求</button><span aria-live="polite" class="sub">{{recordState==='requesting'?'等待麦克风权限…':recordState==='recording'?'正在录音 '+(elapsedMs/1000).toFixed(1)+' 秒':recordState==='stopping'?'处理中…':''}}</span></div><p v-if="recordError" class="error" role="alert">{{recordError}}</p></div>
      <div class="step"><h4>3 · 回听与自评</h4><template v-if="recordUrl"><audio :key="recordUrl" ref="audio" :src="recordUrl" controls preload="metadata" @play="audioStarted" @ended="audioEnded"/><p class="sub">本次录音 {{(durationMs/1000).toFixed(1)}} 秒 · {{replayed?'已完成回听':'请完整回听一次'}}</p><div class="row controls"><button type="button" class="quiet" :aria-pressed="rating==='retry'" :disabled="!replayed||busy||saved||!!pending" @click="rating='retry'">需要再练</button><button type="button" class="quiet" :aria-pressed="rating==='mostly'" :disabled="!replayed||busy||saved||!!pending" @click="rating='mostly'">基本跟上</button><button type="button" class="quiet" :aria-pressed="rating==='comfortable'" :disabled="!replayed||busy||saved||!!pending" @click="rating='comfortable'">流畅跟上</button></div><div class="row controls"><button type="button" :disabled="!canSave" @click="save">保存自评记录</button><button type="button" class="quiet" :disabled="busy||recognitionActive" @click="discardTake">清除本次录音</button><button v-if="saved" type="button" class="quiet" :disabled="recognitionActive" @click="next">继续练习</button></div><p v-if="saved" role="status">练习记录已保存。录音仍仅存在当前页面。</p></template><p v-else class="sub">录音完成后可在此回听和对比参考句。</p></div>
      <SpeechComparison :key="current.id" :reference="current.text" :locale="locale" :blocked="recordActive||playing||busy" @prepare="prepareRecognition" @active="recognitionActive=$event"/>
    </div>
  </div>
  <p class="sub">自评反映本次主观体验；可选文本比对仅显示转写差异，未进行发音准确度评分。练习句为项目原创，等级为目标难度。</p>
</section>
</template>
<style scoped>
.shadowing-panel{margin-top:16px;min-width:0}.privacy{padding:10px;border:1px solid #8884;border-radius:8px}.controls,.chunks{flex-wrap:wrap;align-items:center}.workbench{display:grid;grid-template-columns:minmax(160px,220px) minmax(0,1fr);gap:16px;margin:16px 0}.lesson-list{display:flex;flex-direction:column;gap:8px}.lesson-list button{text-align:left;white-space:normal;display:grid;gap:6px}.lesson-list button span{font-size:.8rem;font-weight:400}.lesson-main{min-width:0}.lesson-main h3{font-size:1.35rem;line-height:1.45}.step{border-top:1px solid #8884;margin-top:16px;padding-top:10px}.step h4{margin:0 0 8px}.step audio{max-width:100%;width:100%}.step select{font:inherit;padding:6px}.shadowing-panel button[aria-pressed="true"]{outline:2px solid currentColor;outline-offset:-2px}.error{color:#b42318}@media(max-width:760px){.workbench{grid-template-columns:1fr}}
</style>
