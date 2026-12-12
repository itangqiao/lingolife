<script setup lang="ts">
import LoadingSkeleton from '../../../../components/LoadingSkeleton.vue';
import {computed,ref,watch} from 'vue';
import {discoverySelection,type DiscoveryRow} from '../../model/studio-discovery-rules';
import type {CreationLevel} from '../../catalog/model/studio-library';
const props=defineProps<{raw:string;level:CreationLevel;banks:{id:string;name:string}[];currentBankId:string|null;disabled:boolean;saved:boolean}>();
const emit=defineEmits<{busy:[value:boolean];handoff:[raw:string,bankId:string];refreshBanks:[]}>();
type Report={bank:{id:string;name:string};writable:boolean;rows:DiscoveryRow[];listed:number;extra:number;frequencySource:string|null;notice:string};
const bank=ref(props.currentBankId||''),report=ref<Report|null>(null),selected=ref<string[]>([]),busy=ref(false),error=ref(''),opened=ref(false);
const labels:Record<DiscoveryRow['status'],string>={'new-head':'新词头','outside-bank':'已有词头 · 未加入本库','possible-sense':'可能的新义项','existing':'已有记录 / 释义','known-form':'可能已有原形'};
const locked=computed(()=>props.disabled||busy.value||!props.saved);
const active=computed(()=>report.value?.rows.filter(r=>selected.value.includes(r.key))||[]);
const selection=computed(()=>{try{return discoverySelection(report.value?.rows??[],selected.value)}catch{return null}});
watch(()=>props.banks,()=>{if(!props.banks.some(b=>b.id===bank.value))bank.value=props.banks.find(b=>b.id===props.currentBankId)?.id||props.banks[0]?.id||''},{immediate:true});
watch([bank,()=>props.raw,()=>props.level,()=>props.saved],()=>{report.value=null;selected.value=[];error.value=''});
async function request<T>(path:string,body:unknown,cms=true):Promise<T>{
 const r=await fetch(path,{method:'POST',headers:{'Content-Type':'application/json',...(cms?{'X-Lingo-Local-Studio':'1'}:{})},body:JSON.stringify(body)});
 const data=await r.json().catch(()=>null);if(!r.ok)throw Error(Array.isArray(data?.message)?data.message.join('；'):data?.message||'操作失败');return data;
}
async function run(fn:()=>Promise<void>){if(locked.value)return;busy.value=true;emit('busy',true);error.value='';try{await fn()}catch(e){error.value=e instanceof Error?e.message:'操作失败'}finally{busy.value=false;emit('busy',false)}}
function scan(){if(!bank.value)return;void run(async()=>{
 report.value=null;selected.value=[];
 const snapshot=JSON.stringify([bank.value,props.raw,props.level]);
 const result=await request<Report>('/api/cms/story/reading/discovery',{bankId:bank.value,raw:props.raw,level:props.level});
 if(snapshot!==JSON.stringify([bank.value,props.raw,props.level]))return;report.value=result;
})}
function selectable(row:DiscoveryRow){return row.status!=='existing'&&row.status!=='known-form'&&(report.value?.writable||row.status==='possible-sense')}
function toggle(row:DiscoveryRow,checked:boolean){if(checked&&selectable(row)&&selected.value.length<40)selected.value=[...new Set([...selected.value,row.key])];else if(!checked)selected.value=selected.value.filter(k=>k!==row.key)}
function transfer(){
 const value=selection.value,r=report.value;if(locked.value||!value||!r||r.bank.id!==bank.value||value.heads.length&&!r.writable)return;
 if(!window.confirm('确认将 '+value.heads.length+' 个词头加入 '+r.bank.name+'，并把 '+value.count+' 条释义候选交给批量建卡？新词头以空白释义保存；已有资料和掌握度保留，正式义项仍需审核。'))return;
 void run(async()=>{
  if(value.heads.length){await request('/api/banks/'+encodeURIComponent(r.bank.id)+'/words',{words:value.heads},false);emit('refreshBanks')}
  // Release parent lock before opening the existing handoff panel.
  busy.value=false;emit('busy',false);emit('handoff',value.tsv,r.bank.id);selected.value=[];report.value=null;
 });
}
</script>
<template>
<section class="reading-discovery">
<div class="section-title"><div><h3>新词与义项发现</h3><p class="sub">从当前已保存阅读候选提取目标词及有词表/词频线索的正文词。</p></div><button type="button" class="quiet" :disabled="locked" @click="opened=!opened">{{opened?'收起':'发现新词'}}</button></div>
<template v-if="opened"><div class="row"><label>目标词库<select v-model="bank" :disabled="locked"><option value="" disabled>选择词库</option><option v-for="b in banks" :key="b.id" :value="b.id">{{b.name}}</option></select></label><button type="button" :disabled="locked||!bank" @click="scan">扫描当前阅读候选</button></div>
<p v-if="!saved" class="sub">请先保存当前候选修订。</p><p v-if="error" class="error" role="alert">{{error}}</p><LoadingSkeleton v-if="busy&&!report" layout="list" label="正在读取阅读词汇" /><LoadingSkeleton v-else-if="busy" layout="lines" :rows="1" label="正在保存收录词汇或刷新报告"/>
<template v-if="report"><p class="sub">原词汇表 {{report.listed}} 项 · 正文补充 {{report.extra}} 项 · 词频来源 {{report.frequencySource||'未导入'}}</p><p v-if="!report.writable" class="sub">来源词表保留原始成员；仅允许已有成员的新义项。收录新词请选择自定义词库。</p><p class="sub">{{report.notice}}</p>
<div class="discovery-list"><article v-for="row in report.rows" :key="row.key" class="discovery-row"><label class="discovery-choice"><input type="checkbox" :checked="selected.includes(row.key)" :disabled="locked||!selectable(row)||(!selected.includes(row.key)&&selected.length>=40)" @change="toggle(row,($event.target as HTMLInputElement).checked)"><strong>{{row.text}}</strong><span class="sub">{{labels[row.status]}} · {{row.count}} 次 · {{row.levels.join('/')||'等级待核对'}}<span v-if="row.frequencyRank"> · 词频 {{row.frequencyRank}}</span></span></label><p v-if="row.canonical!==row.text" class="sub">词库原词头：{{row.canonical}}</p><p v-if="row.lemma" class="sub">预测原形：{{row.lemma}}（待核对）</p><p class="sub" lang="en">{{row.example}}</p><div v-if="selected.includes(row.key)" class="discovery-fields"><label>词性<input v-model="row.part" maxlength="100" :disabled="locked"></label><label>语境释义<input v-model="row.meaning" maxlength="2000" :disabled="locked"></label><label>例句<input v-model="row.example" maxlength="4000" :disabled="locked"></label></div><p v-else class="sub">{{row.part}} {{row.meaning||'待补释义'}}</p></article></div>
<div class="row"><button type="button" class="quiet" :disabled="locked" @click="selected=[]">清空选择</button><span class="sub">已选 {{active.length}} 项 · {{selection?selection.heads.length+' 个待加入词头':'请补全词性及具体释义'}}</span></div><button type="button" :disabled="locked||!selection" @click="transfer">确认词头收录并交接义项草稿</button><p class="sub">生成内容中的词汇出现只作为编辑线索，收录不增加阅读次数或修改已有星级；交接失败时可重新扫描，已添加词头仍保留。</p></template></template>
</section>
</template>
<style scoped>.reading-discovery{border:1px solid #9994;border-radius:8px;padding:12px;margin:12px 0}.reading-discovery .row{flex-wrap:wrap}.discovery-list{max-height:480px;overflow:auto}.discovery-row{border-top:1px solid #9994;padding:9px 0;overflow-wrap:anywhere}.discovery-row p{margin:5px 0}.discovery-choice{display:flex!important;gap:8px;align-items:center;flex-wrap:wrap}.discovery-choice input{width:auto!important}.discovery-fields{display:grid;gap:6px}.discovery-fields label{display:grid;gap:3px}.discovery-fields input{width:100%;box-sizing:border-box}</style>
