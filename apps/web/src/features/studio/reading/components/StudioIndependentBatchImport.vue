<script setup lang="ts">
import {computed,ref,watch} from 'vue';
type Envelope={format:1;passageJson:string;digest:string};
type Item={assetId:string;envelope:Envelope};
type Plan={id:string;title:string;mode:string};
type Candidate={title:string;paragraphs:string[];questions:{prompt:string;options:string[];answer:number;explanation:string}[]};
type Target={id:string;text:string;role:string;count:number;listed:boolean};
type Source={taskId:string;taskTitle:string;level:string;sourceDigest:string;candidate:Candidate|null;coverage:{rows:Target[]}|null;issues:string[]};
type Selected=Source&{selected:boolean;zh:string;annotations:{focus:string;quote:string}[]};
type Preview={ready:boolean;previewToken:string;requiresDuplicateConfirmation:boolean;items:{assetId:string;title:string;level:string;status:string;duplicates:{assetId:string;title:string;level:string;source:string}[]}[];totals:{selected:number;create:number;existing:number;conflicts:number}};
const emit=defineEmits<{busy:[value:boolean];dirty:[value:boolean];imported:[]}>();
const mode=ref<'package'|'ai'>('package'),raw=ref(''),plans=ref<Plan[]>([]),planId=ref(''),candidates=ref<Selected[]>([]);
const pending=ref(false),error=ref(''),preview=ref<Preview|null>(null),prepared=ref<Item[]>([]),receipt=ref<{created:number;unchanged:number}|null>(null);
const duplicateConfirmed=ref(false);
const selected=computed(()=>candidates.value.filter(x=>x.selected&&x.candidate));
const focusOptions=[['detail','细节'],['main-idea','主旨'],['sequence','顺序'],['purpose','目的'],['cause','因果'],['thesis','论点'],['evidence','证据'],['concession','让步'],['counterargument','反论'],['inference','推断'],['implication','含义']];
const statusLabels:Record<string,string>={create:'待新建','existing-draft':'已有相同草稿','existing-publication':'已有相同出版','conflict':'身份冲突'};
const canPreview=computed(()=>mode.value==='package'?!!raw.value.trim():selected.value.length>0&&selected.value.every(s=>s.annotations.every(a=>a.focus&&a.quote.trim())));
function invalidate(){duplicateConfirmed.value=false;preview.value=null;prepared.value=[];receipt.value=null;error.value=''}
watch(()=>pending.value,v=>emit('busy',v),{flush:'sync'});
watch(()=>!receipt.value&&(!!raw.value.trim()||selected.value.length>0),v=>emit('dirty',v),{immediate:true,flush:'sync'});
watch(raw,invalidate,{flush:'sync'});
async function request<T>(path:string,body?:unknown):Promise<T>{
 const res=await fetch('/api/cms/story'+path,{method:body===undefined?'GET':'POST',headers:{'Content-Type':'application/json','X-Lingo-Local-Studio':'1'},...(body===undefined?{}:{body:JSON.stringify(body)})});
 const data=await res.json().catch(()=>null);if(!res.ok)throw Error(Array.isArray(data?.message)?data.message.join('；'):data?.message||'批量导入请求失败');return data as T;
}
const root='/reading/lab/independent-import';
async function run(fn:()=>Promise<void>){if(pending.value)return;pending.value=true;error.value='';try{await fn()}catch(e){error.value=e instanceof Error?e.message:'操作失败'}finally{pending.value=false}}
async function chooseMode(next:'package'|'ai'){
 if(mode.value===next||pending.value)return;
 if(!receipt.value&&(raw.value.trim()||selected.value.length)&&!window.confirm('切换来源会清除当前批次预演，继续？'))return;
 invalidate();raw.value='';candidates.value=[];planId.value='';mode.value=next;
 if(next==='ai')await run(async()=>{plans.value=(await request<Plan[]>('/batch-plans')).filter(p=>p.mode==='reading')});
}
async function loadCandidates(){
 invalidate();candidates.value=[];
 if(!planId.value)return;
 await run(async()=>{const r=await request<{items:Source[]}>(root+'/candidates',{planId:planId.value});candidates.value=r.items.map(s=>({...s,selected:false,zh:'',annotations:s.candidate?.questions.map(()=>({focus:'',quote:''}))??[]}))});
}
function packageItems():Item[]{
 let parsed:unknown;try{parsed=JSON.parse(raw.value)}catch{throw Error('请输入完整的教材 JSON')}
 const items=Array.isArray(parsed)?parsed:(parsed&&typeof parsed==='object'?'items'in parsed?parsed.items:undefined:undefined);
 if(!Array.isArray(items)||!items.length||items.length>25)throw Error('每批需要 1–25 篇教材');
 return items as Item[];
}
async function previewBatch(){
 if(!canPreview.value)return;
 await run(async()=>{
  duplicateConfirmed.value=false;preview.value=null;receipt.value=null;prepared.value=[];
  const items=mode.value==='package'?packageItems():(await request<{items:Item[]}>(root+'/prepare',{planId:planId.value,items:selected.value.map(s=>({taskId:s.taskId,sourceDigest:s.sourceDigest,zh:s.zh,annotations:s.annotations}))})).items;
  const result=await request<Preview>(root+'/preview',{items});prepared.value=items;preview.value=result;
 });
}
async function commit(){
 const p=preview.value;if(!p?.ready||pending.value||!prepared.value.length||(p.requiresDuplicateConfirmation&&!duplicateConfirmed.value))return;
 if(!window.confirm('确认导入本批草稿？所有新教材仍需逐篇审核发布。'))return;
 await run(async()=>{receipt.value=await request<{created:number;unchanged:number}>(root+'/commit',{items:prepared.value,previewToken:p.previewToken,confirmed:true,duplicateConfirmed:duplicateConfirmed.value});emit('imported')});
}
function fileSelected(event:Event){const file=(event.target as HTMLInputElement).files?.[0];if(!file)return;if(file.size>1500000){error.value='文件超过 1.5 MB';return}void run(async()=>{raw.value=await file.text()})}
</script>
<template>
 <section class="lab-batch" aria-label="独立教材批量导入">
  <div class="section-title"><h3>批量导入</h3><div class="row"><button type="button" :class="{quiet:mode!=='package'}" :disabled="pending" @click="chooseMode('package')">教材 JSON</button><button type="button" :class="{quiet:mode!=='ai'}" :disabled="pending" @click="chooseMode('ai')">AI 生产计划</button></div></div>
  <div v-if="mode==='package'" class="batch-input">
   <label>导入教材文件<input type="file" accept=".json,application/json" :disabled="pending" @change="fileSelected"></label>
   <label>教材 JSON<textarea v-model="raw" rows="7" maxlength="1500000" :disabled="pending" placeholder="粘贴教材数组或含 items 的 JSON"></textarea></label>
  </div>
  <div v-else>
   <label class="batch-input">阅读生产计划<select v-model="planId" :disabled="pending" @change="loadCandidates"><option value="">选择计划</option><option v-for="p in plans" :key="p.id" :value="p.id">{{p.title}}</option></select></label>
   <article v-for="s in candidates" :key="s.taskId" class="candidate-row">
    <label class="candidate-title"><input v-model="s.selected" type="checkbox" :disabled="pending||!s.candidate" @change="invalidate">{{s.candidate?.title||s.taskTitle}} · {{s.level}}</label>
    <p v-if="s.issues.length" class="sub">{{s.issues.join('；')}}</p>
    <div v-if="s.selected&&s.candidate" class="candidate-detail">
     <label>中文标题<input v-model="s.zh" maxlength="500" :disabled="pending" @input="invalidate"></label>
     <details><summary>原始正文</summary><p v-for="(p,i) in s.candidate.paragraphs" :key="i">{{p}}</p></details>
     <details v-if="s.coverage?.rows.length"><summary>目标词及跨篇复现证据</summary><div v-for="t in s.coverage.rows" :key="t.id" class="target-row"><span>{{t.text}}</span><span>{{t.role==='repeat'?'复现':t.role==='review'?'复习':'新增'}} · 正文 {{t.count}} 次 · {{t.listed?'已列词':'未列词'}}</span></div></details>
     <div v-for="(q,i) in s.candidate.questions" :key="i" class="question-evidence">
      <strong>{{i+1}}. {{q.prompt}}</strong><p class="sub">答案：{{q.options[q.answer]}} · {{q.explanation}}</p>
      <label>考查维度<select v-model="s.annotations[i].focus" :disabled="pending" @change="invalidate"><option value="">请选择</option><option v-for="f in focusOptions" :key="f[0]" :value="f[0]">{{f[1]}}</option></select></label>
      <label>原文引用<textarea v-model="s.annotations[i].quote" maxlength="2000" rows="2" :disabled="pending" @input="invalidate"/></label>
     </div>
    </div>
   </article>
  </div>
  <p v-if="error" role="alert" class="studio-feedback studio-feedback-error">{{error}}</p>
  <div class="row"><button type="button" :disabled="pending||!canPreview" @click="previewBatch">预演批量导入</button></div>
  <div v-if="preview" class="batch-result">
   <h4>预演结果</h4><p>{{preview.totals.selected}} 篇 · 新建 {{preview.totals.create}} · 已存在 {{preview.totals.existing}} · 冲突 {{preview.totals.conflicts}}</p>
   <div class="batch-table"><table><thead><tr><th>教材</th><th>等级</th><th>状态</th></tr></thead><tbody><tr v-for="r in preview.items" :key="r.assetId"><td>{{r.title}}</td><td>{{r.level}}</td><td>{{statusLabels[r.status]||r.status}}<details v-if="r.duplicates?.length"><summary>正文重复 · {{r.duplicates.length}} 处</summary><p v-for="d in r.duplicates" :key="d.assetId+':'+d.source">{{d.title}} · {{d.level}} · {{({static:'固定教材',published:'已发布',draft:'草稿',batch:'本批次'} as Record<string,string>)[d.source]||d.source}}</p></details></td></tr></tbody></table></div>
   <label v-if="preview.requiresDuplicateConfirmation" class="candidate-title"><input v-model="duplicateConfirmed" type="checkbox" :disabled="pending">已核对重复正文，确认保留独立教材</label>
   <button type="button" :disabled="pending||!preview.ready||(preview.requiresDuplicateConfirmation&&!duplicateConfirmed)" @click="commit">确认导入草稿</button>
  </div>
  <p v-if="receipt" role="status" class="studio-feedback">导入完成：新增 {{receipt.created}} 篇，复用 {{receipt.unchanged}} 篇。请返回教材列表逐篇审核。</p>
 </section>
</template>
<style scoped>
.lab-batch{min-width:0;max-width:980px;display:grid;gap:12px}.lab-batch h3,.lab-batch h4,.lab-batch p{margin:0}.batch-input,.candidate-detail{display:grid;gap:10px;min-width:0}.lab-batch label:not(.candidate-title){display:grid;gap:5px;font-size:14px}.lab-batch textarea,.lab-batch input:not([type=checkbox]),.lab-batch select{width:100%;min-width:0;box-sizing:border-box}.candidate-row,.question-evidence,.batch-result{border:1px solid var(--border,#e2e5e9);border-radius:5px;padding:12px;display:grid;gap:8px;min-width:0}.candidate-title{display:flex;align-items:center;gap:8px;font-weight:600;overflow-wrap:anywhere}.candidate-detail details{overflow-wrap:anywhere}.candidate-detail details p{margin:8px 0}.target-row{display:flex;justify-content:space-between;gap:8px;padding:4px 0;flex-wrap:wrap}.batch-table{overflow:auto}.batch-table table{width:100%;border-collapse:collapse;text-align:left}.batch-table th,.batch-table td{padding:8px;border-bottom:1px solid var(--border,#e2e5e9);overflow-wrap:anywhere}.batch-result button{justify-self:start}
</style>
