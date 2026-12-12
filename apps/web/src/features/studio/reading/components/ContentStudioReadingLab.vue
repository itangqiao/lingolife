<script setup lang="ts">
import {computed,onMounted,ref,watch} from 'vue';
import StudioIndependentBatchImport from './StudioIndependentBatchImport.vue';
type Question={id:string;focus:string;quote:string;prompt:string;options:[string,string,string];correct:0|1|2;explanation:string};
type Passage={id:string;level:string;title:string;zh:string;paragraphs:string[];questions:Question[];source:string;theme:string};
type Envelope={format:1;passageJson:string;digest:string};
type Source={id:string;level:string;title:string;digest:string;paragraphs:number;questions:number;words:number;historySessions:number;publishedVersions:number;alreadyPublished:boolean;draftId:string|null;draftVersion:number|null};
type ImportPreview={id:string;level:string;title:string;digest:string;historySessions:number;matchingHistory:number;otherHistoricalVersions:number;publishedVersions:number;alreadyPublished:boolean;draftId:string|null;draftVersion:number|null;ready:boolean};
type Review={status:'pending'|'in_review'|'changes_requested'|'approved';priority:'low'|'normal'|'high';tags:string[];checks:string[];note:string;version:number};
const emit=defineEmits<{busy:[value:boolean];dirty:[value:boolean]}>();
const sources=ref<Source[]>([]),selected=ref(''),draftId=ref(''),draftVersion=ref(0),envelope=ref<Envelope|null>(null),passage=ref<Passage|null>(null),review=ref<Review|null>(null),reviewedVersion=ref<number|null>(null),importPreview=ref<ImportPreview|null>(null);
const search=ref(''),level=ref(''),busy=ref(false),error=ref(''),notice=ref(''),confirmed=ref(false);
const filtered=computed(()=>sources.value.filter(x=>(!level.value||x.level===level.value)&&[x.id,x.title].join(' ').toLowerCase().includes(search.value.trim().toLowerCase())));
const checks=[{id:'language',label:'语言自然与表达正确'},{id:'level',label:'目标等级与学习价值'},{id:'accuracy',label:'内容准确与语境依据'},{id:'answers',label:'答案与解析正确'}];
const dirty=ref(false),reviewDirty=ref(false),batchOpen=ref(false),batchDirty=ref(false),batchBusy=ref(false);
watch(()=>dirty.value||reviewDirty.value||batchDirty.value,value=>emit('dirty',value),{immediate:true,flush:'sync'});
watch(()=>busy.value||batchBusy.value,value=>emit('busy',value),{flush:'sync'});
const locked=computed(()=>busy.value||batchBusy.value);
function closeBatch(){if(batchBusy.value||(batchDirty.value&&!window.confirm('放弃当前尚未导入的批次？')))return;batchOpen.value=false;batchDirty.value=false}
const independent=computed(()=>selected.value.startsWith('cms:'));
async function request<T>(path:string,body?:unknown):Promise<T>{
 const r=await fetch('/api/cms/story/reading/lab'+path,{method:body===undefined?'GET':'POST',headers:{'Content-Type':'application/json','X-Lingo-Local-Studio':'1'},...(body===undefined?{}:{body:JSON.stringify(body)})});
 const data=await r.json().catch(()=>null);if(!r.ok)throw Error(Array.isArray(data?.message)?data.message.join('；'):data?.message||'阅读内容请求失败');return data as T;
}
async function run(fn:()=>Promise<void>){if(busy.value)return;busy.value=true;error.value='';notice.value='';try{await fn()}catch(e){error.value=e instanceof Error?e.message:'操作失败'}finally{busy.value=false}}
async function refresh(){const r=await request<{items:Source[]}>('/sources');sources.value=r.items}
function setPassage(next:Passage){passage.value=JSON.parse(JSON.stringify(next));dirty.value=false}
async function open(id:string){
 if((dirty.value||reviewDirty.value)&&!window.confirm('放弃尚未保存的编辑或审核意见？'))return;
 selected.value=id;draftId.value='';draftVersion.value=0;review.value=null;reviewedVersion.value=null;reviewDirty.value=false;envelope.value=null;passage.value=null;confirmed.value=false;importPreview.value=null;dirty.value=false;
 await run(async()=>{
  const source=await request<{envelope:Envelope}>('/sources/'+encodeURIComponent(id));
  const item=sources.value.find(x=>x.id===id);
  if(item?.draftId){
   const draft=await request<{draftId:string;version:number;envelope:Envelope}>('/drafts/'+encodeURIComponent(item.draftId));
   draftId.value=draft.draftId;draftVersion.value=draft.version;envelope.value=draft.envelope;setPassage(JSON.parse(draft.envelope.passageJson));
   const r=await request<{review:Review;reviewedVersion:number|null}>('/drafts/'+encodeURIComponent(draftId.value)+'/review');review.value=r.review;reviewedVersion.value=r.reviewedVersion;reviewDirty.value=false;
  }else{envelope.value=source.envelope;setPassage(JSON.parse(source.envelope.passageJson))}
 });
}
function createMaterial(){
 if(busy.value||((dirty.value||reviewDirty.value)&&!window.confirm('放弃尚未保存的编辑或审核意见？')))return;
 const id='cms:'+crypto.randomUUID();selected.value=id;draftId.value='';draftVersion.value=0;review.value=null;reviewedVersion.value=null;reviewDirty.value=false;confirmed.value=false;importPreview.value=null;envelope.value=null;error.value='';notice.value='';
 passage.value={id,level:'A2',title:'',zh:'',paragraphs:[''],questions:[{id:id+':q:'+crypto.randomUUID(),focus:'detail',quote:'',prompt:'',options:['','',''],correct:0,explanation:''}],source:'LingoLife 自制教材',theme:''};dirty.value=true;
}
async function previewSelected(){
 if(!selected.value||independent.value)return;
 await run(async()=>{
  const result=await request<{items:ImportPreview[]}>('/import-preview',{ids:[selected.value]});
  importPreview.value=result.items[0]??null;
 });
}
function addQuestion(){
 if(!passage.value||passage.value.questions.length>=100)return;
 passage.value.questions.push({id:passage.value.id+':q:'+crypto.randomUUID(),focus:'main-idea',quote:'',prompt:'',options:['','',''],correct:0,explanation:''});
 dirty.value=true;reviewDirty.value=false;
}
function removeQuestion(index:number){
 if(!passage.value||passage.value.questions.length<=1)return;
 if(!window.confirm('删除这道理解题？'))return;
 passage.value.questions.splice(index,1);dirty.value=true;reviewDirty.value=false;
}
async function makeEnvelope():Promise<Envelope>{
 if(!passage.value)throw Error('请先选择文章');
 const p=passage.value;
 const json=JSON.stringify({id:p.id,level:p.level,title:p.title,zh:p.zh,paragraphs:p.paragraphs,questions:p.questions,source:p.source,theme:p.theme});
 const digest=Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256',new TextEncoder().encode(json)))).map(x=>x.toString(16).padStart(2,'0')).join('');
 return {format:1,passageJson:json,digest};
}
async function save(){
 if(!passage.value||!dirty.value)return;
 await run(async()=>{
  const next=await makeEnvelope();
  const saved=await request<{draftId:string;version:number}>('/drafts',{assetId:passage.value!.id,envelope:next,...(draftId.value?{draftId:draftId.value,expectedVersion:draftVersion.value}:{})});
  draftId.value=saved.draftId;draftVersion.value=saved.version;envelope.value=next;dirty.value=false;review.value=null;reviewedVersion.value=null;reviewDirty.value=false;notice.value='草稿已保存为 V'+saved.version+'；需要重新审核。';
  await refresh();await loadReview();
 });
}
async function loadReview(){
 if(!draftId.value)return;
 const r=await request<{review:Review;reviewedVersion:number|null}>('/drafts/'+encodeURIComponent(draftId.value)+'/review');review.value=r.review;reviewedVersion.value=r.reviewedVersion;
}
async function submitReview(status:'in_review'|'approved'|'changes_requested'){
 if(dirty.value)return;
 if(!draftId.value||!review.value)return;
 if(status==='approved'&&checks.some(c=>!review.value!.checks.includes(c.id))){error.value='批准前请完成全部四项检查';return}
 if(status==='changes_requested'&&!review.value.note.trim()){error.value='请填写修订意见';return}
 await run(async()=>{
  const next={...review.value!,status,checks:status==='in_review'?[]:review.value!.checks};
  await request('/drafts/'+encodeURIComponent(draftId.value)+'/review',{expectedVersion:review.value!.version,expectedDraftVersion:draftVersion.value,review:next});
  await loadReview();reviewDirty.value=false;notice.value=status==='approved'?'审核已批准，当前草稿版本已锁定审核记录。':'审核状态已更新。';
 });
}
watch(dirty,value=>{if(value)confirmed.value=false},{flush:'sync'});
async function publish(){
 if(dirty.value||reviewDirty.value)return;
 if(!draftId.value||!review.value||review.value.status!=='approved'||reviewedVersion.value!==draftVersion.value||!confirmed.value)return;
 if(!window.confirm('确认发布当前已审核版本？新版本会进入学习目录，历史版本及学习记录保持不变。'))return;
 await run(async()=>{const r=await request<{digest:string;unchanged?:boolean}>('/drafts/'+encodeURIComponent(draftId.value)+'/publish',{expectedVersion:draftVersion.value,confirmed:true});notice.value=r.unchanged?'该版本已发布。':'发布成功，学习端将读取新版本。';confirmed.value=false;await refresh();draftId.value='';draftVersion.value=0;review.value=null;reviewedVersion.value=null;const current=await request<{envelope:Envelope}>('/sources/'+encodeURIComponent(selected.value));envelope.value=current.envelope;setPassage(JSON.parse(current.envelope.passageJson))});
}
function updateQuestion(index:number,key:keyof Question,value:unknown){if(!passage.value)return;(passage.value.questions[index] as unknown as Record<string,unknown>)[key]=value;dirty.value=true}
function updateParagraph(index:number,value:string){if(!passage.value)return;passage.value.paragraphs[index]=value;dirty.value=true}
function addParagraph(){if(!passage.value||passage.value.paragraphs.length>=30)return;passage.value.paragraphs.push('');dirty.value=true}
function removeParagraph(index:number){if(!passage.value||passage.value.paragraphs.length<=1)return;passage.value.paragraphs.splice(index,1);dirty.value=true}
onMounted(()=>void run(refresh));
</script>
<template>
<section class="panel lab-workspace">
 <header class="section-title" :class="{'lab-batch-header':batchOpen}"><div><h2>固定分级阅读</h2><p class="sub">原始材料 → 导入预演 → 草稿 → 四项审核 → 发布。学习历史按文章 ID 与 Digest 固定版本。</p></div><div v-if="batchOpen" class="row"><button class="quiet" type="button" :disabled="locked" @click="closeBatch">返回教材列表</button></div><div v-else class="row"><button type="button" :disabled="locked" @click="createMaterial">新建教材</button><button type="button" class="quiet" :disabled="locked||dirty||reviewDirty" @click="batchOpen=true">批量导入</button><button type="button" class="quiet" :disabled="locked||!selected||independent" @click="previewSelected">导入预演</button><button type="button" class="quiet" :disabled="locked" @click="run(refresh)">刷新</button></div></header>
 <p v-if="error" class="studio-feedback studio-feedback-error" role="alert">{{error}}</p><p v-if="notice" class="studio-feedback" role="status">{{notice}}</p>
 <StudioIndependentBatchImport v-if="batchOpen" @busy="batchBusy=$event" @dirty="batchDirty=$event" @imported="run(refresh)"/>
 <div v-else class="lab-layout">
  <aside class="lab-index"><div class="row"><input v-model="search" placeholder="搜索文章" aria-label="搜索固定阅读文章" :disabled="locked"><select v-model="level" aria-label="阅读等级" :disabled="locked"><option value="">全部等级</option><option v-for="x in ['A1','A2','B1','B2','C1','C2']" :key="x">{{x}}</option></select></div><p class="sub">{{filtered.length}} / {{sources.length}} 篇</p>
   <button v-for="item in filtered" :key="item.id" type="button" class="quiet lab-source" :class="{selected:selected===item.id}" :disabled="locked" @click="open(item.id)"><strong>{{item.title}}</strong><span>{{item.level}} · {{item.words}} 词 · {{item.questions}} 题</span><small>{{item.draftId?'草稿 V'+item.draftVersion:'无草稿'}} · {{item.publishedVersions}} 个发布版本 · {{item.historySessions}} 次历史训练</small></button>
  </aside>
  <article v-if="passage" class="lab-editor">
   <section v-if="importPreview" class="lab-preflight"><div class="row"><strong>导入预演 · {{importPreview.id}}</strong><button type="button" class="quiet" @click="importPreview=null">关闭</button></div><div class="lab-preflight-grid"><span>历史训练 <b>{{importPreview.historySessions}}</b></span><span>匹配当前版本 <b>{{importPreview.matchingHistory}}</b></span><span>其他历史版本 <b>{{importPreview.otherHistoricalVersions}}</b></span><span>已发布版本 <b>{{importPreview.publishedVersions}}</b></span></div><p>{{importPreview.alreadyPublished?'当前源版本已发布。':importPreview.draftId?'已有草稿 V'+importPreview.draftVersion+'，可继续编辑。':'当前源版本尚未发布，可建立草稿。'}} 预演仅读取文章身份与聚合计数，不读取答案、查词或个人学习数据。</p></section>
   <div class="lab-toolbar"><div><strong>{{passage.title}}</strong><p class="sub">{{passage.id}} · {{passage.level}} · {{draftId?'草稿 V'+draftVersion:'来源内容'}} · {{dirty?'未保存修改':'已保存'}}</p></div><div class="row"><button type="button" :disabled="locked||!dirty" @click="save">{{draftId?'保存修订':'保存草稿'}}</button></div></div>
   <label>英文标题<input v-model="passage.title" maxlength="240" :disabled="locked" @input="dirty=true"></label><label v-if="independent">教材等级<select v-model="passage.level" :disabled="locked" @change="dirty=true"><option v-for="x in ['A1','A2','B1','B2','C1','C2']" :key="x">{{x}}</option></select></label>
   <div class="fields"><label>中文标题<input v-model="passage.zh" maxlength="500" :disabled="locked" @input="dirty=true"></label><label>主题<input v-model="passage.theme" maxlength="160" :disabled="locked" @input="dirty=true"></label><label class="wide">内容来源<input v-model="passage.source" maxlength="500" :disabled="locked" @input="dirty=true"></label></div>
   <label>正文</label><div v-for="(p,i) in passage.paragraphs" :key="i" class="lab-paragraph"><span>{{i+1}}</span><textarea :value="p" rows="4" maxlength="20000" :disabled="locked" @input="updateParagraph(i,($event.target as HTMLTextAreaElement).value)"/><button class="quiet" type="button" :disabled="locked||passage.paragraphs.length<=1" @click="removeParagraph(i)">移除</button></div>
   <button type="button" class="quiet" :disabled="locked||passage.paragraphs.length>=30" @click="addParagraph">＋ 添加段落</button>
   <div class="section-title"><h3>理解题</h3><button type="button" class="quiet" :disabled="locked||passage.questions.length>=100" @click="addQuestion">＋ 新增题目</button></div><article v-for="(q,i) in passage.questions" :key="q.id" class="lab-question"><div class="row"><strong>{{i+1}} · {{q.id}}</strong><button type="button" class="quiet" :disabled="locked||passage.questions.length<=1" aria-label="删除题目" @click="removeQuestion(i)">删除</button></div><label>考查维度<input :value="q.focus" maxlength="120" :disabled="locked" @input="updateQuestion(i,'focus',($event.target as HTMLInputElement).value)"></label><label>原文引用<textarea :value="q.quote" rows="2" maxlength="2000" :disabled="locked" @input="updateQuestion(i,'quote',($event.target as HTMLTextAreaElement).value)"/></label><label>题干<input :value="q.prompt" maxlength="1000" :disabled="locked" @input="updateQuestion(i,'prompt',($event.target as HTMLInputElement).value)"></label><div class="fields"><label v-for="(option,j) in q.options" :key="j">选项 {{j+1}}<input :value="option" maxlength="500" :disabled="locked" @input="updateQuestion(i,'options',passage!.questions[i].options.map((v,k)=>k===j?($event.target as HTMLInputElement).value:v))"></label></div><label>正确答案<select :value="q.correct" :disabled="locked" @change="updateQuestion(i,'correct',Number(($event.target as HTMLSelectElement).value))"><option :value="0">选项 1</option><option :value="1">选项 2</option><option :value="2">选项 3</option></select></label><label>解析<textarea :value="q.explanation" rows="2" maxlength="2000" :disabled="locked" @input="updateQuestion(i,'explanation',($event.target as HTMLTextAreaElement).value)"/></label></article>
   <section v-if="draftId" class="lab-review"><div class="section-title"><h3>审核与发布</h3><button class="quiet" type="button" :disabled="locked" @click="run(loadReview)">刷新审核</button></div>
    <p class="sub">审核状态：{{review?.status||'待审核'}} · 审核版本 {{review?.version??0}} · 内容版本 V{{draftVersion}} · 已审核版本 {{reviewedVersion??'—'}}</p>
    <div class="lab-checks"><label v-for="check in checks" :key="check.id"><input type="checkbox" :checked="review?.checks.includes(check.id)||false" :disabled="locked||dirty||(review?.status==='approved'&&reviewedVersion===draftVersion)" @change="()=>{if(!review)return;review.checks=review.checks.includes(check.id)?review.checks.filter(x=>x!==check.id):[...review.checks,check.id],reviewDirty=true}">{{check.label}}</label></div>
    <label>审核意见<textarea  :value="review?.note||''" @input="review&&(review.note=($event.target as HTMLTextAreaElement).value,reviewDirty=true)" rows="2" maxlength="2000" :disabled="locked||dirty||(review?.status==='approved'&&reviewedVersion===draftVersion)"/></label>
    <div class="row"><button class="quiet" type="button" :disabled="locked||dirty||!review||(review.status==='approved'&&reviewedVersion===draftVersion)" @click="submitReview('in_review')">进入审核</button><button class="quiet" type="button" :disabled="locked||dirty||!review||review.status!=='in_review'||review.checks.length!==4" @click="submitReview('approved')">批准当前版本</button><button class="quiet" type="button" :disabled="locked||dirty||!review||review.status!=='in_review'||!review.note.trim()" @click="submitReview('changes_requested')">退回修订</button></div>
    <label class="confirm-publish"><input v-model="confirmed" type="checkbox" :disabled="locked||dirty||reviewDirty||review?.status!=='approved'||reviewedVersion!==draftVersion">确认发布此版本</label><button type="button" :disabled="locked||dirty||reviewDirty||!confirmed||review?.status!=='approved'||reviewedVersion!==draftVersion" @click="publish">发布到学习目录</button>
   </section>
  </article>
  <p v-else class="sub lab-empty">选择现有文章或新建教材。独立教材审核发布后进入普通分级阅读训练。</p>
 </div>
</section>
</template>
<style scoped>
.lab-workspace{min-width:0}.lab-batch-header{flex-wrap:wrap;align-items:flex-start}.lab-batch-header>div:first-child{min-width:0;flex:1 1 250px}.lab-batch-header>.row{flex:0 0 auto}.lab-batch-header>.row button{white-space:nowrap}.lab-preflight{padding:10px;margin:10px 0;background:#f7f8fa;border:1px solid #e5e8ef;border-radius:4px}.lab-preflight .row{display:flex;justify-content:space-between;align-items:center}.lab-preflight-grid{display:grid;grid-template-columns:repeat(4,minmax(0,1fr));gap:8px;margin:8px 0}.lab-preflight-grid span{font-size:12px;color:#687386}.lab-preflight-grid b{display:block;font-size:16px;color:#202734}.lab-preflight p{margin:6px 0 0;font-size:12px;color:#687386}.lab-layout{display:grid;grid-template-columns:minmax(220px,300px) minmax(0,1fr);gap:18px}.lab-index{min-width:0;max-height:72vh;overflow:auto;border-right:1px solid #e5e8ef;padding-right:12px}.lab-index .row{align-items:center;gap:6px}.lab-index .row input{min-width:0;flex:1}.lab-index .row select{width:90px}.lab-source{display:grid;gap:4px;width:100%;text-align:left;white-space:normal;padding:9px;border-bottom:1px solid #e5e8ef;border-radius:4px}.lab-source strong{font-size:14px}.lab-source span{font-size:12px}.lab-source small{font-size:11px;color:#687386}.lab-source.selected{background:#eef0ff;color:#354bb4}.lab-editor{min-width:0}.lab-toolbar{display:flex;justify-content:space-between;gap:12px;align-items:center;border-bottom:1px solid #e5e8ef;padding-bottom:10px}.lab-editor label{display:grid;gap:5px;margin:10px 0;font-size:13px}.lab-editor input,.lab-editor textarea,.lab-editor select{box-sizing:border-box;width:100%;min-width:0}.lab-editor .fields{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:8px}.lab-paragraph{display:grid;grid-template-columns:24px minmax(0,1fr) auto;gap:8px;align-items:start;margin:8px 0}.lab-paragraph span{padding-top:9px;color:#687386}.lab-question{border-top:1px solid #e5e8ef;padding:10px 0}.lab-preflight{padding:10px;margin:10px 0;background:#f7f8fa;border:1px solid #e5e8ef;border-radius:4px}.lab-preflight .row{display:flex;justify-content:space-between;align-items:center}.lab-preflight-grid{display:grid;grid-template-columns:repeat(4,minmax(0,1fr));gap:8px;margin:8px 0}.lab-preflight-grid span{font-size:12px;color:#687386}.lab-preflight-grid b{display:block;font-size:16px;color:#202734}.lab-preflight p{margin:6px 0 0;font-size:12px;color:#687386}.lab-review{border-top:1px solid #d8dde6;margin-top:18px;padding-top:10px}.lab-checks{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:8px}.lab-checks label,.confirm-publish{display:flex!important;align-items:center;gap:8px}.lab-checks input,.confirm-publish input{width:auto;flex:none}.lab-empty{padding:24px}@media(max-width:850px){.lab-preflight-grid{grid-template-columns:repeat(2,minmax(0,1fr))}.lab-layout{grid-template-columns:1fr}.lab-index{max-height:280px;border-right:0;border-bottom:1px solid #e5e8ef;padding:0 0 10px}.lab-editor .fields,.lab-checks{grid-template-columns:1fr}.lab-toolbar{align-items:flex-start;flex-direction:column}}
</style>
