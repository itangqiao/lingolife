<script setup lang="ts">
import { computed, ref, watch } from 'vue';
import StudioCardGrid from './StudioCardGrid.vue';
import { draftCacheChanged, draftCacheKey, decodeDraftCache, pasteHeadwords, planDraftPaste, mergePasteTargets, stageStudioCards, type LookupTarget } from '../../../curation/model/curation-drafts';
const props=defineProps<{raw:string;banks:{id:string;name:string}[];currentBankId:string|null;disabled:boolean}>();
const emit=defineEmits<{staged:[bankId:string,count:number];busy:[value:boolean];cancel:[]}>();
const bank=ref(props.banks.some(b=>b.id===props.currentBankId)?props.currentBankId!:props.banks[0]?.id||'');
const raw=ref(props.raw),busy=ref(false),error=ref(''),selected=ref<number[]>([]),selectForSave=ref(true);
const preview=ref<{bankId:string;raw:string;cache:string|null;targets:LookupTarget[]}|null>(null);
const plan=computed(()=>preview.value?planDraftPaste(preview.value.raw,mergePasteTargets(preview.value.targets,decodeDraftCache(preview.value.cache),preview.value.bankId,[])):null);
const locked=computed(()=>props.disabled||busy.value);
watch([raw,bank],()=>{preview.value=null;selected.value=[];error.value='';},{flush:'sync'});
async function lookup(id:string,text:string){
 const words=pasteHeadwords(text);
 if(!words.length){if(text.split(/\r\n|\n|\r/u).filter(l=>l.trim()).length>100)throw Error('每批最多 100 行，请拆分候选');return [] as LookupTarget[];}
 const response=await fetch('/api/banks/'+encodeURIComponent(id)+'/sense-curation/lookup',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({words})});
 const body=await response.json();
 if(!response.ok)throw Error(Array.isArray(body.message)?body.message.join('；'):body.message||'匹配失败');
 if(body.bankId!==id||!Array.isArray(body.items))throw Error('词库匹配响应不一致');
 return body.items as LookupTarget[];
}
async function match(){
 if(locked.value||!bank.value||!raw.value.trim())return;
 busy.value=true;emit('busy',true);error.value='';preview.value=null;selected.value=[];
 try{
  const id=bank.value,text=raw.value,cache=window.localStorage.getItem(draftCacheKey);
  const entries=decodeDraftCache(cache),targets=await lookup(id,text);
  if(bank.value!==id||raw.value!==text)throw Error('候选已变动，请重新匹配');
  const result=planDraftPaste(text,mergePasteTargets(targets,entries,id,[]));
  if(result.overflow)throw Error('每批最多 100 行，请拆分候选');
  preview.value={bankId:id,raw:text,cache,targets};selected.value=result.rows.map(row=>row.line);
 }catch(e){error.value=e instanceof Error?e.message:'匹配失败'}finally{busy.value=false;emit('busy',false)}
}
async function stage(){
 const snapshot=preview.value;
 if(locked.value||!snapshot||!selected.value.length||snapshot.bankId!==bank.value||snapshot.raw!==raw.value)return;
 if(!window.confirm('将 '+selected.value.length+' 条候选加入指定词库的本机建卡草稿？请核对词性、释义和例句。正式入库仍须质量预检及确认。'))return;
 busy.value=true;emit('busy',true);error.value='';
 try{
  const targets=await lookup(snapshot.bankId,snapshot.raw);
  const cache=window.localStorage.getItem(draftCacheKey);
  if(cache!==snapshot.cache)throw Error('本机草稿已变化，请重新匹配');
  const entries=decodeDraftCache(cache);
  const before=planDraftPaste(snapshot.raw,mergePasteTargets(snapshot.targets,entries,snapshot.bankId,[]));
  const after=planDraftPaste(snapshot.raw,mergePasteTargets(targets,entries,snapshot.bankId,[]));
  if(JSON.stringify(before)!==JSON.stringify(after))throw Error('词库匹配结果已变化，请重新匹配');
  const next=stageStudioCards(entries,snapshot.bankId,targets,snapshot.raw,selected.value,selectForSave.value);
  if(window.localStorage.getItem(draftCacheKey)!==cache)throw Error('本机草稿已变化，请重新匹配');
  window.localStorage.setItem(draftCacheKey,JSON.stringify(next.entries));
  window.dispatchEvent(new Event(draftCacheChanged));
  preview.value=null;selected.value=[];
  busy.value=false;emit('busy',false);emit('staged',snapshot.bankId,next.staged);
 }catch(e){error.value=e instanceof Error?e.message:'草稿保存失败，请保留候选'}finally{if(busy.value){busy.value=false;emit('busy',false)}}
}
</script>
<template>
<section class="studio-handoff" aria-label="AI 词卡候选交接">
 <div class="section-title"><div><h3>词卡候选 · 匹配与审核</h3><p class="sub">精确匹配已收录词头；按词性与释义规范化去重，保留原草稿和已有义项。每行按 Tab 分隔：单词、词性、具体释义、可选例句。</p></div><button type="button" class="quiet" :disabled="locked" @click="emit('cancel')">关闭</button></div>
 <label>目标词库<select v-model="bank" :disabled="locked"><option value="" disabled>请选择词库</option><option v-for="item in banks" :key="item.id" :value="item.id">{{item.name}}</option></select></label>
 <p v-if="!banks.length" class="sub">请先进入词库管理导入词头，再返回创作助手。</p>
 <StudioCardGrid :raw="raw" :disabled="locked" @update-raw="raw=$event"/>
 <div class="row"><button type="button" :disabled="locked||!bank||!raw.trim()" @click="match">{{busy?'处理中…':'匹配词库并预览'}}</button><span v-if="plan" class="sub">可用 {{plan.rows.length}} 条 · 重复 {{plan.issues.filter(i=>i.kind==='duplicate').length}} 行 · 其他问题 {{plan.issues.filter(i=>i.kind!=='duplicate').length}} 行</span></div>
 <p v-if="error" class="error" role="alert">{{error}}</p>
 <template v-if="plan">
  <div class="handoff-list"><label v-for="row in plan.rows" :key="row.line" class="handoff-row"><input v-model="selected" type="checkbox" :value="row.line" :disabled="locked"><span><strong>{{row.word}} · {{row.draft.part}}</strong><span>{{row.draft.meaning}}</span><small>{{row.draft.example||'待补例句'}}</small></span></label><p v-for="issue in plan.issues" :key="'issue-'+issue.line" class="sub">第 {{issue.line}} 行 · {{issue.word||'空词头'}} · {{issue.reason}}</p></div>
  <label class="handoff-select"><input v-model="selectForSave" type="checkbox" :disabled="locked">同时勾选进入待提交清单（最多 100 条）</label>
  <button type="button" :disabled="locked||!selected.length" @click="stage">加入 {{selected.length}} 条草稿并进入批量建卡</button>
 </template>
 <p class="sub">AI 输出尚未人工核实。此处仅写入本机草稿，不新增词头、不改变星级或学习历史。</p>
</section>
</template>
<style scoped>
.studio-handoff{border:1px solid #9994;border-radius:10px;padding:14px;margin:14px 0}.studio-handoff textarea,.studio-handoff select{width:100%;box-sizing:border-box}.handoff-list{max-height:360px;overflow:auto;margin:10px 0}.studio-handoff .handoff-row,.studio-handoff .handoff-select{display:flex!important;align-items:flex-start;gap:10px;padding:6px 0}.handoff-row>span{display:grid;gap:4px;min-width:0;overflow-wrap:anywhere}.handoff-row input,.handoff-select input{width:auto!important;flex:none}.handoff-row{border-bottom:1px solid #9993}.handoff-row small{color:#64748b}.studio-handoff .row{flex-wrap:wrap}
</style>
