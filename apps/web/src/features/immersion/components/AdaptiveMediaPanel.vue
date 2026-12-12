<script setup lang="ts">
import LoadingSkeleton from '../../../components/LoadingSkeleton.vue';
import {computed,onUnmounted,ref,watch} from 'vue';
import {assessMediaCues,type AdaptiveWord,type FitBand} from '../../training/model/media-adaptive';
import {formatMediaTime,type SubtitleCue} from '../../training/model/local-subtitles';
import {bankLabel} from '../../vocabulary/model/vocabulary-tags';
type Bank={id:string;name:string};
const props=defineProps<{cues:SubtitleCue[];targetBankId:string|null;duration:number|null;latest:ReadonlyMap<string,number>;selected:string;disabled:boolean;revision:number}>();
const emit=defineEmits<{choose:[id:string]}>();
const open=ref(false),words=ref<AdaptiveWord[]>([]),banks=ref<Bank[]>([]),scope=ref(''),minimum=ref(.8),maximum=ref(2),includeRecorded=ref(false),filter=ref<FitBand|'all'>('fit'),page=ref(1),loading=ref(false),ready=ref(false),error=ref('');
let request=0,active=true;
const labels:Record<FitBand,string>={fit:'适量挑战',review:'巩固复习',stretch:'较高词汇负担',insufficient:'不适合本轮'};
const rows=computed(()=>ready.value&&open.value?assessMediaCues(props.cues,words.value,{minimumCoverage:minimum.value,maxChallenge:maximum.value,targetBankId:scope.value||null,mediaDuration:props.duration,includeRecorded:includeRecorded.value},props.latest):[]);
const counts=computed(()=>({fit:rows.value.filter(r=>r.band==='fit').length,review:rows.value.filter(r=>r.band==='review').length,stretch:rows.value.filter(r=>r.band==='stretch').length,insufficient:rows.value.filter(r=>r.band==='insufficient').length}));
const filtered=computed(()=>rows.value.filter(r=>filter.value==='all'||r.band===filter.value));
const pages=computed(()=>Math.max(1,Math.ceil(filtered.value.length/10)));
const visible=computed(()=>filtered.value.slice((page.value-1)*10,page.value*10));
watch([minimum,maximum,scope,filter,includeRecorded],()=>page.value=1);
watch(pages,n=>page.value=Math.min(page.value,n));
watch(()=>props.revision,()=>{if(open.value)void load();else ready.value=false});
async function load(){
 const token=++request;loading.value=true;error.value='';
 try{
  const response=await fetch('/api/practice/media-vocabulary/catalog');
  if(!response.ok)throw Error('读取个人词汇失败');
  const data=await response.json() as {words:AdaptiveWord[];banks:Bank[]};
  if(!active||token!==request)return;
  words.value=data.words;banks.value=data.banks;
  if(!ready.value){scope.value=props.targetBankId&&banks.value.some(b=>b.id===props.targetBankId)?props.targetBankId:''}
  else if(scope.value&&!banks.value.some(b=>b.id===scope.value))scope.value='';
  ready.value=true;
 }catch(e){if(active&&token===request){ready.value=false;error.value=e instanceof Error?e.message:'读取失败'}}
 finally{if(active&&token===request)loading.value=false}
}
function toggle(){open.value=!open.value;if(open.value&&!ready.value&&!loading.value)void load()}
onUnmounted(()=>{active=false;request++});
</script>
<template>
<section class="adaptive-media" aria-label="i+1 智能片段筛选">
 <div class="row controls"><div><h3>i+1 片段推荐</h3><p class="sub">依据个人词汇状态，寻找负担适中的原声片段。</p></div><button type="button" class="quiet" :disabled="disabled" @click="toggle">{{open?'收起推荐':'分析字幕难度'}}</button></div>
 <template v-if="open">
  <p class="sub">以全库单词星级和已有释义估算熟悉词位置；新词、待补释义和未收录词单独统计。未收录词状态未知，短语只作为学习目标信号。此规则是可调的教学启发式，未评估语法、语速、口音或 CEFR。</p>
  <p v-if="error" role="alert" class="error">{{error}}</p>
  <div class="row controls"><button type="button" class="quiet" :disabled="loading||disabled" @click="load">{{loading?'读取中…':'刷新词汇状态'}}</button></div>
  <LoadingSkeleton v-if="loading&&!ready" layout="list" :rows="3" label="正在读取个人词汇" /><template v-if="ready">
   <div class="row controls"><label>优先目标词库 <select v-model="scope"><option value="">全部个人词汇</option><option v-for="bank in banks" :key="bank.id" :value="bank.id">{{bankLabel(bank.name)}}</option></select></label><label>最低熟悉词比例 <select v-model.number="minimum"><option :value=".7">70%</option><option :value=".8">80%</option><option :value=".9">90%</option><option :value=".95">95%</option></select></label><label>最多不同挑战词 <select v-model.number="maximum"><option :value="1">1</option><option :value="2">2</option><option :value="3">3</option></select></label></div>
   <p class="sub"><label><input v-model="includeRecorded" type="checkbox"> 将唯一的已记录词形关联纳入熟悉度估算（独立标注）</label></p><div class="fit-summary"><button v-for="band in (['fit','review','stretch','insufficient'] as const)" :key="band" type="button" class="quiet" :aria-pressed="filter===band" @click="filter=band"><strong>{{counts[band]}}</strong><span>{{labels[band]}}</span></button></div>
   <div class="row controls"><label>查看 <select v-model="filter"><option value="all">全部片段</option><option value="fit">适量挑战</option><option value="review">巩固复习</option><option value="stretch">较高词汇负担</option><option value="insufficient">过短、过长或越界</option></select></label><span class="sub">当前 {{filtered.length}} 个片段</span></div>
   <p class="sub">默认熟悉词比例 80%、1–2 个不同挑战词、至少 5 个英文词元。组内优先本次最近答错、尚未全对及含目标学习词的片段。原文保持隐藏。</p>
   <p v-if="!visible.length" class="sub">该条件下暂无片段。可降低熟悉词比例、增加挑战词数，或查看较高词汇负担。</p>
   <div v-for="row in visible" :key="row.id" class="fit-row"><div><strong>片段 {{row.index+1}} · {{formatMediaTime(row.start)}}–{{formatMediaTime(row.end)}}</strong><p class="sub">{{labels[row.band]}} · 熟悉 {{row.familiar}}/{{row.total}}（{{Math.round(row.coverage*100)}}%）· 其中关联估计 {{row.recordedFamiliar}} · 待学 {{row.trackedChallenge}} · 未收录 {{row.untracked}}</p><div class="fit-meter" role="img" :aria-label="'熟悉词 '+row.familiar+'，待学 '+row.trackedChallenge+'，未收录 '+row.untracked"><span :style="{width:(row.total?row.familiar/row.total*100:0)+'%'}"></span><span :style="{width:(row.total?row.trackedChallenge/row.total*100:0)+'%'}"></span><span :style="{width:(row.total?row.untracked/row.total*100:0)+'%'}"></span></div><p class="sub">不同挑战词 {{row.challengeCount}} · 目标学习词条 {{row.learningTargets}}<template v-if="row.lastWer!==null"> · 本次最近 WER {{Math.round(row.lastWer*100)}}%</template></p></div><button type="button" class="quiet" :disabled="disabled||!row.playable||row.id===selected" @click="emit('choose',row.id)">{{row.id===selected?'当前片段':row.playable?'练习此片段':'时间越界'}}</button></div>
   <div class="row controls"><button type="button" class="quiet" :disabled="page<=1" @click="page--">上一页</button><span class="sub">{{page}} / {{pages}}</span><button type="button" class="quiet" :disabled="page>=pages" @click="page++">下一页</button></div>
  </template>
 </template>
</section>
</template>
<style scoped>
.adaptive-media{border:1px solid #8884;border-radius:8px;padding:12px;margin:12px 0}.adaptive-media h3{margin:0}.controls{flex-wrap:wrap;align-items:center;gap:8px}.fit-summary{display:grid;grid-template-columns:repeat(auto-fit,minmax(125px,1fr));gap:8px;margin:10px 0}.fit-summary button{display:grid;gap:4px;text-align:left;white-space:normal}.fit-summary strong{font-size:1.35rem}.fit-summary button[aria-pressed=true]{outline:2px solid currentColor;outline-offset:-2px}.fit-row{display:flex;gap:12px;align-items:center;justify-content:space-between;padding:10px 0;border-top:1px solid #8884}.fit-row>div{flex:1;min-width:0}.fit-meter{display:flex;overflow:hidden;height:7px;border-radius:4px;background:#8882}.fit-meter span:nth-child(1){background:#5e987a}.fit-meter span:nth-child(2){background:#c9a35f}.fit-meter span:nth-child(3){background:#939ba6}.error{color:#b42318}@media(max-width:520px){.fit-row{align-items:flex-start;flex-direction:column}}
</style>
