<script setup lang="ts">
import {computed,ref,watch,onBeforeUnmount} from 'vue';
import {aggregateReadingCandidates,combinedProjection,crossReadingImportWords,type RadarDocument} from './cross-reading';
import {api} from '../vocabulary/vocabulary-state';
const props=defineProps<{documents:{id:string;name:string;updatedAt:string}[];banks:{id:string;name:string}[];blocked:boolean}>();
const emit=defineEmits<{refresh:[];open:[id:string]}>();
const expanded=ref(false),selectedDocs=ref<string[]>([]),result=ref<ReturnType<typeof aggregateReadingCandidates>|null>(null);
const selected=ref<string[]>([]),onlyShared=ref(true),budget=ref(20),busy=ref(false),saving=ref(false),error=ref(''),notice=ref(''),progress=ref('');
const bankId=ref(''),createdBank=ref<{id:string;name:string}|null>(null),savedBank=ref('');
const defaultBankName='个人阅读核心词库';
const customBanks=computed(()=>props.banks.filter(b=>!/ \[(?:[a-f0-9]{40}|[a-f0-9]{64})\]$/.test(b.name)));
const chosenBank=computed(()=>customBanks.value.find(b=>b.id===bankId.value)??(createdBank.value?.id===bankId.value?createdBank.value:null));
const rows=computed(()=>result.value?.ranked.filter(r=>!onlyShared.value||r.documentCount>=2).slice(0,100)??[]);
const chosen=computed(()=>rows.value.filter(r=>selected.value.includes(r.token)));
const projected=computed(()=>result.value?combinedProjection(result.value.tokens,result.value.baseline,chosen.value):null);
const baseline=computed(()=>result.value?combinedProjection(result.value.tokens,result.value.baseline,[]):null);
let epoch=0;
onBeforeUnmount(()=>{epoch++});
function resetResult(){result.value=null;selected.value=[];error.value='';notice.value='';savedBank.value=''}
function choose(){selected.value=rows.value.slice(0,budget.value).map(r=>r.token)}
watch([onlyShared,budget],choose);
function toggleDoc(id:string,checked:boolean){
 if(busy.value||saving.value)return;
 selectedDocs.value=checked?[...new Set([...selectedDocs.value,id])].slice(0,5):selectedDocs.value.filter(d=>d!==id);
 resetResult();
}
function toggleWord(token:string,checked:boolean){
 if(saving.value)return;
 selected.value=checked?[...new Set([...selected.value,token])].slice(0,50):selected.value.filter(t=>t!==token);
}
async function analyze(){
 if(busy.value||saving.value||props.blocked||selectedDocs.value.length<2||selectedDocs.value.length>5)return;
 const version=++epoch,ids=[...selectedDocs.value];resetResult();busy.value=true;
 try{
  const documents:RadarDocument[]=[];
  for(const id of ids){
   if(version!==epoch)return;
   progress.value='正在分析 '+(documents.length+1)+' / '+ids.length+' 篇';
   documents.push(await api<RadarDocument>('/reading/'+encodeURIComponent(id)+'/radar'));
  }
  if(version!==epoch)return;
  const data=aggregateReadingCandidates(documents);
  if(data.documents<2){error.value='所选材料的正文相同，请选择至少两篇不同正文。';return}
  result.value=data;choose();
 }catch(e){if(version===epoch)error.value=e instanceof Error?e.message:'跨文章分析失败，请重试'}
 finally{if(version===epoch){busy.value=false;progress.value=''}}
}
async function save(){
 if(saving.value||busy.value||props.blocked||!chosen.value.length)return;
 const tokens=chosen.value.map(r=>r.token);
 const target=chosenBank.value?.name??defaultBankName;
 if(!window.confirm('将 '+tokens.length+' 个候选词加入「'+target+'」？已有资料和星级保持原样。'))return;
 saving.value=true;error.value='';notice.value='';
 let changed=false;
 try{
  const words=crossReadingImportWords(tokens,await api<{text:string}[]>('/words'));
  let id=chosenBank.value?.id;
  if(!id){
   const data=await api<{banks:{id:string;name:string}[]}>('/banks');
   const existing=data.banks.find(b=>b.name===defaultBankName);
   if(existing){id=existing.id;createdBank.value=existing}
   else{const bank=await api<{id:string;name:string}>('/banks',{method:'POST',body:JSON.stringify({name:defaultBankName})});id=bank.id;createdBank.value=bank;changed=true}
   bankId.value=id;
  }
  const response=await api<{added:number;existing:number}>('/banks/'+encodeURIComponent(id)+'/words',{method:'POST',body:JSON.stringify({words})});
  changed=true;savedBank.value=id;notice.value='新增 '+response.added+' 个词库成员；已存在 '+response.existing+' 个。掌握度未改变。';
 }catch(e){error.value=e instanceof Error?e.message:'收录失败，请重试'}
 finally{saving.value=false;if(changed)emit('refresh')}
}
</script>
<template>
 <section class="panel cross-reading" aria-label="跨文章高收益词汇">
  <div class="cross-heading"><div><h2>跨文章高收益词汇</h2><p class="sub">从反复出现的待学词形建立个人阅读核心词库。</p></div><button type="button" class="quiet" :disabled="busy||saving" :aria-expanded="expanded" @click="expanded=!expanded">{{expanded?'收起':'开始分析 →'}}</button></div>
  <template v-if="expanded">
   <p v-if="documents.length<2" class="sub">至少保存两篇阅读材料，再选择分析。</p>
   <template v-else>
    <div class="cross-heading"><strong>选择 2–5 篇已保存材料</strong><span class="sub">已选 {{selectedDocs.length}} / 5</span></div>
    <div class="cross-docs"><label v-for="doc in documents" :key="doc.id"><input type="checkbox" :checked="selectedDocs.includes(doc.id)" :disabled="busy||saving||(!selectedDocs.includes(doc.id)&&selectedDocs.length>=5)" @change="toggleDoc(doc.id,($event.target as HTMLInputElement).checked)"><span>{{doc.name}}</span></label></div>
    <div class="row"><button type="button" :disabled="blocked||busy||saving||selectedDocs.length<2" @click="analyze">{{busy?progress:'分析所选文章'}}</button><span class="sub">逐篇读取现有阅读雷达，无自动写入。</span></div>
   </template>
   <p v-if="error" class="notice error" role="alert">{{error}}</p><p v-if="notice" class="sub" role="status">{{notice}}</p>
   <template v-if="result">
    <div class="cross-metrics"><div><span>不同正文</span><strong>{{result.documents}}</strong></div><div><span>共同候选</span><strong>{{result.ranked.filter(r=>r.documentCount>=2).length}}</strong></div><div><span>总词次</span><strong>{{result.tokens.toLocaleString()}}</strong></div></div>
    <p v-if="result.duplicates" class="sub">已去除 {{result.duplicates}} 篇相同正文。</p>
    <div class="cross-heading"><label class="inline-check"><input v-model="onlyShared" type="checkbox" :disabled="saving"> 仅显示至少两篇的候选词</label><label>学习预算 <select v-model.number="budget" :disabled="saving"><option v-for="n in [10,20,30,50]" :key="n" :value="n">{{n}}</option></select></label></div>
    <div class="cross-projection"><span>当前含词形推定覆盖 {{baseline===null?'—':baseline+'%'}}</span><strong>假设掌握所选后 {{projected===null?'—':projected+'%'}}</strong><small>基于各雷达返回的候选词次估算，未返回的出现次数不计入。</small></div>
    <p v-if="!rows.length" class="sub">当前筛选无候选词，可扩大范围或选择其他材料。</p>
    <div v-else class="cross-rows"><article v-for="row in rows" :key="row.token" class="cross-row">
     <label class="inline-check"><input type="checkbox" :checked="selected.includes(row.token)" :disabled="saving||(!selected.includes(row.token)&&selected.length>=50)" @change="toggleWord(row.token,($event.target as HTMLInputElement).checked)"><strong>{{row.token}}</strong></label>
     <div><p class="sub">{{row.documentCount}} 篇 · {{row.count}} 次<span v-if="row.rank!==null"> · 书面词频 #{{row.rank}}</span> · {{row.cooling?'暂缓中':row.ready?'可学':row.recorded?'已收录待学':'未收录'}}</p><p v-if="row.meaning">{{row.meaning}}</p><p v-else-if="row.reference" class="sub">ECDICT 参考：{{row.reference}}（待核对）</p><details><summary>查看原文语境（{{row.contexts.length}} 篇）</summary><div v-for="ctx in row.contexts" :key="ctx.id" class="cross-context"><div class="row"><strong>{{ctx.name}}</strong><span class="sub">{{ctx.count}} 次</span><button class="quiet" :disabled="blocked||busy||saving" @click="emit('open',ctx.id)">打开材料</button></div><p lang="en">{{ctx.context}}</p></div></details></div>
    </article></div>
    <p class="sub">每篇最多使用正式雷达返回的 100 个待学候选；跨文章重复与次数均为候选范围内的统计，并非全文完整交集。正文分析期间掌握状态可能变化，建议收录前重新分析。</p>
    <div class="cross-save"><label>收录至 <select v-model="bankId" :disabled="saving"><option value="">个人阅读核心词库（自动创建或复用）</option><option v-if="createdBank&&!customBanks.some(b=>b.id===createdBank?.id)" :value="createdBank.id">{{createdBank.name}}</option><option v-for="bank in customBanks" :key="bank.id" :value="bank.id">{{bank.name}}</option></select></label><button type="button" :disabled="blocked||busy||saving||!chosen.length" @click="save">{{saving?'收录中…':'收录所选 '+chosen.length+' 词'}}</button><RouterLink v-if="savedBank" :to="{name:'words',query:{source:'bank:'+savedBank}}">查看已收录词库 →</RouterLink></div>
   </template>
  </template>
 </section>
</template>
<style scoped>
.cross-reading{display:grid;gap:12px}.cross-heading,.cross-save{display:flex;align-items:center;justify-content:space-between;gap:10px;flex-wrap:wrap}.cross-heading h2,.cross-heading p{margin:0}.cross-docs,.cross-rows{max-height:360px;overflow:auto;border-block:1px solid #e3e7ee}.cross-docs label,.inline-check{display:flex;align-items:center;gap:8px;margin:0;overflow-wrap:anywhere}.cross-docs label{padding:8px 0;border-bottom:1px solid #edf0f3}.cross-docs input,.inline-check input{width:auto;flex-shrink:0}.cross-metrics{display:grid;grid-template-columns:repeat(3,minmax(0,1fr));gap:8px}.cross-metrics>div{display:grid;gap:6px;padding:10px;border:1px solid #e3e7ee;border-radius:8px;min-width:0}.cross-metrics span{font-size:12px;color:#59677a}.cross-metrics strong{font-size:21px;font-variant-numeric:tabular-nums}.cross-projection{display:flex;flex-wrap:wrap;justify-content:space-between;gap:6px;background:#f3f5fb;border-radius:8px;padding:10px;font-size:13px}.cross-projection small{flex-basis:100%;color:#59677a}.cross-row{display:grid;grid-template-columns:minmax(110px,1fr) minmax(0,2fr);gap:10px;padding:10px 0;border-bottom:1px solid #edf0f3;align-items:start;overflow-wrap:anywhere}.cross-row p{margin:3px 0}.cross-context{margin-top:8px;padding:8px;background:#f7f8fb;border-radius:6px}.cross-context p{line-height:1.6}.cross-save label{flex:1;min-width:180px}.cross-save select{max-width:100%}@media(max-width:600px){.cross-row{grid-template-columns:1fr}.cross-metrics strong{font-size:18px}}
</style>
