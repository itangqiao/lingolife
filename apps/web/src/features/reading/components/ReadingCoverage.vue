<script setup lang="ts">
import {computed,onMounted,ref} from 'vue';
import {useWordSpeech} from '../../../composables/useWordSpeech';
const props=defineProps<{documentId:string;autoAnalyze?:boolean}>();
const emit=defineEmits<{refresh:[];locate:[offset:number]}>();
type Row={token:string;count:number;context:string;offset:number;rank:number|null;lemma:string|null;known:boolean;ready:boolean;cooling:boolean;word:null|{id:string;meaning:string;part:string;phonetic:string;mastery:string;breadthState:null|{dueAt:string|null}};reference:null|{translation:string;part:string;phonetic:string;snapshotId:string}};
type Plan={id:string;bank:{id:string;name:string};targets:string[];rows:Row[];known:number;ready:number;missingMeaning:number;baselinePercent:number;projectedPercent:number;currentPercent:number;deltaPercent:number;createdAt:string};
type Result={name:string;digest:string;frequencySnapshotId:string|null;coverage:{tokens:number;unique:number;exactKnown:number;mappedKnown:number;exactPercent:number;withFormsPercent:number;recordedNew:number;unassessed:number};candidates:Row[];plans:Plan[]};
const result=ref<Result|null>(null),busy=ref(false),error=ref(''),notice=ref(''),selected=ref<string[]>([]),activeId=ref(''),budget=ref(20),drafts=ref<Record<string,string>>({}),pending=ref<Record<string,{id:string;action:'known'|'later'}>>({});
const {supported,play,stop,playing,spokenText}=useWordSpeech();
function speak(text:string){if(playing.value&&spokenText.value===text)stop();else play(text)}
const active=computed(()=>result.value?.plans.find(p=>p.id===activeId.value)??null);
const selectedRows=computed(()=>result.value?.candidates.filter(r=>selected.value.includes(r.token))??[]);
const selectedHits=computed(()=>selectedRows.value.reduce((n,r)=>n+r.count,0));
const projected=computed(()=>{const c=result.value?.coverage;if(!c?.tokens)return 0;return Math.round((c.exactKnown+c.mappedKnown+selectedHits.value)*1000/c.tokens)/10});
const visibleRows=computed(()=>active.value?.rows.filter(r=>!r.known)??[]);
const endpoint=()=>'/api/reading/'+encodeURIComponent(props.documentId)+'/radar';
async function request<T>(url:string,body?:unknown):Promise<T>{
 const r=await fetch(url,body===undefined?undefined:{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify(body)});
 const data=await r.json();if(!r.ok)throw Error(Array.isArray(data.message)?data.message.join('；'):data.message||'读取阅读雷达失败');return data
}
function chooseBudget(){selected.value=result.value?.candidates.slice(0,budget.value).map(r=>r.token)??[]}
function toggleToken(token:string,checked:boolean){if(checked){if(selected.value.length<50&&!selected.value.includes(token))selected.value=[...selected.value,token]}else selected.value=selected.value.filter(t=>t!==token)}
async function reload(reset=false){
 const data=await request<Result>(endpoint());result.value=data;
 if(reset)chooseBudget();else selected.value=selected.value.filter(t=>data.candidates.some(r=>r.token===t));
 if(!data.plans.some(p=>p.id===activeId.value))activeId.value=data.plans[0]?.id??'';
}
async function run(fn:()=>Promise<void>){if(busy.value)return;busy.value=true;error.value='';notice.value='';try{await fn()}catch(e){error.value=e instanceof Error?e.message:'操作失败'}finally{busy.value=false}}
function load(){void run(()=>reload(!result.value))}
onMounted(()=>{if(props.autoAnalyze)load()});
function save(){void run(async()=>{
 if(!result.value||!selected.value.length)return;
 const response=await request<{id:string;createdWords:number;addedLinks:number;replayed:boolean}>(endpoint(),{digest:result.value.digest,tokens:selected.value});
 activeId.value=response.id;await reload();notice.value=response.replayed?'已恢复原阅读计划。':'已建立阅读计划 · 新词 '+response.createdWords+' 个 · 新增词库成员 '+response.addedLinks+' 个。';emit('refresh');
})}
function annotate(row:Row){void run(async()=>{
 if(!active.value)return;
 const meaning=drafts.value[row.token]?.trim();if(!meaning)return;
 await request(endpoint()+'/'+encodeURIComponent(active.value.id)+'/meaning',{token:row.token,meaning});
 delete drafts.value[row.token];await reload();emit('refresh');notice.value='释义已保存，可开始确认理解。';
})}
function decide(row:Row,action:'known'|'later'){void run(async()=>{
 if(!row.word||!row.ready)return;
 const key=row.word.id,old=pending.value[key];
 if(old&&old.action!==action)throw Error('上次操作尚未确认，请重试相同操作或刷新页面');
 const body=old??{id:crypto.randomUUID(),action};pending.value[key]=body;
 await request('/api/words/'+encodeURIComponent(key)+'/breadth-decision',body);
 delete pending.value[key];await reload();emit('refresh');notice.value=action==='known'?'已记录确认理解，覆盖率已重新计算。':'已暂缓，按万词速览复现计划处理。';
})}
function formatDelta(n:number){return (n>0?'+':'')+n.toFixed(1)+' 个百分点'}
function hasUnsavedWork(){return busy.value||Object.keys(pending.value).length>0||Object.values(drafts.value).some(text=>text.trim())}
function allowLeave(){return !busy.value&&(!hasUnsavedWork()||window.confirm('离开本次词汇雷达？尚未确认的学习操作和释义草稿需要重新检查。'))}
defineExpose({allowLeave,hasUnsavedWork});
</script>
<template><section class="panel radar">
 <div class="row"><h2>阅读词汇雷达</h2><button class="quiet" :disabled="busy" @click="load">{{busy?'处理中…':result?'重新分析':'分析全文'}}</button></div>
 <p class="sub">先攻克文章中最常出现的待学词，再返回原文。分析精确词形，保留明确词形映射的推定覆盖。</p>
 <p v-if="error" role="alert" class="notice error">{{error}}</p><p v-if="notice" role="status" class="sub">{{notice}}</p>
 <template v-if="result">
  <div class="radar-metrics"><div><span>总词次</span><strong>{{result.coverage.tokens.toLocaleString()}}</strong></div><div><span>精确已认识</span><strong>{{result.coverage.exactPercent}}%</strong></div><div><span>含词形推定</span><strong>{{result.coverage.withFormsPercent}}%</strong></div><div><span>待学 / 未评估</span><strong>{{result.coverage.recordedNew+result.coverage.unassessed}}</strong></div></div>
  <p class="sub">不同词形 {{result.coverage.unique}} · 已录入待学 {{result.coverage.recordedNew}} 词次 · 未评估 {{result.coverage.unassessed}} 词次。覆盖率与文章理解率独立。</p>
  <details v-if="result.candidates.length" open><summary>制定下一轮突破计划</summary>
   <div class="row"><label>优先学习 <select v-model.number="budget" :disabled="busy" @change="chooseBudget"><option v-for="n in [10,20,30,50]" :key="n" :value="n">{{n}} 词</option></select></label><button class="quiet" :disabled="busy" @click="chooseBudget">重选高收益词</button><button class="quiet" :disabled="busy" @click="selected=[]">清空</button></div>
   <p>已选择 {{selectedRows.length}} 词 · 覆盖 {{selectedHits}} 个当前未知词次</p>
   <div class="projection"><div class="row"><span>当前含推定覆盖 {{result.coverage.withFormsPercent}}%</span><strong>假设全部认识后 {{projected}}%</strong></div><progress :value="projected" max="100"></progress><p class="sub">仅模拟选中词形变为已认识时的覆盖率，其他词保持原状；实际结果以重新分析为准。</p></div>
   <div class="radar-candidates"><article v-for="r in result.candidates" :key="r.token" class="radar-row">
    <label class="select-token"><input type="checkbox" :checked="selected.includes(r.token)" :disabled="busy||(!selected.includes(r.token)&&selected.length>=50)" @change="toggleToken(r.token,($event.target as HTMLInputElement).checked)"><strong>{{r.token}}</strong></label>
    <div><p class="sub">{{r.count}} 次<span v-if="r.rank"> · OANC 书面词头精确排名 #{{r.rank}}</span><span v-if="r.lemma"> · 原型 {{r.lemma}}</span> · {{r.word?.meaning.trim()?'已有释义':'待补释义'}}</p><p v-if="r.word?.meaning||r.reference?.translation">{{r.word?.meaning||r.reference?.translation}}</p><p class="context">{{r.context}}</p></div>
    <button class="quiet" :disabled="busy" @click="emit('locate',r.offset)">定位原文</button>
   </article></div>
   <p class="sub">最多展示 100 个按本文出现次数筛选的待学词；同频使用已导入的 OANC 书面词头排名辅助排序。没有排名的词保留为未知排名。</p>
   <button :disabled="busy||!selectedRows.length" @click="save">收录所选词并保存阅读计划</button>
  </details><p v-else class="sub">当前没有可选的待学词形，或正文没有可识别英文词。</p>
  <template v-if="result.plans.length"><h3>我的阅读计划</h3><label>历史计划 <select v-model="activeId" :disabled="busy"><option v-for="p in result.plans" :key="p.id" :value="p.id">{{new Date(p.createdAt).toLocaleString()}} · {{p.targets.length}} 词 · {{p.known}} 已认识</option></select></label>
   <template v-if="active"><div class="plan-summary"><p><strong>{{active.known}} / {{active.targets.length}} 已认识</strong> · {{active.ready}} 可学 · {{active.missingMeaning}} 待补释义</p><progress :value="active.known" :max="active.targets.length"></progress>
    <div class="radar-metrics"><div><span>计划建立时</span><strong>{{active.baselinePercent}}%</strong></div><div><span>计划预估</span><strong>{{active.projectedPercent}}%</strong></div><div><span>当前覆盖</span><strong>{{active.currentPercent}}%</strong></div><div><span>实际覆盖变化</span><strong>{{formatDelta(active.deltaPercent)}}</strong></div></div>
    <p class="sub">独立目标词库：{{active.bank.name}}。可在我的词汇 → 万词速览中选择该词库，继续复习。整体覆盖变化可能来自其他学习活动。</p></div>
    <p v-if="!visibleRows.length" class="sub">所选词形全部已确认认识，建议返回原文完整阅读。</p>
    <article v-for="r in visibleRows" :key="r.token" class="study-row"><div class="row"><strong>{{r.token}}</strong><span class="sub">{{r.count}} 次 · {{r.word?.part||r.reference?.part}} {{r.word?.phonetic||r.reference?.phonetic}}</span><button v-if="supported" class="quiet" @click="speak(r.token)">发音</button><button class="quiet" :disabled="busy" @click="emit('locate',r.offset)">定位</button></div>
     <p class="context">{{r.context}}</p><p v-if="r.word?.meaning.trim()" class="meaning">{{r.word.meaning}}</p>
     <template v-else-if="r.word"><p v-if="r.reference?.translation" class="sub">ECDICT 参考：{{r.reference.translation}}（请核对当前语境）</p><div class="row"><textarea v-model="drafts[r.token]" rows="2" maxlength="2000" :disabled="busy" placeholder="填写你确认的释义"></textarea><button v-if="r.reference?.translation" class="quiet" :disabled="busy" @click="drafts[r.token]=r.reference.translation.slice(0,2000)">采用参考</button><button :disabled="busy||!drafts[r.token]?.trim()" @click="annotate(r)">保存释义</button></div></template>
     <p v-else class="sub">个人词条暂无记录，请到词库收录。</p>
     <div v-if="r.ready" class="row"><button class="quiet" :disabled="busy" @click="decide(r,'later')">暂缓</button><button :disabled="busy" @click="decide(r,'known')">确认理解 · 1 星</button></div><p v-else-if="r.cooling" class="sub">暂缓中 · {{r.word?.breadthState?.dueAt?new Date(r.word.breadthState.dueAt).toLocaleString():''}} 到期</p>
    </article>
   </template>
  </template>
 </template>
</section></template>
<style scoped>
.radar .row{flex-wrap:wrap;gap:8px}.radar h2{margin:0}.radar-metrics{display:grid;grid-template-columns:repeat(auto-fit,minmax(130px,1fr));gap:8px;margin:12px 0}.radar-metrics>div{display:grid;gap:6px;padding:10px;border:1px solid #8884;border-radius:8px}.radar-metrics span{font-size:.8rem}.radar-metrics strong{font-size:1.25rem}.projection,.plan-summary{padding:12px;border:1px solid #8884;border-radius:8px;margin:10px 0}.projection progress,.plan-summary progress{width:100%}.radar-candidates{max-height:380px;overflow:auto;border-block:1px solid #8884;margin:10px 0}.radar-row{display:grid;grid-template-columns:minmax(110px,.7fr) minmax(120px,2fr) auto;gap:10px;align-items:start;padding:10px 0;border-bottom:1px solid #8883;overflow-wrap:anywhere}.radar-row p{margin:3px 0;white-space:pre-wrap}.select-token{display:flex;align-items:center;gap:6px}.select-token input{width:auto}.context{font-size:.9rem;line-height:1.65;opacity:.82}.study-row{padding:12px 0;border-top:1px solid #8883;overflow-wrap:anywhere}.meaning{white-space:pre-wrap}.study-row textarea{min-width:180px;flex:1}@media(max-width:600px){.radar-row{grid-template-columns:minmax(80px,1fr) auto}.radar-row>div{grid-column:1/-1;grid-row:2}}
</style>
