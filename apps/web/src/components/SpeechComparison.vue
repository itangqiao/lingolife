<script setup lang="ts">
import { computed, onUnmounted, ref, watch } from 'vue';
import { compareSpeech, type Alignment } from '../utils/speech-comparison';
import { useSpeechRecognition } from '../composables/useSpeechRecognition';
const props=defineProps<{reference:string;locale:'en-US'|'en-GB';blocked:boolean}>();
const emit=defineEmits<{active:[value:boolean];prepare:[]}>();
const {supported,active,finishing,transcript,partial,error,start,stop,cancel,reset}=useSpeechRecognition();
const manual=ref(''),source=ref<'recognition'|'manual'>('recognition');
const actual=computed(()=>source.value==='manual'?manual.value:transcript.value);
const result=computed(()=>!active.value?compareSpeech(props.reference,actual.value):null);
const labels:Record<Alignment['kind'],string>={match:'匹配',missing:'疑似漏读',extra:'额外词',substitution:'识别差异'};
watch(active,value=>emit('active',value),{flush:'sync'});
watch(()=>[props.reference,props.locale],()=>{reset();manual.value='';source.value='recognition'});
watch(()=>props.blocked,value=>{if(value&&active.value)cancel()});
function begin(){
  if(props.blocked||active.value||!supported)return;
  if(!window.confirm('这将启动独立的麦克风重读识别。浏览器可能将这次语音发送给其在线识别服务。LingoLife 不上传或保存识别音频及转写。是否继续？'))return;
  emit('prepare');source.value='recognition';start(props.locale);
}
function clear(){reset();manual.value=''}
onUnmounted(()=>emit('active',false));
</script>
<template>
<section class="speech-comparison" aria-label="可选的语音识别与文本比对">
  <h4>4 · 可选：重读识别与文本比对</h4>
  <p class="sub">这是独立的一次重读，识别服务可能联网处理麦克风语音；原有本地录音不会被发送。结果仅在当前页面显示。也可手动输入自己听到的录音内容。</p>
  <div class="row"><button type="button" class="quiet" :aria-pressed="source==='recognition'" :disabled="active" @click="source='recognition'">语音识别</button><button type="button" class="quiet" :aria-pressed="source==='manual'" :disabled="active" @click="source='manual'">手动转写</button></div>
  <template v-if="source==='recognition'">
    <p v-if="!supported" class="sub">此浏览器未提供识别接口，可使用手动转写。</p>
    <div class="row"><button type="button" :disabled="!supported||blocked||active" @click="begin">开始独立重读识别</button><button v-if="active" type="button" class="quiet" :disabled="finishing" @click="stop">结束识别</button><button v-if="active" type="button" class="quiet" @click="cancel">取消</button></div>
    <p v-if="active" class="sub" aria-live="polite">{{finishing?'正在等待最终文本…':'正在识别，请重新朗读整句（最长 45 秒）'}}</p>
    <p v-if="error" role="alert" class="error">{{error}}</p>
    <p v-if="transcript" lang="en" class="transcript">{{transcript}}</p>
    <p v-if="partial" class="sub" lang="en">{{partial}}（临时结果）</p>
  </template>
  <template v-else><label>手动转写（与原文比对）<textarea v-model="manual" maxlength="2000" rows="3" placeholder="根据回听写下实际读出的词"></textarea></label></template>
  <template v-if="result">
    <p class="sub">来源：{{source==='recognition'?'浏览器最终识别文本':'手动输入'}} · 忽略大小写、标点与弯直撇号区别；缩写、数字转写和同音词仍可能产生差异。</p>
    <div class="comparison-metrics"><div><strong>{{result.matches}} / {{result.expectedCount}}</strong><small>匹配词</small></div><div><strong>{{result.missing}}</strong><small>疑似漏读</small></div><div><strong>{{result.extra}}</strong><small>额外词</small></div><div><strong>{{result.substitutions}}</strong><small>识别差异</small></div></div>
    <div class="alignment" aria-label="逐词对齐结果"><div v-for="(item,index) in result.alignment" :key="index" class="aligned-word" :class="item.kind"><span lang="en">{{item.expected||'—'}}</span><span lang="en">{{item.actual||'—'}}</span><small>{{labels[item.kind]}}</small></div></div>
    <p class="sub">上行原文，下行转写。文本错误率 {{Math.round(result.wordErrorRate*100)}}%（可超过 100%）。识别差异可能来自识别器、背景噪声或口音；这不是发音准确度、流利度或 IELTS 评分。</p>
    <button type="button" class="quiet" @click="clear">清除转写</button>
  </template>
  <p v-else-if="!active&&actual.trim()" class="sub">文本没有有效词或超出 200 词限制。</p>
</section>
</template>
<style scoped>
.speech-comparison{border-top:1px solid #8884;margin-top:16px;padding-top:12px}.speech-comparison h4{margin:0 0 8px}.speech-comparison .row{flex-wrap:wrap;margin:8px 0}.speech-comparison textarea{display:block;width:100%;box-sizing:border-box;margin-top:6px;font:inherit}.comparison-metrics{display:grid;grid-template-columns:repeat(4,minmax(0,1fr));gap:6px;margin:12px 0}.comparison-metrics>div{display:grid;gap:4px;padding:8px;border:1px solid #8884;border-radius:7px}.comparison-metrics small,.aligned-word small{font-size:.72rem}.alignment{display:flex;gap:6px;flex-wrap:wrap;margin:10px 0}.aligned-word{display:grid;gap:3px;padding:7px;border:1px solid #8884;border-radius:6px}.aligned-word.missing,.aligned-word.extra,.aligned-word.substitution{border:1px dashed currentColor}.aligned-word.missing span:first-child{text-decoration:underline}.aligned-word.extra span:nth-child(2){text-decoration:underline}.aligned-word.substitution span:nth-child(2){font-weight:700}.transcript{overflow-wrap:anywhere}.error{color:#b42318}@media(max-width:480px){.comparison-metrics{grid-template-columns:repeat(2,minmax(0,1fr))}}
</style>
