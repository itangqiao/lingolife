<script setup lang="ts">
import { computed, ref } from 'vue';
const props=defineProps<{wordId:string;senseId:string;wordText:string;archived:boolean}>();
type Kind='collocation'|'fixed'|'phrasal'|'pattern';
const kinds:{value:Kind;label:string}[]=[{value:'collocation',label:'常用搭配'},{value:'fixed',label:'固定短语'},{value:'phrasal',label:'短语动词'},{value:'pattern',label:'表达结构'}];
type Mastery='NEW'|'PASSIVE'|'LEARNING'|'ACTIVE';
type Item={mastery:Mastery;corpusEvidence:null|{sourceUrl:string;headword:string;pos:string;partner:string;count:number;logDice:number};id:string;phrase:string;meaning:string;kind:Kind;sourceExampleId:string|null;sourceText:string|null;sourceExample:{sourceKind:string;sourceLabel:string|null;sourceLocation:string|null;sourceLevel:string|null;archivedAt:string|null}|null;archivedAt:string|null;version:number};
type Candidate={phrase:string;sourceExampleId:string;sourceText:string;occurrences:number;referenceMeaning?:string;referenceLabel?:string;referenceLevel?:string;kind:'editorial'|'fragment'};
type Report={fingerprint:string;archived:boolean;items:Item[];sources:{id:string;text:string}[];candidates:Candidate[];candidateScanLimited:boolean};
const opened=ref(false),busy=ref(false),error=ref(''),showArchived=ref(false),report=ref<Report|null>(null),editing=ref<Item|null>(null);
const blank=()=>({phrase:'',meaning:'',kind:'collocation' as Kind,sourceExampleId:''});
const draft=ref(blank());
const chosenCandidate=ref<Candidate|null>(null);
function chooseCandidate(c:Candidate){
 if(busy.value)return;
 if((editing.value||draft.value.phrase.trim()||draft.value.meaning.trim())&&!window.confirm('替换当前未保存搭配草稿？'))return;
 editing.value=null;chosenCandidate.value=c;draft.value={...blank(),phrase:c.phrase,sourceExampleId:c.sourceExampleId};
}
function useReference(){if(chosenCandidate.value?.referenceMeaning&&(!draft.value.meaning.trim()||window.confirm('替换当前含义草稿？')))draft.value.meaning=chosenCandidate.value.referenceMeaning}
const visible=computed(()=>report.value?.items.filter(r=>showArchived.value||!r.archivedAt)??[]);
const selectedSource=computed(()=>report.value?.sources.find(s=>s.id===draft.value.sourceExampleId)?.text??(editing.value?.sourceExampleId===draft.value.sourceExampleId?editing.value?.sourceText:null));
const sourceMissing=computed(()=>!!draft.value.sourceExampleId&&!report.value?.sources.some(s=>s.id===draft.value.sourceExampleId));
const base='/api/words/'+encodeURIComponent(props.wordId)+'/senses/'+encodeURIComponent(props.senseId)+'/collocations';
async function request<T>(path='',init?:RequestInit):Promise<T>{
 const r=await fetch(base+path,{...init,headers:{'Content-Type':'application/json'}});
 const data=await r.json().catch(()=>null);
 if(!r.ok)throw Error(Array.isArray(data?.message)?data.message.join('；'):data?.message||'搭配请求失败');
 return data;
}
async function run(fn:()=>Promise<void>){if(busy.value)return;busy.value=true;error.value='';try{await fn()}catch(e){error.value=e instanceof Error?e.message:'操作失败'}finally{busy.value=false}}
async function load(){report.value=await request<Report>()}
function toggle(){opened.value=!opened.value;if(opened.value)void run(load)}
function reset(){editing.value=null;chosenCandidate.value=null;draft.value=blank()}
function edit(row:Item){chosenCandidate.value=null;editing.value=row;draft.value={phrase:row.phrase,meaning:row.meaning,kind:row.kind,sourceExampleId:row.sourceExampleId??''}}
function save(){void run(async()=>{
 if(!report.value||props.archived||report.value.archived)return;
 const old=editing.value;
 await request(old?'/'+encodeURIComponent(old.id):'',{method:old?'PATCH':'POST',body:JSON.stringify({...draft.value,sourceExampleId:draft.value.sourceExampleId||undefined,senseFingerprint:report.value.fingerprint,...(old?{version:old.version}:{})})});
 reset();await load();
})}
function archive(row:Item){void run(async()=>{
 if(!report.value||props.archived||report.value.archived)return;
 if(!row.archivedAt&&!window.confirm('归档这条搭配？之后可恢复。'))return;
 await request('/'+encodeURIComponent(row.id)+'/archive',{method:'PATCH',body:JSON.stringify({senseFingerprint:report.value.fingerprint,version:row.version,archived:!row.archivedAt})});
 if(editing.value?.id===row.id)reset();
 await load();
})}
function setMastery(row:Item,event:Event){void run(async()=>{
 if(!report.value||props.archived||report.value.archived||row.archivedAt)return;
 const mastery=(event.target as HTMLSelectElement).value;
 await request('/'+encodeURIComponent(row.id)+'/mastery',{method:'PATCH',body:JSON.stringify({mastery,version:row.version,senseFingerprint:report.value.fingerprint})});await load();
})}
function kindLabel(kind:Kind){return kinds.find(k=>k.value===kind)?.label??kind}
</script>
<template>
 <section class="collocation-library">
  <button type="button" class="quiet" :aria-expanded="opened" :disabled="busy" @click="toggle">{{opened?'收起搭配库':'搭配与固定短语'}}</button>
  <template v-if="opened">
   <p class="sub">围绕 {{wordText}} 的当前具体义项积累词块。出处可关联已有有效例句；具体用法和释义由你确认。</p>
   <p v-if="error" role="alert">{{error}} <button type="button" class="quiet" :disabled="busy" @click="run(load)">刷新</button></p>
   <p v-if="busy" role="status" class="sub">正在处理…</p>
   <template v-if="report">
    <div class="row"><span class="sub">{{report.items.filter(r=>!r.archivedAt).length}} 条有效搭配</span><label class="sub"><input type="checkbox" v-model="showArchived"> 显示归档</label><button class="quiet" type="button" :disabled="busy" @click="run(load)">刷新</button></div>
    <article v-for="row in visible" :key="row.id" class="chunk">
     <span class="sub">{{kindLabel(row.kind)}}{{row.archivedAt?' · 已归档':''}}</span><strong>{{row.phrase}}</strong><span>{{row.meaning}}</span>
     <details v-if="row.sourceText"><summary class="sub">例句出处{{row.sourceExample?.sourceLabel?' · '+row.sourceExample.sourceLabel:''}}{{row.sourceExample?.archivedAt?' · 来源已归档':''}}</summary><p>{{row.sourceText}}</p><p v-if="row.sourceExample?.sourceLocation" class="sub">{{row.sourceExample.sourceLocation}}</p></details>
     <span v-else-if="row.corpusEvidence" class="sub">OANC 参考：{{row.corpusEvidence.headword}} · {{row.corpusEvidence.partner}} · {{row.corpusEvidence.count}} 次（收藏时确认）</span>
     <span v-else class="sub">人工录入</span>
     <label v-if="!archived&&!report.archived&&!row.archivedAt">搭配掌握度 <select :value="row.mastery" :disabled="busy" @change="setMastery(row,$event)"><option value="NEW">½ 星 · 待学</option><option value="PASSIVE">1 星 · 能理解</option><option value="LEARNING">2 星 · 正在运用</option><option value="ACTIVE">3 星 · 能主动使用</option></select></label>
     <div v-if="!archived&&!report.archived" class="row"><button v-if="!row.archivedAt" class="quiet" type="button" :disabled="busy" @click="edit(row)">编辑</button><button class="quiet" type="button" :disabled="busy" @click="archive(row)">{{row.archivedAt?'恢复':'归档'}}</button></div>
    </article>
    <p v-if="!visible.length" class="sub">当前没有搭配记录。</p>
    <details v-if="!archived&&!report.archived" class="candidate-list"><summary>从已有例句提取候选（{{report.candidates.length}}）</summary>
     <p class="sub">优先采用词头与词性一致的课程词块；重复片段仅表示原文多次出现。含义、分类与义项对应关系仍需人工核对。{{report.candidateScanLimited?'本次只扫描前 100 条例句。':''}}</p>
     <p v-if="!report.candidates.length" class="sub">暂无候选，可手动录入或补充义项例句。</p>
     <article v-for="c in report.candidates" :key="c.phrase" class="chunk">
      <strong>{{c.phrase}}</strong><span class="sub">{{c.kind==='editorial'?'课程参考词块':'重复原文片段'}} · {{c.occurrences}} 个不同原文</span>
      <p v-if="c.referenceMeaning" class="sub">参考含义：{{c.referenceMeaning}} · {{c.referenceLevel}} · {{c.referenceLabel}}</p><p>{{c.sourceText}}</p>
      <button class="quiet" type="button" :disabled="busy" @click="chooseCandidate(c)">填入待核对草稿</button>
     </article>
    </details>
    <form v-if="!archived&&!report.archived" @submit.prevent="save">
     <strong>{{editing?'编辑搭配':'新增搭配'}}</strong>
     <label>类型<select v-model="draft.kind" :disabled="busy"><option v-for="k in kinds" :key="k.value" :value="k.value">{{k.label}}</option></select></label>
     <label>英文搭配<input v-model="draft.phrase" required maxlength="200" :disabled="busy" placeholder="例如 make a decision"></label>
     <p v-if="chosenCandidate?.referenceMeaning&&draft.phrase===chosenCandidate.phrase" class="sub">参考含义：{{chosenCandidate.referenceMeaning}} <button type="button" class="quiet" :disabled="busy" @click="useReference">采用参考含义</button></p>
     <label>具体含义<textarea v-model="draft.meaning" required maxlength="1000" rows="2" :disabled="busy"></textarea></label>
     <label>关联出处<select v-model="draft.sourceExampleId" :disabled="busy"><option value="">人工录入（无关联出处）</option><option v-if="sourceMissing" :value="draft.sourceExampleId">保留原有出处</option><option v-for="source in report.sources" :key="source.id" :value="source.id">{{source.text.slice(0,100)}}</option></select></label>
     <p v-if="selectedSource" class="sub">{{selectedSource}}</p>
     <p class="sub">关联的原文必须含完整搭配；变形、拆分式短语可人工维护。</p>
     <div class="row"><button type="submit" :disabled="busy||!draft.phrase.trim()||!draft.meaning.trim()">保存</button><button v-if="editing||chosenCandidate" type="button" class="quiet" :disabled="busy" @click="reset">清空草稿</button></div>
    </form>
   </template>
  </template>
 </section>
</template>
<style scoped>
.collocation-library{margin:10px 0;overflow-wrap:anywhere}.chunk{display:grid;gap:4px;padding:10px 0;border-top:1px solid #8884}.collocation-library form,.collocation-library form label{display:grid;gap:6px}.collocation-library form{border-top:1px solid #8884;padding-top:10px}.collocation-library .row{flex-wrap:wrap}.collocation-library select,.collocation-library input:not([type=checkbox]),.collocation-library textarea{width:100%;min-width:0;box-sizing:border-box}
</style>
