<script setup lang="ts">
import {computed,ref,watch} from 'vue';
import StudioReadingIllustrations from './StudioReadingIllustrations.vue';
import {removeIllustratedParagraph,type ReadingIllustration} from './studio-reading-illustrations';
import StudioReadingAudit,{type ReadingAudit} from './StudioReadingAudit.vue';
import {reviewStudioCandidate,readingCandidateIssues,readingWordCount,removeReadingDistractor,type Candidate} from './studio-candidate';
import type {CreationLevel} from './studio-library';
const props=defineProps<{assetId:string;raw:string;level:CreationLevel;saved:boolean;disabled:boolean}>();
const emit=defineEmits<{updateRaw:[raw:string];busy:[value:boolean];dirty:[value:boolean]}>();
const form=ref<Candidate|null>(null),error=ref(''),notice=ref(''),busy=ref(false),confirmed=ref(false),published=ref<string|null>(null);
const audit=ref<ReadingAudit|null>(null);
type VisualPreflight={applicable:boolean;unverified?:boolean;notice:string;items:{slot:number;path:string;status:string;note:string;categories:string[]}[]};
const visualPreflight=ref<VisualPreflight|null>(null),visualError=ref('');
const visualLabels:Record<string,string>={passed:'已通过',pending:'待审核',stale:'待重新审核',revision:'待修订',unavailable:'图片或参考图不可用'};
const visualWarnings=computed(()=>!!visualPreflight.value?.applicable&&(!!visualPreflight.value.unverified||visualPreflight.value.items.some(i=>i.status!=='passed')));
const visualPassed=computed(()=>visualPreflight.value?.items.filter(i=>i.status==='passed').length??0);
const tabs=[{id:'body',label:'正文'},{id:'words',label:'词汇'},{id:'images',label:'配图'},{id:'questions',label:'理解题'},{id:'review',label:'质量审核'}] as const;
const activeTab=ref<(typeof tabs)[number]['id']>('body');
watch(()=>props.assetId,()=>{activeTab.value='body'});
const source= computed(()=>reviewStudioCandidate(props.raw,'reading',props.level));
const fingerprint=computed(()=>form.value?JSON.stringify(form.value):'');
const clean=computed(()=>reviewStudioCandidate(fingerprint.value,'reading',props.level));
const issues=computed(()=>[...clean.value.issues,...(clean.value.candidate?readingCandidateIssues(clean.value.candidate):[])]);
const synced=computed(()=>!!source.value.candidate&&fingerprint.value===JSON.stringify(source.value.candidate));
const formDirty=computed(()=>!!form.value&&!synced.value);
watch(formDirty,value=>emit('dirty',value),{immediate:true,flush:'sync'});
const locked=computed(()=>props.disabled||busy.value);
watch(()=>[props.assetId,props.raw,props.level],()=>{form.value=source.value.candidate?JSON.parse(JSON.stringify(source.value.candidate)):null;audit.value=null;visualPreflight.value=null;visualError.value='';confirmed.value=false;published.value=null;error.value='';notice.value='';},{immediate:true});
watch(fingerprint,()=>{audit.value=null;visualPreflight.value=null;visualError.value='';confirmed.value=false;published.value=null;},{flush:'sync'});
function initialize(){if(locked.value)return;if(props.raw.trim()&&!window.confirm('创建空白结构化阅读候选？原始模型回复保持不变。'))return;form.value={format:1,mode:'reading',level:props.level,title:'',paragraphs:['',''],vocabulary:[{text:'',meaning:''}],mainIdea:'',questions:[{prompt:'',options:['',''],answer:0,explanation:''},{prompt:'',options:['',''],answer:0,explanation:''}]}}
function apply(){if(locked.value||!form.value||issues.value.length)return;form.value=clean.value.candidate;emit('updateRaw',JSON.stringify(form.value));notice.value='已更新上方候选正文，请保存修订。'}
function updateIllustrations(images:ReadingIllustration[]){if(locked.value||!form.value)return;if(images.length)form.value.illustrations=images;else delete form.value.illustrations}
function removeParagraph(index:number){if(locked.value||!form.value?.paragraphs||form.value.paragraphs.length<=2)return;try{updateIllustrations(removeIllustratedParagraph(form.value.illustrations??[],index));form.value.paragraphs.splice(index,1);error.value=''}catch(e){error.value=e instanceof Error?e.message:'段落配图需核查'}}
function discardForm(){if(locked.value||!window.confirm('放弃未应用的字段修改？'))return;form.value=source.value.candidate?JSON.parse(JSON.stringify(source.value.candidate)):null}
async function run(path:'audit'|'publish'){
 if(locked.value||!props.saved||!synced.value||!clean.value.candidate||path==='publish'&&issues.value.length)return;
 if(path==='publish'&&(!confirmed.value||!audit.value||!window.confirm('将这份已保存阅读候选发布为独立阅读材料？原有文章和进度保留。')) )return;
 busy.value=true;emit('busy',true);error.value='';notice.value='';
 if(path==='audit'){audit.value=null;visualPreflight.value=null;visualError.value='';confirmed.value=false}
 const snapshot=JSON.stringify([props.assetId,props.raw,props.level]);
 const payload=JSON.stringify({assetId:props.assetId,raw:props.raw,level:props.level,confirmed:confirmed.value});
 async function checkVisual(){const r=await fetch('/api/cms/story/reading/visual-preflight',{method:'POST',headers:{'Content-Type':'application/json','X-Lingo-Local-Studio':'1'},body:payload});const v=await r.json();if(!r.ok||!Array.isArray(v.items)||typeof v.applicable!=='boolean')throw Error('视觉预检无法确认');return v as VisualPreflight}
 try{
  if(path==='publish'){try{visualPreflight.value=await checkVisual();visualError.value=''}catch(e){visualPreflight.value=null;visualError.value=e instanceof Error?e.message:'视觉预检失败'}if(snapshot!==JSON.stringify([props.assetId,props.raw,props.level]))return;if((visualWarnings.value||visualError.value)&&!window.confirm('视觉审核仍有待处理项或无法确认，是否继续人工确认出版？'))return}
  const response=await fetch('/api/cms/story/reading/'+path,{method:'POST',headers:{'Content-Type':'application/json','X-Lingo-Local-Studio':'1'},body:JSON.stringify({assetId:props.assetId,raw:props.raw,level:props.level,confirmed:confirmed.value})});
  const body=await response.json();if(!response.ok)throw Error(Array.isArray(body.message)?body.message.join('；'):body.message||'操作失败');
  if(snapshot!==JSON.stringify([props.assetId,props.raw,props.level]))return;
  if(path==='audit'){audit.value=body;confirmed.value=false;try{const v=await checkVisual();if(snapshot===JSON.stringify([props.assetId,props.raw,props.level]))visualPreflight.value=v}catch(e){if(snapshot===JSON.stringify([props.assetId,props.raw,props.level]))visualError.value=e instanceof Error?e.message:'视觉预检失败'}}
  else{published.value=body.documentId;notice.value=body.unchanged?'相同候选已发布，复用原阅读材料。':'已发布到阅读材料库。'}
 }catch(e){error.value=e instanceof Error?e.message:'操作失败'}finally{busy.value=false;emit('busy',false)}
}
</script>
<template>
<section class="structured-reading">
 <h3>结构化阅读编辑器</h3><p class="sub">分段编辑、目标词核对与理解题设置。应用字段后保存候选修订，再扫描及发布。</p>
 <template v-if="form">
  <nav class="reading-workspaces" aria-label="阅读编辑工作区"><button v-for="tab in tabs" :key="tab.id" type="button" class="quiet" :aria-pressed="activeTab===tab.id" @click="activeTab=tab.id">{{tab.label}}</button></nav>
  <div class="row workspace-summary"><span class="sub">{{readingWordCount(form)}} 词次 · {{form.vocabulary?.length??0}} 词汇 · {{form.illustrations?.length??0}} 配图 · {{form.questions.length}} 题</span><span class="sub" role="status">{{formDirty?'字段有未应用修改':saved?'候选已保存':'候选待保存'}}</span></div>
  <div v-show="activeTab==='body'">
  <label>英文标题<input v-model="form.title" maxlength="120" :disabled="locked"></label>
  <div class="row"><strong>正文段落</strong><span class="sub">{{readingWordCount(form)}} 词次</span><button type="button" class="quiet" :disabled="locked||form.paragraphs!.length>=12" @click="form.paragraphs!.push('')">添加段落</button></div>
  <div v-for="(_,i) in form.paragraphs" :key="i" class="edit-row"><label>段落 {{i+1}}<textarea v-model="form.paragraphs![i]" rows="4" maxlength="4000" :disabled="locked"></textarea></label><button type="button" class="quiet" :disabled="locked||form.paragraphs!.length<=2" @click="removeParagraph(i)">移除</button></div>
  <label>文章主旨<textarea v-model="form.mainIdea" rows="2" maxlength="1000" :disabled="locked"></textarea></label>
  </div>
  <div v-show="activeTab==='words'">
  <div class="row"><strong>目标词汇</strong><button type="button" class="quiet" :disabled="locked||form.vocabulary!.length>=20" @click="form.vocabulary!.push({text:'',meaning:''})">添加词汇</button></div>
  <div v-for="(v,i) in form.vocabulary" :key="i" class="word-row"><input v-model="v.text" aria-label="英文词汇" maxlength="200" :disabled="locked"><input v-model="v.meaning" aria-label="中文释义" maxlength="1000" :disabled="locked"><button type="button" class="quiet" :disabled="locked||form.vocabulary!.length<=1" @click="form.vocabulary!.splice(i,1)">移除</button></div>
  </div>
  <div v-show="activeTab==='images'">
  <StudioReadingIllustrations :key="assetId" :images="form.illustrations??[]" :paragraphs="form.paragraphs??[]" :title="form.title" :disabled="locked" @update="updateIllustrations"/>
  </div>
  <div v-show="activeTab==='questions'">
  <div class="row"><strong>理解题</strong><button type="button" class="quiet" :disabled="locked||form.questions.length>=12" @click="form.questions.push({prompt:'',options:['',''],answer:0,explanation:''})">添加题目</button></div>
  <article v-for="(q,i) in form.questions" :key="i" class="edit-row"><label>题目 {{i+1}}<input v-model="q.prompt" maxlength="1000" :disabled="locked"></label><div v-for="(_,j) in q.options" :key="j" class="word-row"><input v-model="q.options[j]" :aria-label="'选项 '+(j+1)" maxlength="500" :disabled="locked"><button type="button" class="quiet" :disabled="locked||q.options.length<=2||j===q.answer" @click="removeReadingDistractor(q,j)">移除选项</button></div><div class="row"><button type="button" class="quiet" :disabled="locked||q.options.length>=5" @click="q.options.push('')">添加选项</button><label>正确答案<select v-model.number="q.answer" :disabled="locked"><option v-for="(_,j) in q.options" :key="j" :value="j">{{j+1}}</option></select></label><button type="button" class="quiet" :disabled="locked||form.questions.length<=2" @click="form.questions.splice(i,1)">移除题目</button></div><label>解析<textarea v-model="q.explanation" rows="2" maxlength="2000" :disabled="locked"></textarea></label></article>
  </div>
  <div v-show="activeTab==='review'">
  <p v-for="issue in issues" :key="issue" class="sub">{{issue}}</p>
  <button type="button" class="quiet" :disabled="locked||!saved||!synced||!clean.candidate" @click="run('audit')">质量与难度扫描</button>
  <template v-if="audit"><StudioReadingAudit :audit="audit"/><section v-if="visualPreflight?.applicable||visualError" class="visual-preflight"><strong>出版前视觉预检</strong><p v-if="visualError" role="alert">{{visualError}}</p><template v-if="visualPreflight?.applicable"><p class="sub">{{visualPassed}} / {{visualPreflight.items.length}} 张配图人工审核通过 · {{visualPreflight.notice}}</p><div v-for="item in visualPreflight.items" :key="item.slot" class="edit-row"><strong>{{item.slot===0?'封面':'第 '+item.slot+' 段前'}} · {{visualLabels[item.status]??item.status}}</strong><p class="sub">{{item.path}}<span v-if="item.note"> · {{item.note}}</span></p></div><button v-if="visualWarnings" type="button" class="quiet" :disabled="locked" @click="activeTab='images'">查看候选配图</button></template></section><label class="review-check"><input v-model="confirmed" type="checkbox" :disabled="locked"> 已核对正文、目标等级、目标词、配图和正确答案</label><button type="button" :disabled="locked||!confirmed||!saved||!synced||!!issues.length" @click="run('publish')">发布为阅读材料</button></template>
  </div>
  <div class="row"><button type="button" :disabled="locked||synced||!!issues.length" @click="apply">应用字段到候选正文</button><button v-if="formDirty" type="button" class="quiet" :disabled="locked" @click="discardForm">放弃字段修改</button><button v-if="issues.length&&activeTab!=='review'" type="button" class="quiet" @click="activeTab='review'">查看 {{issues.length}} 项待修正问题</button></div>
  <p v-if="!saved||!synced" class="sub">先应用字段并保存候选修订。</p>

 </template>
 <template v-else><p class="sub">候选 JSON 尚未通过结构检查，可在上方修订原文或创建空白结构。</p><button type="button" class="quiet" :disabled="locked" @click="initialize">创建空白阅读结构</button></template>
 <p v-if="error" class="error" role="alert">{{error}}</p><p v-if="notice" class="sub" role="status">{{notice}}</p><RouterLink v-if="published" :to="{name:'reading',query:{document:published}}">打开已发布阅读材料 →</RouterLink>
</section>
</template>
<style scoped>
 .visual-preflight{border:1px solid #9994;border-radius:8px;padding:10px;margin:10px 0;overflow-wrap:anywhere}.structured-reading{border:1px solid #9994;border-radius:8px;padding:12px;margin-top:12px}.edit-row{border-top:1px solid #9994;padding:10px 0}.word-row{display:flex;gap:8px;margin:6px 0;align-items:center}.word-row input{flex:1;min-width:0}.word-row button{flex:none}.review-check{display:flex!important;gap:8px;align-items:center}.review-check input{width:auto!important}.structured-reading .row{flex-wrap:wrap}@media(max-width:600px){.word-row{flex-wrap:wrap}}
.reading-workspaces{display:flex;flex-wrap:wrap;gap:4px;border-bottom:1px solid #9994;padding-bottom:6px;margin:10px 0}.reading-workspaces button[aria-pressed="true"]{font-weight:600;border-bottom:2px solid currentColor}.workspace-summary{justify-content:space-between;margin-bottom:12px}</style>
