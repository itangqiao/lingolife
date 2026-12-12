<script setup lang="ts">
import {computed,ref,watch} from 'vue';
import StudioReadingIllustrations from './StudioReadingIllustrations.vue';
import { removeIllustratedParagraph } from '../model/illustrated-paragraphs';
import { type ReadingIllustration } from '../../../../shared/learning/reading/illustrations';
import StudioReadingAudit,{type ReadingAudit} from './StudioReadingAudit.vue';
import {reviewStudioCandidate,readingCandidateIssues,readingWordCount,removeReadingDistractor,type Candidate} from '../../model/studio-candidate';
import type {CreationLevel} from '../../catalog/model/studio-library';
const props=defineProps<{assetId:string;raw:string;level:CreationLevel;saved:boolean;disabled:boolean;focused?:boolean}>();
const emit=defineEmits<{updateRaw:[raw:string];saveRaw:[raw:string];busy:[value:boolean];dirty:[value:boolean]}>();
const form=ref<Candidate|null>(null),error=ref(''),notice=ref(''),busy=ref(false),confirmed=ref(false),published=ref<string|null>(null);
const audit=ref<ReadingAudit|null>(null);
type VisualPreflight={applicable:boolean;unverified?:boolean;notice:string;items:{slot:number;path:string;status:string;note:string;categories:string[]}[]};
const visualPreflight=ref<VisualPreflight|null>(null),visualError=ref('');
const visualLabels:Record<string,string>={passed:'已通过',pending:'待审核',stale:'待重新审核',revision:'待修订',unavailable:'图片或参考图不可用'};
const visualWarnings=computed(()=>!!visualPreflight.value?.applicable&&(!!visualPreflight.value.unverified||visualPreflight.value.items.some(i=>i.status!=='passed')));
const visualPassed=computed(()=>visualPreflight.value?.items.filter(i=>i.status==='passed').length??0);
const tabs=[{id:'body',label:'正文'},{id:'words',label:'词汇'},{id:'images',label:'配图'},{id:'questions',label:'理解题'},{id:'review',label:'质量审核'},{id:'settings',label:'内容设置'}] as const;
const visibleTabs=computed(()=>tabs.filter(tab=>tab.id!=='settings'||props.focused));
const activeTab=ref<(typeof tabs)[number]['id']>('body');
const articlePreview=ref(false);
const trailingIllustrations=computed(()=>{const current=form.value;return current?.illustrations?.filter(x=>x.paragraph===current.paragraphs?.length)??[]});
watch(()=>props.assetId,()=>{activeTab.value='body';articlePreview.value=false});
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
const canSave=computed(()=>!!form.value&&!synced.value&&!issues.value.length&&!locked.value);
defineExpose({canSave,saveRevision:()=>apply(true)});
function apply(save=false){if(locked.value||!form.value||issues.value.length||!clean.value.candidate)return;const raw=JSON.stringify(clean.value.candidate);if(save){emit('saveRaw',raw);return}form.value=clean.value.candidate;emit('updateRaw',raw);notice.value='已更新候选正文，请保存修订。'}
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
<section class="structured-reading" :class="{'focused-reading':focused}">
 <div v-if="!focused" class="reading-editor-heading"><h3>阅读编辑器</h3><span v-if="form" class="reading-save-state" role="status">{{formDirty?'未保存修改':saved?'已保存':'待保存'}}</span></div>
 <nav v-if="form||focused" class="reading-workspaces" aria-label="阅读编辑工作区"><button v-for="tab in visibleTabs" :key="tab.id" type="button" class="quiet" :aria-pressed="activeTab===tab.id" :disabled="!form&&tab.id!=='body'&&tab.id!=='settings'" @click="activeTab=tab.id">{{tab.label}}</button></nav>
 <template v-if="form">
  <div v-show="activeTab==='body'" class="article-workspace">
   <div class="article-toolbar"><span>{{readingWordCount(form)}} 词次 · {{form.paragraphs?.length??0}} 段</span><div class="row"><button type="button" class="quiet" :aria-pressed="!articlePreview" @click="articlePreview=false">编辑正文</button><button type="button" class="quiet" :aria-pressed="articlePreview" @click="articlePreview=true">正文预览</button></div></div>
   <article v-if="!articlePreview" class="article-canvas" aria-label="文章正文画布">
    <textarea v-model="form.title" class="article-title" aria-label="英文标题" placeholder="英文标题" rows="1" maxlength="120" :disabled="locked"></textarea>
    <div v-for="(_,i) in form.paragraphs" :key="i" class="article-block">
     <div v-for="image in (form.illustrations??[]).filter(x=>x.paragraph===i)" :key="image.paragraph" class="article-image-note"><button type="button" class="quiet" @click="activeTab='images'">配图 · {{image.alt}}</button></div>
     <textarea v-model="form.paragraphs![i]" class="article-paragraph" :aria-label="'段落 '+(i+1)" :placeholder="'段落 '+(i+1)" rows="3" maxlength="4000" :disabled="locked"></textarea>
     <button type="button" class="quiet article-remove" :aria-label="'移除段落 '+(i+1)" title="移除段落" :disabled="locked||form.paragraphs!.length<=2" @click="removeParagraph(i)">×</button>
    </div>
    <div v-for="image in trailingIllustrations" :key="image.paragraph" class="article-image-note"><button type="button" class="quiet" @click="activeTab='images'">配图 · {{image.alt}}</button></div>
    <button type="button" class="quiet article-add" :disabled="locked||form.paragraphs!.length>=12" @click="form.paragraphs!.push('')">＋ 添加段落</button>
    <label class="article-main-idea">文章主旨<textarea v-model="form.mainIdea" rows="2" maxlength="1000" :disabled="locked"></textarea></label>
   </article>
   <article v-else class="article-canvas article-preview" aria-label="文章正文预览" lang="en">
    <h1>{{form.title}}</h1>
    <template v-for="(paragraph,i) in form.paragraphs" :key="i"><figure v-for="image in (form.illustrations??[]).filter(x=>x.paragraph===i)" :key="image.paragraph"><img :src="image.src" :alt="image.alt"><figcaption v-if="image.caption">{{image.caption}}</figcaption></figure><p>{{paragraph}}</p></template>
    <figure v-for="image in trailingIllustrations" :key="image.paragraph"><img :src="image.src" :alt="image.alt"><figcaption v-if="image.caption">{{image.caption}}</figcaption></figure>
   </article>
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
  <div v-show="activeTab!=='settings'" class="row reading-actions"><button v-if="!focused" type="button" :disabled="locked||synced||!!issues.length" @click="apply(true)">保存阅读修订</button><button v-if="!focused" type="button" class="quiet" :disabled="locked||synced||!!issues.length" @click="apply()">仅应用字段</button><button v-if="formDirty" type="button" class="quiet" :disabled="locked" @click="discardForm">放弃字段修改</button><button v-if="issues.length&&activeTab!=='review'" type="button" class="quiet" @click="activeTab='review'">查看 {{issues.length}} 项待修正问题</button></div>
  <p v-if="!saved&&!formDirty" class="sub">候选尚未保存，请保存修订后审核发布。</p>

 </template>
 <template v-else><div v-show="activeTab!=='settings'"><p class="sub">候选 JSON 尚未通过结构检查，可在{{focused?'内容设置':'上方'}}修订原文或创建空白结构。</p><button v-if="focused" type="button" class="quiet" @click="activeTab='settings'">打开内容设置</button><button type="button" class="quiet" :disabled="locked" @click="initialize">创建空白阅读结构</button></div></template>
 <div v-if="focused" v-show="activeTab==='settings'" class="reading-settings"><slot name="settings"/></div>
 <p v-if="error" class="error" role="alert">{{error}}</p><p v-if="notice" class="sub" role="status">{{notice}}</p><RouterLink v-if="published" :to="{name:'reading',query:{document:published}}">打开已发布阅读材料 →</RouterLink>
</section>
</template>
<style scoped>
 .visual-preflight{border:1px solid #9994;border-radius:8px;padding:10px;margin:10px 0;overflow-wrap:anywhere}.structured-reading{border:1px solid #9994;border-radius:8px;padding:12px;margin-top:12px}.edit-row{border-top:1px solid #9994;padding:10px 0}.word-row{display:flex;gap:8px;margin:6px 0;align-items:center}.word-row input{flex:1;min-width:0}.word-row button{flex:none}.review-check{display:flex!important;gap:8px;align-items:center}.review-check input{width:auto!important}.structured-reading .row{flex-wrap:wrap}@media(max-width:600px){.word-row{flex-wrap:wrap}}
.reading-workspaces{display:flex;flex-wrap:wrap;gap:4px;border-bottom:1px solid #9994;padding-bottom:6px;margin:10px 0}.reading-workspaces button[aria-pressed="true"]{font-weight:600;border-bottom:2px solid currentColor}.workspace-summary{justify-content:space-between;margin-bottom:12px}.reading-editor-heading{display:flex;align-items:center;justify-content:space-between;gap:12px}.reading-editor-heading h3{margin:0;font-size:16px}.reading-save-state{font-size:13px;color:#636b77}.structured-reading{min-width:0;border:0;padding:0;margin-top:12px}.reading-workspaces{gap:12px;margin:8px 0;border-color:#e2e5e9;padding:0}.reading-workspaces button{border:0;border-bottom:2px solid transparent;background:transparent;border-radius:0;padding:8px 2px;font-size:14px}.reading-workspaces button[aria-pressed=true]{color:#4358c4;border-bottom-color:#4358c4}.article-workspace{min-width:0}.article-toolbar{display:flex;justify-content:space-between;align-items:center;gap:8px;flex-wrap:wrap;color:#636b77;font-size:13px;padding:4px 0 10px}.article-toolbar button{font-size:13px;padding:4px 9px;min-height:30px}.article-toolbar button[aria-pressed=true]{background:#eef0fb;color:#4358c4}.article-canvas{width:100%;max-width:760px;box-sizing:border-box;margin:0 auto;padding:24px 28px;border:1px solid #e2e5e9;border-radius:6px;background:white;color:#252a34}.article-canvas .article-title,.article-canvas .article-paragraph{width:100%;box-sizing:border-box;display:block;border:1px solid transparent;border-radius:4px;background:transparent;box-shadow:none;padding:6px 4px;field-sizing:content;resize:vertical;overflow-wrap:anywhere}.article-canvas .article-title{font-size:30px;font-weight:650;line-height:1.25;min-height:52px;margin:0 0 18px}.article-canvas .article-paragraph{font-size:17px;line-height:1.8;min-height:68px;white-space:pre-wrap}.article-canvas .article-title:focus,.article-canvas .article-paragraph:focus{border-color:#aab5e7;outline:1px solid #aab5e7}.article-block{position:relative;margin:0 0 8px;padding-right:28px}.article-remove{position:absolute;right:0;bottom:4px;padding:1px 6px;min-height:26px;background:transparent;font-size:18px;opacity:.55}.article-remove:hover,.article-remove:focus-visible{opacity:1}.article-image-note button{max-width:100%;white-space:normal;text-align:left;font-size:12px}.article-add{margin:6px 0 18px;font-size:13px}.article-main-idea{border-top:1px solid #e2e5e9;padding-top:12px;font-size:13px}.article-main-idea textarea{width:100%;font-size:14px;box-sizing:border-box}.article-preview h1{margin:0 0 24px;font-size:30px;line-height:1.25;overflow-wrap:anywhere}.article-preview p{font-size:17px;line-height:1.8;white-space:pre-wrap;overflow-wrap:anywhere;margin:0 0 18px}.article-preview figure{margin:0 0 20px}.article-preview img{display:block;max-width:100%;height:auto;border-radius:4px}.article-preview figcaption{font-size:13px;color:#636b77;margin-top:4px}.reading-actions{margin:12px 0;justify-content:flex-end;flex-wrap:wrap}@media(max-width:600px){.article-canvas{padding:16px 12px}.article-canvas .article-title,.article-preview h1{font-size:24px}.article-canvas .article-paragraph,.article-preview p{font-size:16px}.article-block{padding-right:24px}}
.focused-reading{margin-top:0}.focused-reading .reading-workspaces{position:sticky;top:0;max-width:760px;margin:0 auto 12px;padding:0;background:#fff;z-index:1}.focused-reading .article-toolbar,.focused-reading .reading-actions{max-width:760px;margin-left:auto;margin-right:auto}.focused-reading .article-canvas{border-color:transparent;padding-top:12px}.focused-reading .article-canvas .article-title{font-size:32px}.focused-reading .article-canvas .article-paragraph{min-height:58px}.focused-reading .reading-settings{padding:8px 0}@media(max-width:600px){.focused-reading .reading-workspaces{gap:8px}.focused-reading .reading-workspaces button{font-size:13px}.focused-reading .article-canvas .article-title{font-size:24px}.focused-reading .article-canvas{padding-left:0;padding-right:0}}
</style>
