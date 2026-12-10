<script setup lang="ts">
import { ref, computed, onMounted, onBeforeUnmount } from 'vue';
const props=defineProps<{bankId:string;senseId?:string}>();
const emit=defineEmits<{saved:[];'open-change':[boolean]}>();
type Candidate={source:'story'|'reading';sourceId:string;label:string;level:string;location:string;example:string};
type Item={id:string;wordId:string;part:string;meaning:string;reviewVersion:number;text:string;referenceExample:string;candidates:Candidate[]};
type Queue={total:number;items:Item[];candidateScanLimited:boolean};
const opened=ref(false),busy=ref(false),error=ref(''),notice=ref(''),queue=ref<Queue|null>(null),active=ref<Item|null>(null),example=ref('');
const dirty=computed(()=>!!example.value.trim());
function isStudioLocked(){return busy.value}
function hasStudioDraft(){return dirty.value}
function allowLeave(){return !busy.value&&(!dirty.value||window.confirm('离开会放弃未保存的例句，确定离开？'))}
function hasUnsavedWork(){return busy.value||dirty.value}
function guardUnload(event:BeforeUnloadEvent){if(hasUnsavedWork()){event.preventDefault();event.returnValue=''}}
onMounted(()=>window.addEventListener('beforeunload',guardUnload));
onBeforeUnmount(()=>window.removeEventListener('beforeunload',guardUnload));
defineExpose({allowLeave,hasUnsavedWork,isStudioLocked,hasStudioDraft});
const picked=ref<Candidate|null>(null);
function useCandidate(candidate:Candidate){picked.value=candidate;example.value=candidate.example}
const chosenSource=computed(()=>picked.value&&picked.value.example===example.value.trim()?picked.value:null);
async function api<T>(path:string,init?:RequestInit):Promise<T>{
 const r=await fetch('/api'+path,{...init,headers:{'Content-Type':'application/json'}});
 const data=await r.json().catch(()=>null);
 if(!r.ok)throw Error(Array.isArray(data?.message)?data.message.join('；'):data?.message||'请求失败');
 return data;
}
async function load(){
 if(busy.value)return;
 if(dirty.value&&!window.confirm('刷新队列将清除当前例句草稿，继续？'))return;
 busy.value=true;error.value='';
 try{
  const query=new URLSearchParams();
  if(props.bankId)query.set('bankId',props.bankId);
  if(props.senseId)query.set('senseId',props.senseId);
  queue.value=await api<Queue>('/practice/personal-sense-examples?'+query);
  active.value=queue.value.items[0]??null;example.value='';picked.value=null;
 }catch(e){error.value=e instanceof Error?e.message:'读取失败'}finally{busy.value=false}
}
function toggle(){
 if(opened.value&&dirty.value&&!window.confirm('收起维护队列将清除未保存例句，继续？'))return;
 if(opened.value){example.value='';picked.value=null;queue.value=null;active.value=null;notice.value='';error.value=''}
 opened.value=!opened.value;emit('open-change',opened.value);
 if(opened.value&&!queue.value)void load();
}
function choose(item:Item){
 if(busy.value||item.id===active.value?.id)return;
 if(dirty.value&&!window.confirm('切换义项将清除当前例句草稿，继续？'))return;
 active.value=item;example.value='';picked.value=null;error.value='';
}
async function save(){
 const item=active.value;
 if(!item||busy.value||!dirty.value)return;
 busy.value=true;error.value='';
 try{
  await api('/words/'+encodeURIComponent(item.wordId)+'/senses/'+encodeURIComponent(item.id)+'/example',{method:'PATCH',body:JSON.stringify({example:example.value,version:item.reviewVersion,text:item.text,...(chosenSource.value?{sourceId:chosenSource.value.sourceId,sourceLocation:chosenSource.value.location}:{})})});
  example.value='';active.value=null;queue.value=null;notice.value='例句已保存，复习资格已更新。';emit('saved');
 }catch(e){error.value=e instanceof Error?e.message:'保存失败'}finally{busy.value=false}
 if(notice.value&&!active.value)await load();
}
</script>
<template>
 <section class="example-queue" aria-label="个人义项例句维护">
  <div class="row"><strong>待补语境例句</strong><button type="button" class="quiet" :aria-expanded="opened" :disabled="busy" @click="toggle">{{opened?'收起':'打开维护队列'}}</button></div>
  <template v-if="opened">
   <p class="sub">每次读取最早建立的 10 个有效缺例句义项。填写自然、体现具体释义的语境，目标词原形恰好出现一次。系统校验词形，语义和难度由你核对。</p>
   <div class="row"><span v-if="queue" aria-live="polite">当前共 {{queue.total}} 条待补例句</span><button type="button" class="quiet" :disabled="busy" @click="load">刷新</button></div>
   <p v-if="busy" class="sub" aria-live="polite">正在处理…</p><p v-if="error" role="alert">{{error}}</p><p v-if="notice" role="status">{{notice}}</p>
   <div v-if="queue?.items.length" class="example-choices"><button v-for="item in queue.items" :key="item.id" type="button" class="quiet" :aria-pressed="active?.id===item.id" :disabled="busy" @click="choose(item)">{{item.text}} · {{item.part}} {{item.meaning}}</button></div>
   <form v-if="active" @submit.prevent="save">
    <h3>{{active.text}} <small>{{active.part}}</small></h3><p>{{active.meaning}}</p>
    <div v-if="active.referenceExample" class="example-reference"><p class="sub">原词条例句（仅作参考，请确认对应具体义项）</p><p>{{active.referenceExample}}</p><button type="button" class="quiet" :disabled="busy||dirty" @click="example=active.referenceExample">填入待核对草稿</button></div>
    <section class="example-reference" aria-label="语境候选"><strong>已有语料候选（{{active.candidates.length}}）</strong><p class="sub">依据词头和具体释义匹配，段落仍须人工核对；可包含尚未阅读的已发布故事。来源等级为材料等级。</p><p v-if="!active.candidates.length" class="sub">暂无匹配候选，可手动填写。</p><p v-if="queue?.candidateScanLimited" class="sub">本批只扫描最近 50 个匹配故事版本及 100 条阅读收藏。</p><article v-for="candidate in active.candidates" :key="candidate.sourceId+candidate.location" class="example-candidate"><p class="sub">{{candidate.source==='story'?'故事':'阅读收藏'}} · {{candidate.level}} · {{candidate.label}} · {{candidate.location}}</p><p>{{candidate.example}}</p><button type="button" class="quiet" :disabled="busy||dirty" @click="useCandidate(candidate)">填入待核对草稿</button></article></section>
    <label>语境例句<textarea v-model="example" :disabled="busy" rows="3" maxlength="4000" required placeholder="填写包含一次目标词原形的自然例句"></textarea></label>
    <p v-if="chosenSource" class="sub">将保存出处：{{chosenSource.label}} · {{chosenSource.location}}</p><p v-else-if="picked" class="sub">例句已修改，将作为人工例句保存。</p>
    <p class="sub">确认后写入个人义项；保留原有星级、FSRS 日程和历史记录。新卡或已到期卡将进入复习队列。</p>
    <button type="submit" :disabled="busy||!dirty">保存例句并刷新复习队列</button>
   </form>
   <p v-if="queue&&!queue.items.length" class="sub">当前范围暂无待补例句义项。</p>
  </template>
 </section>
</template>
<style scoped>
.example-queue{margin:14px 0;padding:14px;border:1px solid #8884;border-radius:10px;min-width:0}
.example-queue .row{flex-wrap:wrap;justify-content:space-between}
.example-choices{display:flex;flex-wrap:wrap;gap:6px;margin:12px 0}
.example-choices button{max-width:100%;white-space:normal;overflow-wrap:anywhere}
.example-queue form,.example-queue label{display:grid;gap:8px}
.example-queue textarea{width:100%;box-sizing:border-box;resize:vertical}
.example-candidate{border-top:1px solid #8884;padding:10px 0}
.example-reference{padding:10px;background:var(--surface-secondary,#8881);border-radius:8px;overflow-wrap:anywhere}
</style>
