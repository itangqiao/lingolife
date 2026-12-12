<script setup lang="ts">
import { computed,onMounted,onUnmounted,ref,watch } from 'vue';
import { useWordSpeech } from '../../../composables/useWordSpeech';
type Level='A2'|'B1'|'B2';
type Item={id:string;title:string;topic:string;unlocked:boolean;chapterTitle:string};
type Turn={index:number;speaker:string;text:string;eligible:boolean;lastErrors:number|null};
type Lesson={id:string;revisionId:string;title:string;topic:string;turns:Turn[];reviewOrder:number[]};
type Score={alignment:{kind:'match'|'missing'|'extra'|'substitution';expected?:string;actual?:string}[];matches:number;missing:number;extra:number;substitutions:number;expectedCount:number;wordErrorRate:number};
type Result={id:string;reference:string;response:string;score:Score};
const emit=defineEmits<{back:[]}>();
const {supported,locale,voiceLabel,playing,error:audioError,play,stop}=useWordSpeech();
const level=ref<Level>('A2'),items=ref<Item[]>([]),lesson=ref<Lesson|null>(null),index=ref<number|null>(null),input=ref(''),heard=ref(false),result=ref<Result|null>(null),busy=ref(false),error=ref(''),fullPlaying=ref(false),fullCount=ref(0),requestId=ref(''),roundResults=ref<Record<number,Result>>({});
const review=ref(false);
type Payload={id:string;revisionId:string;turnIndex:number;response:string;locale:'en-US'|'en-GB'};
const pending=ref<Payload|null>(null);
let epoch=0,playEpoch=0;
const current=computed(()=>lesson.value?.turns.find(t=>t.index===index.value));
const available=computed(()=>lesson.value?.turns.filter(t=>t.eligible)||[]);
const order=computed(()=>review.value?lesson.value?.reviewOrder||[]:available.value.map(t=>t.index));
const labels={match:'匹配',missing:'漏词',extra:'多词',substitution:'替换'};
async function api<T>(path:string,body?:unknown):Promise<T>{
 const response=await fetch('/api'+path,body===undefined?{}:{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify(body)});
 if(!response.ok){const data=await response.json().catch(()=>null);throw Error(Array.isArray(data?.message)?data.message.join('；'):data?.message||'请求失败')}
 return response.json();
}
function stopAll(){playEpoch++;fullPlaying.value=false;stop()}
function resetAnswer(){stopAll();input.value='';heard.value=false;result.value=null;pending.value=null;requestId.value=crypto.randomUUID();error.value=''}
function leaveAllowed(){return !busy.value&&(!pending.value&&!input.value.trim()||!!result.value||window.confirm('本次未确认的听写将丢失，继续？'))}
async function load(){
 const e=++epoch;busy.value=true;error.value='';items.value=[];
 try{const data=await api<{items:Item[]}>('/story/listening?level='+level.value);if(e===epoch)items.value=data.items}
 catch(err){if(e===epoch)error.value=err instanceof Error?err.message:'读取失败'}finally{if(e===epoch)busy.value=false}
}
async function open(item:Item){
 if(busy.value||!item.unlocked)return;
 const e=++epoch;busy.value=true;error.value='';stopAll();
 try{const l=await api<Lesson>('/practice/intensive-listening/'+encodeURIComponent(item.id)+'?level='+level.value);if(e!==epoch)return;
 lesson.value=l;roundResults.value={};fullCount.value=0;review.value=false;index.value=l.turns.find(t=>t.eligible)?.index??null;resetAnswer();
 }catch(err){if(e===epoch)error.value=err instanceof Error?err.message:'读取失败'}finally{if(e===epoch)busy.value=false}
}
function changeLevel(){stopAll();void load()}
function choose(i:number){if(!lesson.value?.turns.some(t=>t.index===i&&t.eligible)||i===index.value||!leaveAllowed())return;index.value=i;resetAnswer()}
function switchReview(){if(!leaveAllowed())return;review.value=!review.value;index.value=order.value[0]??null;resetAnswer()}
function listen(slow=false){
 if(!current.value||busy.value||fullPlaying.value)return;
 const id=requestId.value;play(current.value.text,slow,()=>{if(id===requestId.value)heard.value=true});
}
function full(){
 if(!lesson.value||busy.value)return;
 stopAll();const token=playEpoch,turns=lesson.value.turns;let i=0;fullPlaying.value=true;
 function next(){if(token!==playEpoch)return;if(i>=turns.length){fullPlaying.value=false;fullCount.value++;return}play(turns[i++].text,false,next);if(!playing.value)fullPlaying.value=false}
 next();
}
function accentChanged(){stopAll();heard.value=false}
async function submit(blank=false){
 if(!lesson.value||!current.value||!heard.value||busy.value||playing.value||fullPlaying.value||result.value||(!pending.value&&!blank&&!input.value.trim()))return;
 const payload=pending.value??{id:requestId.value,revisionId:lesson.value.revisionId,turnIndex:current.value.index,response:blank?'':input.value,locale:locale.value};
 pending.value=payload;busy.value=true;error.value='';stopAll();
 const e=epoch;
 try{const saved=await api<Result>('/practice/intensive-listening/'+encodeURIComponent(lesson.value.id)+'/answers?level='+level.value,payload);if(e!==epoch)return;
 result.value=saved;roundResults.value={...roundResults.value,[payload.turnIndex]:saved};pending.value=null;
 }catch(err){if(e===epoch)error.value='保存失败，可重试原答案：'+(err instanceof Error?err.message:'请求失败')}finally{if(e===epoch)busy.value=false}
}
function next(){const i=order.value.indexOf(index.value??-1),target=order.value[i+1];if(target!==undefined)choose(target);else{stopAll();index.value=null;resetAnswer()}}
function retry(){if(busy.value||!result.value)return;resetAnswer()}
function returnCatalog(){if(!leaveAllowed())return;stopAll();lesson.value=null;resetAnswer();void load()}
function back(){if(!leaveAllowed())return;stopAll();emit('back')}
watch(audioError,value=>{if(value&&fullPlaying.value)stopAll()});
onMounted(()=>void load());onUnmounted(()=>{epoch++;stopAll()});
function hasUnsavedWork(){return busy.value||(!result.value&&(!!pending.value||!!input.value.trim()))}
defineExpose({allowLeave:leaveAllowed,hasUnsavedWork});
</script>
<template>
<section class="panel intensive-panel" aria-label="精听工作台">
 <div class="section-title"><div><h2>精听工作台</h2><p class="sub">完整对话 → 逐话轮听写 → 错漏词复听 → 跟读</p></div><button type="button" class="quiet" :disabled="busy" @click="back">返回练习中心</button></div>
 <p class="sub">复用已发布故事听力，遵守章节解锁规则。合成语音；原文按原始话轮组织，一轮可能含多个句子。</p>
 <p v-if="!supported" class="sub">当前浏览器不支持合成朗读，无法完成听写。</p><p v-if="error" class="error" role="alert">{{error}}</p>
 <template v-if="!lesson">
  <label>故事难度 <select v-model="level" :disabled="busy" @change="changeLevel"><option value="A2">A2</option><option value="B1">B1</option><option value="B2">B2</option></select></label>
  <div class="materials"><article v-for="item in items" :key="item.id"><small>{{item.topic}}</small><h3 lang="en">{{item.title}}</h3><p class="sub">{{item.chapterTitle}}</p><button type="button" :disabled="busy||!item.unlocked" @click="open(item)">{{item.unlocked?'打开精听':'完成前置章节解锁'}}</button></article></div>
  <p v-if="!items.length&&!busy" class="sub">当前没有可读取的材料。</p><button type="button" class="quiet" :disabled="busy" @click="load">刷新目录</button>
 </template>
 <template v-else>
  <div class="row controls"><h3 lang="en">{{lesson.title}}</h3><button type="button" class="quiet" :disabled="busy" @click="returnCatalog">返回材料目录</button></div>
  <div class="audio-box"><label>参考口音 <select v-model="locale" :disabled="playing||fullPlaying||busy||!!pending||!!result" @change="accentChanged"><option value="en-US">美式</option><option value="en-GB">英式</option></select></label><p class="sub">{{voiceLabel}} · 完整播放 {{fullCount}} 次</p><div class="row controls"><button type="button" class="quiet" :disabled="!supported||busy||fullPlaying" @click="full">听完整对话</button><button v-if="playing||fullPlaying" type="button" class="quiet" @click="stopAll">停止</button></div><p v-if="audioError" class="error" role="alert">{{audioError}}</p></div>
  <div class="row controls"><button type="button" class="quiet" :disabled="busy" :aria-pressed="review" @click="switchReview">{{review?'错句优先顺序':'按原文顺序'}}</button><span class="sub">本次已保存 {{Object.keys(roundResults).length}} / {{available.length}} 个不同话轮 · 最新 500 条历史内错句优先</span></div>
  <div class="turns"><button v-for="i in order" :key="i" type="button" class="quiet" :aria-pressed="index===i" :disabled="busy" @click="choose(i)">{{i+1}} · {{lesson.turns[i].speaker}}<small>{{roundResults[i]?'本次已答':lesson.turns[i].lastErrors===null?'待练':lesson.turns[i].lastErrors===0?'上次全对':'上次有误'}}</small></button></div>
  <p v-if="available.length!==lesson.turns.length" class="sub">部分话轮超过词数或索引上限，仅参与完整对话播放。</p>
  <template v-if="current"><h4>话轮 {{current.index+1}} · {{current.speaker}}</h4><div class="row controls"><button type="button" class="quiet" :disabled="!supported||busy||fullPlaying" @click="listen()">播放当前话轮</button><button type="button" class="quiet" :disabled="!supported||busy||fullPlaying" @click="listen(true)">慢速复听</button><span class="sub" aria-live="polite">{{playing?'播放中…':heard?'可以听写':'先完整听一遍当前话轮'}}</span></div>
   <label>听写英文<textarea v-model="input" rows="4" maxlength="4000" :disabled="!heard||busy||!!result||!!pending" placeholder="输入听到的完整话轮"></textarea></label>
   <div v-if="!result" class="row controls"><button type="button" :disabled="!heard||playing||fullPlaying||busy||(!pending&&!input.trim())" @click="submit()">{{pending?'重试原答案':'提交听写'}}</button><button type="button" class="quiet" :disabled="!heard||playing||fullPlaying||busy||!!pending" @click="submit(true)">这句没听懂</button></div>
   <div v-else class="feedback" role="status"><h4>原文</h4><p lang="en">{{result.reference}}</p><p class="sub">匹配 {{result.score.matches}} / {{result.score.expectedCount}} · 漏词 {{result.score.missing}} · 多词 {{result.score.extra}} · 替换 {{result.score.substitutions}} · WER {{Math.round(result.score.wordErrorRate*100)}}%</p><div class="alignment"><div v-for="(item,i) in result.score.alignment" :key="i" :class="item.kind"><span lang="en">{{item.expected||'—'}}</span><span lang="en">{{item.actual||'—'}}</span><small>{{labels[item.kind]}}</small></div></div><p class="sub">上行原文，下行听写。建议复听当前话轮并跟读，尝试找出词界、轻读和信息重音；标记为文本差异，不是自动语音诊断。</p><div class="row controls"><button type="button" class="quiet" :disabled="busy" @click="retry">遮住原文，再听写</button><button type="button" :disabled="busy" @click="next">下一话轮 / 完成</button></div></div>
  </template>
  <template v-else><h4>当前路线结束</h4><p>本次已提交 {{Object.keys(roundResults).length}} 个不同话轮。可选择上方话轮继续复习。</p></template>
 </template>
 <p class="sub">忽略大小写、标点和撇号字形差异；数字、缩写及拼写差异仍可能影响 WER。文本错误率可能超过 100%，与 IELTS 成绩或发音评分独立。</p>
</section>
</template>
<style scoped>
.intensive-panel{min-width:0}.controls{flex-wrap:wrap;align-items:center;gap:8px;margin:10px 0}.materials{display:grid;grid-template-columns:repeat(auto-fit,minmax(190px,1fr));gap:12px;margin:12px 0}.materials article,.audio-box,.feedback{border:1px solid #8884;border-radius:8px;padding:12px}.materials h3{font-size:1rem}.turns,.alignment{display:flex;flex-wrap:wrap;gap:6px;margin:12px 0}.turns button,.alignment>div{display:grid;gap:4px;text-align:left;white-space:normal}.intensive-panel button[aria-pressed=true]{outline:2px solid currentColor;outline-offset:-2px}.intensive-panel textarea{width:100%;box-sizing:border-box;display:block;margin:8px 0;font:inherit}.alignment>div{padding:6px;border:1px solid #8884;border-radius:6px}.alignment>div:not(.match){border-style:dashed}.alignment small,.turns small{font-size:.75rem}.error{color:#b42318}
</style>
