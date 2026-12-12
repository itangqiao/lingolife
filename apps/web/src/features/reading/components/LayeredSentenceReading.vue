<script setup lang="ts">
import LoadingSkeleton from '../../../components/LoadingSkeleton.vue';
import {computed,onMounted,onUnmounted,ref,watch} from 'vue';
import {readingLayers,type ReadingAnalysis} from '../model/sentence-reading-layers';
type Rating='retry'|'partial'|'comfortable';
type Focus='core'|'modifiers'|'meaning'|'none';
type Attempt={id:string;rating:Rating;focus:Focus;createdAt:string};
type Progress={version:number;counts:Record<Rating,number>;recent:Attempt[]};
const props=defineProps<{sentenceId:string;title:string;source:string;version:number;analysis:ReadingAnalysis;archived:boolean}>();
const emit=defineEmits<{back:[];busy:[value:boolean]}>();
const steps=['简化主干','分层结构','完整原句','理解自评'];
const ratings:Record<Rating,string>={retry:'仍有困难',partial:'基本理解',comfortable:'可以独立理解'};
const focuses:Record<Focus,string>={core:'主干定位',modifiers:'从句与修饰关系',meaning:'词义与整句含义',none:'暂无困难'};
const stage=ref(0),depth=ref(0),translation=ref(false),rating=ref<Rating|null>(null),focus=ref<Focus|null>(null);
const attemptId=ref(crypto.randomUUID()),pending=ref(false),saved=ref<Attempt|null>(null),busy=ref(false),loading=ref(false),error=ref(''),historyError=ref(''),progress=ref<Progress|null>(null);
const layers=computed(()=>readingLayers(props.analysis));
const visible=computed(()=>layers.value.nodes.filter(n=>n.depth<=depth.value));
const selectedFocus=computed(()=>rating.value==='comfortable'?'none':focus.value);
const valid=computed(()=>!!rating.value&&!!selectedFocus.value&&(rating.value==='comfortable'||selectedFocus.value!=='none'));
const total=computed(()=>Object.values(progress.value?.counts||{}).reduce((n,v)=>n+v,0));
const guidance=computed(()=>{const f=saved.value?.focus;return f==='core'?'下一次先定位主要事件和谓语，再对照简化主干。':f==='modifiers'?'下一次先查看根层范围，逐项核对从句修饰的对象。':f==='meaning'?'下一次核对上下文义项、搭配和原句译文。':f==='none'?'可进入新的句子，尝试在未展开解析前理解原文。':''});
let active=true;
watch(busy,v=>emit('busy',v),{flush:'sync'});
async function api<T>(path:string,body?:unknown):Promise<T>{
 const r=await fetch('/api/personal-sentences/'+encodeURIComponent(props.sentenceId)+path,body===undefined?{}:{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify(body)});
 const d=await r.json();if(!r.ok)throw Error(Array.isArray(d.message)?d.message.join('；'):d.message||'请求失败');return d;
}
async function load(){
 loading.value=true;historyError.value='';
 try{const p=await api<Progress>('/reading-progress?version='+props.version);if(active)progress.value=p}
 catch(e){if(active)historyError.value=e instanceof Error?e.message:'读取失败'}finally{if(active)loading.value=false}
}
function chooseRating(value:Rating){if(pending.value||saved.value)return;rating.value=value;focus.value=value==='comfortable'?'none':null}
function back(){if(!busy.value&&(!pending.value||saved.value||window.confirm('提交结果尚未确认，离开后可在历史中核对。')) )emit('back')}
function restart(){if(busy.value||pending.value)return;stage.value=0;depth.value=0;translation.value=false;rating.value=null;focus.value=null;saved.value=null;attemptId.value=crypto.randomUUID();error.value=''}
async function submit(){
 if(busy.value||saved.value||props.archived||!valid.value||!rating.value||!selectedFocus.value)return;
 pending.value=true;busy.value=true;error.value='';
 try{const row=await api<Attempt>('/reading-attempts',{id:attemptId.value,version:props.version,rating:rating.value,focus:selectedFocus.value});if(active){saved.value=row;pending.value=false;await load()}}
 catch(e){if(active)error.value='提交未确认，请重试同一自评：'+(e instanceof Error?e.message:'请求失败')}
 finally{if(active)busy.value=false}
}
onMounted(()=>void load());onUnmounted(()=>{active=false;emit('busy',false)});
</script>
<template>
<section class="layered-reading" aria-label="分层精读">
 <div class="layer-head"><div><h3>分层精读 · {{title||'个人收藏句'}}</h3><p class="sub">解析 v{{version}}<span v-if="source"> · {{source}}</span></p></div><button type="button" class="quiet" :disabled="busy" @click="back">返回解析</button></div>
 <div class="reading-steps" aria-label="阅读进度"><span v-for="(name,i) in steps" :key="name" :class="{current:i===stage,done:i<stage}" :aria-current="i===stage?'step':undefined">{{i+1}}. {{name}}</span></div>
 <div class="reading-stage">
  <template v-if="stage===0"><h4>先读主要事件</h4><p v-if="analysis.core" class="english" lang="en">{{analysis.core}}</p><p v-else class="sub">此版本尚未填写简化主干，可直接查看根层结构。</p><p class="sub">主干是已保存的教学简化表达，可能省略条件、修饰及其他信息。</p></template>
  <template v-else-if="stage===1">
   <h4>按已保存的结构逐层阅读</h4><p class="sub">当前展示第 {{depth+1}} 层及其上层，共 {{layers.maxDepth+1}} 层。核对各部分承担的功能。</p>
   <div class="layer-rows"><article v-for="node in visible" :key="node.id" :style="{marginLeft:Math.min(node.depth,4)*10+'px'}"><small>第 {{node.depth+1}} 层 · {{node.label}}</small><p lang="en">{{node.text}}</p><p v-if="node.note" class="sub">{{node.note}}</p></article></div>
   <div class="layer-controls"><button type="button" class="quiet" :disabled="depth===0" @click="depth--">收起一层</button><button type="button" class="quiet" :disabled="depth>=layers.maxDepth" @click="depth++">展开下一层</button></div>
  </template>
  <template v-else-if="stage===2"><h4>连贯读完整原句</h4><p class="english" lang="en">{{analysis.chunks.join('')}}</p><button v-if="analysis.translation" type="button" class="quiet" @click="translation=!translation">{{translation?'收起译文':'核对译文'}}</button><p v-if="translation">{{analysis.translation}}</p><p class="sub">尝试理解事件、条件和修饰关系，按需核对保存的译文。</p></template>
  <template v-else><h4>理解自评</h4><p class="sub">记录本次阅读后的主观理解程度，作为后续重读参考。</p>
   <p v-if="archived" class="sub">归档句可阅读和回看历史；恢复收藏后可保存新的自评。</p>
   <template v-else><div class="rating-options"><button v-for="(name,key) in ratings" :key="key" type="button" class="quiet" :aria-pressed="rating===key" :disabled="pending||!!saved||busy" @click="chooseRating(key)">{{name}}</button></div>
   <fieldset v-if="rating&&rating!=='comfortable'" :disabled="pending||!!saved||busy"><legend>目前主要困难</legend><label v-for="key in (['core','modifiers','meaning'] as const)" :key="key"><input v-model="focus" type="radio" :value="key" name="reading-focus">{{focuses[key]}}</label></fieldset>
   <button v-if="!saved" type="button" :disabled="!valid||busy" @click="submit">{{busy?'保存中…':pending?'重试提交':'保存本次自评'}}</button>
   <div v-else role="status"><p><strong>已保存：{{ratings[saved.rating]}}</strong> · {{focuses[saved.focus]}}</p><p>{{guidance}}</p></div>
   <p v-if="error" role="alert" class="reading-error">{{error}}</p></template>
  </template>
  <div class="layer-controls"><button type="button" class="quiet" :disabled="stage===0||busy||pending||!!saved" @click="stage--">上一步</button><button v-if="stage<3" type="button" :disabled="busy" @click="stage++">下一步 · {{steps[stage+1]}}</button><button v-if="stage===3&&(saved||archived)" type="button" class="quiet" @click="restart">重新精读</button></div>
 </div>
 <details class="reading-history"><summary>当前解析版本自评记录 · {{total}} 次</summary><LoadingSkeleton v-if="loading" layout="lines" :rows="2" label="读取自评记录" /><p v-if="historyError" role="alert" class="reading-error">{{historyError}} <button type="button" class="quiet" :disabled="loading||busy" @click="load">重试</button></p><template v-if="progress"><p class="sub">仍有困难 {{progress.counts.retry}} · 基本理解 {{progress.counts.partial}} · 独立理解 {{progress.counts.comfortable}}</p><p v-if="!progress.recent.length" class="sub">此版本暂无自评。</p><div v-for="row in progress.recent" :key="row.id" class="history-row"><strong>{{ratings[row.rating]}} · {{focuses[row.focus]}}</strong><small>{{new Date(row.createdAt).toLocaleString()}}</small></div><p class="sub">最近 20 次；每个解析版本独立统计。</p></template></details>
 <p class="sub">自评独立保存，不自动评分、调用模型或调整词汇星级和 FSRS。</p>
</section>
</template>
<style scoped>
.layered-reading{min-width:0;overflow-wrap:anywhere;border:1px solid #8884;border-radius:10px;padding:14px}.layer-head,.layer-controls{display:flex;align-items:center;justify-content:space-between;gap:8px;flex-wrap:wrap}.layer-head h3,.reading-stage h4{margin:0}.reading-steps{display:grid;grid-template-columns:repeat(4,minmax(0,1fr));gap:6px;margin:14px 0;font-size:12px}.reading-steps span{padding:7px;border-bottom:2px solid #8884}.reading-steps .current{font-weight:700;border-color:currentColor}.reading-steps .done{opacity:.7}.reading-stage{border:1px solid #8884;border-radius:8px;padding:14px}.english{font-size:1.25rem;line-height:1.8;white-space:pre-wrap}.layer-rows{display:grid;gap:7px;margin:12px 0}.layer-rows article{border:1px solid #8884;border-left-width:3px;border-radius:6px;padding:9px;min-width:0}.layer-rows p{margin:4px 0;line-height:1.6;white-space:pre-wrap}.layer-controls{margin-top:14px;justify-content:flex-start}.rating-options{display:flex;flex-wrap:wrap;gap:6px;margin:12px 0}.rating-options button[aria-pressed=true]{outline:2px solid currentColor;outline-offset:-2px}.reading-stage fieldset{border:1px solid #8884;border-radius:6px;margin:12px 0;padding:10px}.reading-stage fieldset label{display:flex;align-items:center;gap:6px;margin:6px 0}.reading-history{margin:14px 0}.history-row{display:grid;gap:3px;border-bottom:1px solid #8883;padding:8px 0;font-size:13px}.reading-error{color:#b42318}@media(max-width:540px){.reading-steps{grid-template-columns:repeat(2,minmax(0,1fr))}}
</style>
