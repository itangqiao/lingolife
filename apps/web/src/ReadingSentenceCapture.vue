<script setup lang="ts">
import {computed,onUnmounted,ref,watch} from 'vue';
import {captureCandidates,type SentenceCandidate} from './reading-sentence-capture';
type Saved={id:string;sentence:string;source:string;version:number;archivedAt:string|null};
const props=defineProps<{text:string;title:string;source:string;from?:number;to?:number}>();
const expanded=ref(false),busy=ref(false),error=ref(''),notice=ref(''),filter=ref('');
const saved=ref<Record<string,Saved>>({});
const candidates=computed(()=>expanded.value?captureCandidates(props.text,props.from??0,props.to??props.text.length):{items:[],total:0,heuristic:false});
const visible=computed(()=>candidates.value.items.filter(x=>x.text.toLowerCase().includes(filter.value.trim().toLowerCase())));
let epoch=0;
const key=(item:SentenceCandidate)=>item.start+':'+item.end;
watch(()=>[props.text,props.title,props.source,props.from,props.to],()=>{epoch++;busy.value=false;expanded.value=false;saved.value={};filter.value='';error.value='';notice.value=''});
onUnmounted(()=>epoch++);
async function save(item:SentenceCandidate){
 if(busy.value||props.text.slice(item.start,item.end)!==item.text)return;
 const token=epoch;busy.value=true;notice.value='';error.value='';
 const location=' · 字符 '+(item.start+1)+'–'+item.end;
 // Preserve the locator even for a very long imported filename.
 const source=props.source.slice(0,500-location.length)+location;
 try{
  const r=await fetch('/api/personal-sentences',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({sentence:item.text,title:props.title.slice(0,120),source})});
  const row=await r.json() as Saved&{message?:string|string[]};
  if(!r.ok)throw Error(Array.isArray(row.message)?row.message.join('；'):row.message||'收藏失败');
  if(token!==epoch)return;
  if(row.sentence!==item.text)throw Error('返回原句与当前候选不一致，请核对句库');
  saved.value={...saved.value,[key(item)]:row};
  notice.value=row.archivedAt?'句库中已有归档记录，原资料保留；可在个人句库恢复。':row.version?'句库已有解析版本，原资料已保留。':'已保存至个人长难句收藏，待解析。';
 }catch(e){if(token===epoch)error.value=e instanceof Error?e.message:'收藏失败'}finally{if(token===epoch)busy.value=false}
}
</script>
<template>
 <section class="sentence-capture" aria-label="从阅读收藏长难句">
  <button type="button" class="quiet" :aria-expanded="expanded" :disabled="busy" @click="expanded=!expanded">{{expanded?'收起句子收藏':'收藏长难句'}}</button>
  <template v-if="expanded">
   <p class="sub">从原文候选句中选择；收藏保留原句和来源位置。同句已有记录时保留原资料与解析。</p>
   <p v-if="candidates.heuristic" class="sub">当前浏览器使用简化断句，请核对句子边界。</p>
   <p v-if="candidates.total>150" class="sub">本范围共有 {{candidates.total}} 个候选，仅展示前 150 个。</p>
   <input v-if="candidates.items.length>5" v-model="filter" :disabled="busy" aria-label="筛选候选句" placeholder="筛选原文关键词">
   <p v-if="!visible.length" class="sub">暂无匹配的可收藏句子。超长或截断的片段不列入候选。</p>
   <div class="sentence-options">
    <article v-for="item in visible" :key="key(item)" class="sentence-option">
     <p lang="en">{{item.text}}</p>
     <button type="button" class="quiet" :disabled="busy||!!saved[key(item)]" @click="save(item)">{{saved[key(item)]?(saved[key(item)].archivedAt?'已有归档':saved[key(item)].version?'已有解析':'已收藏'):'加入个人句库'}}</button>
    </article>
   </div>
   <p v-if="notice" role="status" class="sub">{{notice}}</p><p v-if="error" role="alert" class="capture-error">{{error}}</p>
   <p class="sub">在练习中心的长难句解析工作台进入个人句库，可继续手动或主动启用 AI 解析。</p>
  </template>
 </section>
</template>
<style scoped>
.sentence-capture{margin:8px 0 16px;min-width:0}.sentence-capture>input{max-width:100%;margin:6px 0}.sentence-options{display:grid;gap:6px;max-height:440px;overflow:auto}.sentence-option{display:flex;align-items:flex-start;justify-content:space-between;gap:10px;border:1px solid #8884;border-radius:8px;padding:9px;min-width:0}.sentence-option p{margin:0;white-space:pre-wrap;overflow-wrap:anywhere;min-width:0;line-height:1.6}.sentence-option button{flex:none;font-size:12px}.capture-error{color:#b42318}@media(max-width:600px){.sentence-option{flex-direction:column}}
</style>
