<script setup lang="ts">
import {computed,onMounted,ref} from 'vue';
import StudioParagraphEditor from './StudioParagraphEditor.vue';
import StudioReviewEditor from './StudioReviewEditor.vue';
import type {Review as ReviewFields} from './studio-review-rules';
type Question={id:string;focus:string;quote:string;prompt:string;options:[string,string,string];correct:0|1|2;explanation:string};
type Passage={id:string;level:string;title:string;zh:string;paragraphs:string[];questions:Question[];source:string;theme:string};
type Envelope={format:1;passageJson:string;digest:string};
type Source={id:string;level:string;title:string;digest:string;wordCount:number;paragraphs:number;questions:number;historySessions:number;publishedVersions:number;alreadyPublished:boolean;draftId:string|null;draftVersion:number|null};
type Draft={draftId:string;assetId:string;version:number;envelope:Envelope;name:string;updatedAt:string};
type ReviewRecord=ReviewFields&{targetKey:string;version:number;updatedAt:string};
const sources=ref<Source[]>([]),selectedIds=ref<string[]>([]),level=ref('all'),query=ref('');
const selected=ref<Source|null>(null),passage=ref<Passage|null>(null),draftId=ref<string|null>(null),draftVersion=ref<number|null>(null),sourceKind=ref<'static'|'published'|'draft'>('static');
const reviewState=ref<ReviewFields['status']>('pending'),reviewEpoch=ref(0),preview=ref<Source[]|null>(null),confirmed=ref(false);
const busy=ref(false),saving=ref(false),error=ref(''),notice=ref('');
const emit=defineEmits<{busy:[value:boolean];dirty:[value:boolean];refresh:[];close:[]}>();
const dirty=ref(false),reviewDirty=ref(false);
const visible=computed(()=>sources.value.filter(x=>(level.value==='all'||x.level===level.value)&&(!query.value.trim()||[x.id,x.title,x.level].some(v=>v.toLowerCase().includes(query.value.trim().toLowerCase())))));
const wordCount=computed(()=>passage.value?.paragraphs.join(' ').match(/[A-Za-z]+(?:['’-][A-Za-z]+)*/g)?.length??0);
const totalHistory=computed(()=>sources.value.reduce((n,x)=>n+x.historySessions,0)),totalPublished=computed(()=>sources.value.reduce((n,x)=>n+x.publishedVersions,0)),draftCount=computed(()=>sources.value.filter(x=>x.draftId).length);
const canPublish=computed(()=>!!draftId.value&&!!draftVersion.value&&reviewState.value==='approved'&&!dirty.value&&!reviewDirty.value&&!busy.value&&!saving.value);
function changed(){dirty.value=true;emit('dirty',true);confirmed.value=false}
async function request<T>(path:string,body?:unknown):Promise<T>{
 const response=await fetch('/api/cms/story'+path,{method:body===undefined?'GET':'POST',headers:{'Content-Type':'application/json','X-Lingo-Local-Studio':'1'},...(body===undefined?{}:{body:JSON.stringify(body)})});
 const data=await response.json().catch(()=>null);
 if(!response.ok)throw Error(Array.isArray(data?.message)?data.message.join('；'):data?.message||'Reading Lab 内容操作失败');
 return data as T;
}
async function run(fn:()=>Promise<void>){
 if(busy.value||saving.value)return;
 busy.value=true;emit('busy',true);error.value='';notice.value='';
 try{await fn()}catch(e){error.value=e instanceof Error?e.message:'Reading Lab 内容操作失败'}
 finally{busy.value=false;emit('busy',false)}
}
async function load(){
 const result=await request<{items:Source[]}>('/reading/lab/sources');
 sources.value=result.items;
}
function toggle(id:string){selectedIds.value=selectedIds.value.includes(id)?selectedIds.value.filter(x=>x!==id):[...selectedIds.value,id]}
function toggleVisible(){const ids=visible.value.map(x=>x.id);selectedIds.value=ids.every(x=>selectedIds.value.includes(x))?selectedIds.value.filter(x=>!ids.includes(x)):[...new Set([...selectedIds.value,...ids])]}
async function previewImport(){if(!selectedIds.value.length)return;await run(async()=>{const result=await request<{items:Source[];totals:{selected:number;historySessions:number;matchingHistory:number;alreadyPublished:number;withDraft:number};notice:string}>('/reading/lab/import-preview',{ids:selectedIds.value});preview.value=result.items;notice.value=result.notice})}
async function digestEnvelope(value:Passage):Promise<Envelope>{
 const passageJson=JSON.stringify(value);
 const bytes=new TextEncoder().encode(passageJson);
 const hash=await crypto.subtle.digest('SHA-256',bytes);
 const digest=Array.from(new Uint8Array(hash)).map(x=>x.toString(16).padStart(2,'0')).join('');
 return {format:1,passageJson,digest};
}
async function openSource(row:Source){
 if(busy.value||(dirty.value||reviewDirty.value)&&!window.confirm('放弃尚未保存的修改？'))return;
 await run(async()=>{
  const data=row.draftId?await request<Draft>('/reading/lab/drafts/'+encodeURIComponent(row.draftId)):await request<{assetId:string;envelope:Envelope;source:'static'|'published'}>('/reading/lab/sources/'+encodeURIComponent(row.id));
  const env=data.envelope;
  const parsed=JSON.parse(env.passageJson) as Passage;
  selected.value=row;passage.value=parsed;draftId.value='draftId'in data?data.draftId:null;draftVersion.value='version'in data?data.version:null;
  sourceKind.value='draftId'in data?'draft':data.source;
  reviewState.value='pending';reviewEpoch.value++;dirty.value=false;reviewDirty.value=false;emit('dirty',false);confirmed.value=false;
  preview.value=null;
 });
}
async function saveDraft(){
 if(!passage.value||!selected.value||saving.value||reviewDirty.value)return;
 saving.value=true;emit('busy',true);error.value='';notice.value='';
 try{
  const envelope=await digestEnvelope(passage.value);
  const saved=await request<{draftId:string;version:number;digest:string}>('/reading/lab/drafts',{
   assetId:selected.value.id,envelope,
   ...(draftId.value?{draftId:draftId.value,expectedVersion:draftVersion.value}:{})
  });
  draftId.value=saved.draftId;draftVersion.value=saved.version;sourceKind.value='draft';dirty.value=false;emit('dirty',false);confirmed.value=false;
  reviewState.value='in_review';reviewEpoch.value++;reviewDirty.value=false;
  await load();
  selected.value=sources.value.find(x=>x.id===saved.draftId||x.id===selected.value?.id)??selected.value;
  notice.value='草稿已保存 · V'+saved.version+'。审核状态已按新版本重置。';
 }catch(e){error.value=e instanceof Error?e.message:'草稿保存失败'}
 finally{saving.value=false;emit('busy',false)}
}
function addQuestion(){
 if(!passage.value)return;
 passage.value.questions.push({id:passage.value.id+':q'+(passage.value.questions.length+1),focus:'main-idea',quote:'',prompt:'',options:['','',''],correct:0,explanation:''});
 changed();
}
function removeQuestion(index:number){
 if(!passage.value||passage.value.questions.length<=1)return;
 if(!window.confirm('删除这道理解题？'))return;
 passage.value.questions.splice(index,1);changed();
}
function reviewSaved(value:ReviewRecord|null){if(value)reviewState.value=value.status}
function reviewChanged(value:boolean){reviewDirty.value=value;emit('dirty',dirty.value||reviewDirty.value)}
async function publish(){
 if(!canPublish.value||!confirmed.value||!draftId.value||!draftVersion.value)return;
 if(!window.confirm('发布当前审核通过的 Reading Lab 版本？历史训练与旧版本将完整保留。'))return;
 await run(async()=>{
  await request('/reading/lab/drafts/'+encodeURIComponent(draftId.value!)+'/publish',{expectedVersion:draftVersion.value,confirmed:true});
  notice.value='阅读版本已发布。';confirmed.value=false;draftId.value=null;draftVersion.value=null;passage.value=null;selected.value=null;dirty.value=false;emit('dirty',false);await load();emit('refresh');
 });
}
function back(){
 if(dirty.value&&!window.confirm('放弃尚未保存的内容修改？'))return;
 selected.value=null;passage.value=null;preview.value=null;draftId.value=null;draftVersion.value=null;dirty.value=false;emit('dirty',false);confirmed.value=false;
}
onMounted(()=>{void run(load)});
</script>
<template>
<section class="lab-manager" aria-label="固定分级阅读内容管理">
 <header class="lab-heading"><div><h3>固定分级阅读</h3><p>Reading Lab · 内容导入、版本编辑、审核与发布</p></div><div class="lab-heading-actions"><button type="button" class="quiet" :disabled="busy||saving" @click="run(load)">刷新目录</button><button type="button" class="quiet" :disabled="busy||saving" @click="emit('close')">返回资产</button></div></header>
 <p v-if="error" class="error" role="alert">{{error}}</p><p v-if="notice" class="lab-notice" role="status">{{notice}}</p>
 <div class="lab-workspace" :class="{'editing':!!passage||!!preview,'overview':!passage&&!preview}">
  <aside class="lab-index">
   <div class="lab-filters"><input v-model="query" aria-label="搜索阅读材料" placeholder="搜索标题或 ID"><select v-model="level" aria-label="筛选等级"><option value="all">全部等级</option><option v-for="x in ['A1','A2','B1','B2','C1','C2']" :key="x" :value="x">{{x}}</option></select></div>
   <div class="lab-selection"><label><input type="checkbox" :checked="visible.length>0&&visible.every(x=>selectedIds.includes(x.id))" :disabled="busy" @change="toggleVisible">选择当前结果</label><button type="button" class="quiet" :disabled="busy||!selectedIds.length" @click="previewImport">导入预演 · {{selectedIds.length}}</button></div>
   <div v-if="!passage&&!preview" class="lab-overview-stats"><div><strong>{{sources.length}}</strong><span>固定材料</span></div><div><strong>{{totalHistory}}</strong><span>历史训练</span></div><div><strong>{{totalPublished}}</strong><span>已发布版本</span></div><div><strong>{{draftCount}}</strong><span>待处理草稿</span></div></div>
   <div class="lab-source-list">
    <button v-for="row in visible" :key="row.id" type="button" class="lab-source-row" :class="{selected:selected?.id===row.id}" :disabled="busy||saving" @click="openSource(row)">
     <span class="lab-source-main"><strong>{{row.title}}</strong><small>{{row.id}}</small></span>
     <span class="lab-source-meta"><b>{{row.level}}</b><small>{{row.wordCount}} 词 · {{row.questions}} 题</small><small>{{row.historySessions}} 次训练 · {{row.publishedVersions}} 个版本</small><em v-if="row.draftId">草稿 V{{row.draftVersion}}</em><em v-else-if="row.alreadyPublished">已发布</em><em v-else>待导入</em></span>
    </button>
    <p v-if="!visible.length" class="lab-empty">当前筛选没有阅读材料。</p>
   </div>
  </aside>
  <main v-if="preview||passage" class="lab-editor">
   <div v-if="preview&&!passage" class="lab-preview">
    <div class="lab-section-heading"><h4>导入预演</h4><button type="button" class="quiet" @click="preview=null">关闭</button></div>
    <p class="sub">预演只读。检查历史训练数量和已发布版本后，逐篇打开并保存草稿。</p>
    <table><thead><tr><th>材料</th><th>等级</th><th>历史训练</th><th>已发布版本</th><th>状态</th><th></th></tr></thead><tbody><tr v-for="row in preview" :key="row.id"><td>{{row.title}}<small>{{row.id}}</small></td><td>{{row.level}}</td><td>{{row.historySessions}}</td><td>{{row.publishedVersions}}</td><td>{{row.alreadyPublished?'当前内容已发布':row.draftId?'已有草稿':'待导入'}}</td><td><button type="button" class="quiet" @click="openSource(row)">打开</button></td></tr></tbody></table>
   </div>
   <div v-else-if="passage" class="lab-edit">
    <header class="lab-edit-heading"><div><button type="button" class="quiet" @click="back">← 返回目录</button><h4>{{passage.title}}</h4><p>{{passage.id}} · {{sourceKind==='draft'?'数据库草稿 V'+draftVersion:sourceKind==='published'?'基于最新发布版本':'原始固定内容'}}</p></div><div class="lab-edit-actions"><button type="button" class="quiet" :disabled="busy||saving||!dirty||reviewDirty" @click="saveDraft">{{saving?'保存中…':'保存草稿'}}</button><button type="button" :disabled="!canPublish||!confirmed" @click="publish">发布版本</button></div></header>
    <div class="lab-metadata"><label>标题<input v-model="passage.title" maxlength="240" @input="changed"></label><label>中文标题<input v-model="passage.zh" maxlength="500" @input="changed"></label><label>等级<select v-model="passage.level" @change="changed"><option v-for="x in ['A1','A2','B1','B2','C1','C2']" :key="x" :value="x">{{x}}</option></select></label><label>主题<input v-model="passage.theme" maxlength="160" @input="changed"></label><label class="wide">来源<input v-model="passage.source" maxlength="500" @input="changed"></label></div>
    <section class="lab-content-section"><div class="lab-section-heading"><h5>阅读正文</h5><span>{{wordCount}} 词 · {{passage.paragraphs.length}} 段</span></div><StudioParagraphEditor :model-value="passage.paragraphs" :disabled="busy||saving" @update:model-value="value=>{passage!.paragraphs=value;changed()}"/></section>
    <section class="lab-content-section"><div class="lab-section-heading"><h5>理解题</h5><span>{{passage.questions.length}} 题</span><button type="button" class="quiet" :disabled="busy||saving" @click="addQuestion">新增题目</button></div>
     <article v-for="(q,index) in passage.questions" :key="q.id" class="lab-question">
      <header><strong>{{index+1}}. {{q.id}}</strong><button type="button" class="quiet" :disabled="busy||saving||passage!.questions.length<=1" @click="removeQuestion(index)">删除</button></header>
      <div class="lab-question-grid"><label>考查维度<input v-model="q.focus" maxlength="120" @input="changed"></label><label>引用原文<textarea v-model="q.quote" rows="2" @input="changed"/></label><label class="wide">题干<textarea v-model="q.prompt" rows="2" @input="changed"/></label>
       <label v-for="(option,optionIndex) in q.options" :key="optionIndex">选项 {{optionIndex+1}}<input v-model="q.options[optionIndex]" maxlength="500" @input="changed"></label>
       <label>正确答案<select v-model.number="q.correct" @change="changed"><option :value="0">选项 1</option><option :value="1">选项 2</option><option :value="2">选项 3</option></select></label>
       <label class="wide">答案解析<textarea v-model="q.explanation" rows="2" @input="changed"/></label>
      </div>
     </article>
    </section>
    <section v-if="draftId" class="lab-review-section">
     <div class="lab-section-heading"><h5>审核与发布</h5><span>草稿 V{{draftVersion}} · {{reviewState}}</span></div>
     <StudioReviewEditor v-if="draftId&&!busy&&!saving" :key="draftId+':'+reviewEpoch" :target-key="'reading:'+draftId" :title="passage.title" :disabled="busy||saving" :approval-version="draftVersion??undefined" @saved="reviewSaved" @busy="v=>emit('busy',v)" @dirty="reviewChanged"/>
     <label class="lab-publish-confirm"><input v-model="confirmed" type="checkbox" :disabled="!canPublish">我已核对正文、题目、引用和答案，并确认发布此版本。</label>
     <p class="sub">每次修改会生成新的草稿版本，并自动撤销旧版本的审核批准。发布记录不可变，历史训练继续绑定原始 Digest。</p>
    </section>
    <p v-if="dirty" class="lab-unsaved" role="status">有未保存的修改 · 保存后才能审核与发布</p>
   </div>
 
  </main>
 </div>
</section>
</template>
<style scoped>
.lab-manager{min-width:0;font-size:14px;color:var(--studio-text,#202734)}
.lab-heading{display:flex;align-items:center;justify-content:space-between;gap:12px;margin-bottom:10px}.lab-heading-actions{display:flex;gap:6px;flex-wrap:wrap}.lab-heading h3{margin:0;font-size:17px}.lab-heading p{margin:3px 0 0;color:#667085;font-size:13px}
.lab-notice{padding:8px 10px;background:#f5f7fa;border-left:2px solid #64748b;font-size:13px}
.lab-workspace{display:grid;grid-template-columns:minmax(270px,340px) minmax(0,1fr);gap:14px;min-width:0;min-height:560px}.lab-workspace.overview{grid-template-columns:minmax(0,1fr)}.lab-workspace.overview .lab-index{border-right:0;padding-right:0}.lab-workspace.overview .lab-source-list{max-height:none}.lab-overview-stats{display:grid;grid-template-columns:repeat(4,minmax(0,1fr));gap:12px;padding:12px 0;border-bottom:1px solid #e5e8ed}.lab-overview-stats div{display:grid;gap:3px}.lab-overview-stats strong{font-size:20px;font-weight:600;color:#202734}.lab-overview-stats span{font-size:12px;color:#77808e}.lab-index{min-width:0;border-right:1px solid #e2e5e9;padding-right:12px}.lab-filters{display:grid;grid-template-columns:minmax(0,1fr) 95px;gap:6px}.lab-filters input,.lab-filters select,.lab-metadata input,.lab-metadata select,.lab-question input,.lab-question textarea,.lab-question select{box-sizing:border-box;width:100%;min-width:0;min-height:32px;padding:6px 8px;border:1px solid #d9dee7;border-radius:4px;background:#fff;font:inherit;font-size:13px}.lab-selection{display:flex;align-items:center;justify-content:space-between;gap:8px;padding:9px 0;border-bottom:1px solid #e6e9ee;font-size:12px;color:#667085}.lab-selection label{display:flex;align-items:center;gap:6px}.lab-source-list{display:grid;gap:3px;max-height:680px;overflow:auto;padding:5px 0}.lab-source-row{display:flex;justify-content:space-between;gap:8px;width:100%;padding:9px 7px;border:0;border-bottom:1px solid #edf0f3;background:#fff;text-align:left;cursor:pointer}.lab-source-row:hover,.lab-source-row.selected{background:#f4f6fb}.lab-source-main{display:grid;gap:4px;min-width:0}.lab-source-main strong{font-size:13px;line-height:1.4}.lab-source-main small,.lab-source-meta small{font-size:11px;color:#77808e;overflow-wrap:anywhere}.lab-source-meta{display:grid;justify-items:end;gap:3px;flex-shrink:0}.lab-source-meta b{font-size:12px}.lab-source-meta em{font-style:normal;font-size:11px;color:#4258a8}.lab-editor{min-width:0}.lab-empty,.lab-empty-state{padding:28px 12px;text-align:center;color:#7a8493}.lab-empty-state{display:grid;align-content:center;min-height:380px}.lab-empty-state strong{font-size:16px;color:#343d4a}.lab-empty-state p{font-size:13px}
.lab-section-heading{display:flex;align-items:center;gap:10px;margin:12px 0 8px}.lab-section-heading h4,.lab-section-heading h5{margin:0;font-size:14px}.lab-section-heading span{margin-left:auto;font-size:12px;color:#667085}.lab-preview table{width:100%;border-collapse:collapse;font-size:13px}.lab-preview th,.lab-preview td{padding:8px;border-bottom:1px solid #e5e8ed;text-align:left}.lab-preview small{display:block;color:#77808e;font-size:11px}
.lab-edit-heading{display:flex;justify-content:space-between;gap:12px;align-items:flex-start;border-bottom:1px solid #e2e5e9;padding-bottom:10px}.lab-edit-heading h4{margin:8px 0 2px;font-size:17px}.lab-edit-heading p{margin:0;color:#6b7481;font-size:12px}.lab-edit-actions{display:flex;gap:6px;flex-wrap:wrap}
.lab-metadata{display:grid;grid-template-columns:repeat(3,minmax(0,1fr));gap:9px;margin:12px 0}.lab-metadata label,.lab-question-grid label{display:grid;gap:4px;min-width:0;font-size:12px;color:#667085}.lab-metadata .wide,.lab-question-grid .wide{grid-column:1/-1}
.lab-content-section{border-top:1px solid #e2e5e9;padding:4px 0 12px}.lab-question{border:1px solid #e2e5e9;border-radius:5px;padding:10px;margin:9px 0}.lab-question>header{display:flex;align-items:center;justify-content:space-between;gap:8px;margin-bottom:8px;font-size:12px}.lab-question-grid{display:grid;grid-template-columns:repeat(3,minmax(0,1fr));gap:8px}.lab-review-section{border-top:1px solid #e2e5e9;padding-top:6px}.lab-publish-confirm{display:flex;align-items:flex-start;gap:7px;margin:10px 0;font-size:13px}.lab-unsaved{position:sticky;bottom:0;padding:8px;background:#fff7e6;color:#8a5a12;font-size:12px}
@media(max-width:900px){.lab-workspace{grid-template-columns:minmax(0,1fr)}.lab-index{border-right:0;border-bottom:1px solid #e2e5e9;padding:0 0 10px}.lab-source-list{max-height:300px}.lab-metadata{grid-template-columns:repeat(2,minmax(0,1fr))}}
@media(max-width:560px){.lab-overview-stats{grid-template-columns:repeat(2,minmax(0,1fr))}.lab-heading,.lab-edit-heading{align-items:flex-start;flex-direction:column}.lab-metadata,.lab-question-grid{grid-template-columns:minmax(0,1fr)}.lab-metadata .wide,.lab-question-grid .wide{grid-column:auto}.lab-edit-actions{width:100%}.lab-edit-actions button{flex:1}}
</style>
