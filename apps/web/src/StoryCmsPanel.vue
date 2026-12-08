<script setup lang="ts">
import { computed, onMounted, onUnmounted, ref } from 'vue';
import StoryIllustration from './StoryIllustration.vue';
type Level='A2'|'B1'|'B2';
type Revision={id:string;version:number;title:string;zh:string;words:number;createdAt:string;publishedAt:string|null};
type Identity={id:string;level:Level;index:number;volume:number;latest:Revision|null;published:Revision|null;revisionCount:number};
type Asset={key:string;kind:string;locator:string};
type Season={level:Level;title:string;summary:string;art:string;volumes:{id:number;title:string}[]};
type Catalog={seasons:Season[];assets:Asset[];chapters:Identity[]};
type Evidence={level:'A1'|Level;sense:string;source:string};
type Target={text:string;meaning:string;kind:'new'|'review';forms?:string[];evidence?:Evidence|null};
type Chapter={id:string;level:Level;index:number;volume:number;title:string;zh:string;topic:string;scenes:{art:string;caption:string;paragraphs:string[]}[];targets:Target[];question:string;options:string[];correct:number;prompt:string;reference:string;choices:{label:string;effect:string;nextOpening:string}[];recalls:{from:number;choices:string[]}[]};
type Detail={chapter:Chapter;selected:{id:string;version:number;publishedAt:string|null};latestId:string|null;revisions:Revision[]};
type Bundle={format:1;seasons:Season[];assets:Asset[];chapters:Chapter[]};
type Dictionary={normalized:string;text:string;forms:string[];senses:{id:string;meaning:string;cefr:string|null;evidence:string|null;source:string|null;_count:{targets:number}}[]};
const token=ref(''),connected=ref(false),busy=ref(false),error=ref(''),message=ref(''),catalog=ref<Catalog|null>(null),detail=ref<Detail|null>(null),chapter=ref<Chapter|null>(null),snapshot=ref(''),level=ref<Level>('A2'),search=ref(''),tab=ref<'edit'|'preview'|'dictionary'|'assets'|'import'>('edit'),importText=ref(''),dictionary=ref<Dictionary[]>([]),dictSearch=ref('');
const aiProvider=ref<'codex'|'api'>('codex'),aiTheme=ref(''),aiPersonalize=ref(false),aiReport=ref<{words:number;targets:number;reviews:number;sourceChecked:number;candidateCount:number;previousChapters:number;personalized:boolean;coverage:{recordedPercent:number;recognizedPercent:number;newPercent:number;unassessedPercent:number}|null;notice:string}|null>(null),aiGenerating=ref(false);
function generateChapter(){
 if(!allowLeave())return;
 if(!window.confirm('将使用所选模型生成原创章节。会发送近期剧情和候选词汇；勾选个性化时还会使用个人词库与学习记录计算候选词优先级。生成会消耗模型额度，结果仅供审核。继续？'))return;
 void run(async()=>{
  aiGenerating.value=true;aiReport.value=null;
  try{
   const result=await api<{chapter:Chapter;expectedLatest:null;report:NonNullable<typeof aiReport.value>}>('/generate',{level:level.value,provider:aiProvider.value,theme:aiTheme.value,personalize:aiPersonalize.value});
   const c=result.chapter;
   chapter.value=c;detail.value={chapter:c,selected:{id:'',version:0,publishedAt:null},latestId:result.expectedLatest,revisions:[]};snapshot.value='';aiReport.value=result.report;tab.value='edit';message.value='生成完成，尚未写入数据库。请预览并审核，再保存为草稿。';
  }finally{aiGenerating.value=false}
 });
}
const dirty=computed(()=>!!chapter.value&&JSON.stringify(chapter.value)!==snapshot.value);
const visible=computed(()=>catalog.value?.chapters.filter(c=>c.level===level.value&&[c.id,c.latest?.title,c.latest?.zh].join(' ').toLowerCase().includes(search.value.toLowerCase()))||[]);
const words=computed(()=>chapter.value?.scenes.flatMap(s=>s.paragraphs).join(' ').match(/[A-Za-z]+(?:['’-][A-Za-z]+)*/g)?.length??0);
const limits={A2:[250,450,5,8],B1:[450,750,8,12],B2:[750,1200,10,15]};
const metrics=computed(()=>({chapters:catalog.value?.chapters.length??0,published:catalog.value?.chapters.filter(c=>c.published).length??0,drafts:catalog.value?.chapters.filter(c=>c.latest&&!c.latest.publishedAt).length??0}));
const isNew=computed(()=>detail.value?.latestId===null);
const canPublish=computed(()=>!!detail.value&&!isNew.value&&!dirty.value&&detail.value.selected.id===detail.value.latestId&&!detail.value.selected.publishedAt);
function allowLeave(){return !busy.value&&(!dirty.value||window.confirm('放弃尚未保存的编辑？'))}
defineExpose({allowLeave});
function beforeUnload(e:BeforeUnloadEvent){if(dirty.value||busy.value){e.preventDefault();e.returnValue=''}}
async function api<T>(path:string,body?:unknown):Promise<T>{
 const r=await fetch('/api/cms/story'+path,{method:body===undefined?'GET':'POST',headers:{'Content-Type':'application/json','X-Lingo-Cms-Token':token.value},...(body===undefined?{}:{body:JSON.stringify(body)})});
 let data;try{data=await r.json()}catch{throw Error('内容服务不可用')}
 if(r.status===403){connected.value=false;token.value='';catalog.value=null;chapter.value=null;detail.value=null;dictionary.value=[]}
 if(!r.ok)throw Error(Array.isArray(data.message)?data.message.join('；'):data.message||'操作失败');
 return data;
}
async function run(fn:()=>Promise<void>){if(busy.value)return;busy.value=true;error.value='';message.value='';try{await fn()}catch(e){error.value=e instanceof Error?e.message:'操作失败'}finally{busy.value=false}}
async function refresh(){catalog.value=await api<Catalog>('')}
function connect(){void run(async()=>{await refresh();connected.value=true;tab.value='edit'})}
function disconnect(){if(!allowLeave())return;aiReport.value=null;token.value='';connected.value=false;catalog.value=null;chapter.value=null;detail.value=null;dictionary.value=[];snapshot.value='';importText.value='';error.value='';message.value=''}
async function load(id:string,revision?:string){aiReport.value=null;detail.value=await api<Detail>('/chapter/'+encodeURIComponent(id)+(revision?'?revision='+encodeURIComponent(revision):''));chapter.value=detail.value.chapter;snapshot.value=JSON.stringify(chapter.value);tab.value='edit'}
function open(id:string,revision?:string){if(!allowLeave())return;void run(()=>load(id,revision))}
function changeLevel(l:Level){if(l===level.value||!allowLeave())return;aiReport.value=null;level.value=l;chapter.value=null;detail.value=null;snapshot.value='';tab.value='edit'}
function newChapter(){
 if(!allowLeave())return;aiReport.value=null;
 const season=catalog.value?.seasons.find(s=>s.level===level.value);
 if(!season||!season.volumes.length){error.value='请先通过内容包导入创建故事卷。';return}
 const index=Math.max(-1,...(catalog.value?.chapters.filter(c=>c.level===level.value).map(c=>c.index)||[]))+1;
 const id=level.value.toLowerCase()+'-'+String(index+1).padStart(2,'0'),asset=catalog.value?.assets[0]?.key||'';
 const c:Chapter={id,level:level.value,index,volume:season.volumes[season.volumes.length-1].id,title:'',zh:'',topic:'',scenes:[{art:asset,caption:'',paragraphs:['']},{art:asset,caption:'',paragraphs:['']}],targets:[],question:'',options:['','',''],correct:0,prompt:'',reference:'',choices:[{label:'',effect:'',nextOpening:''},{label:'',effect:'',nextOpening:''}],recalls:[]};
 chapter.value=c;detail.value={chapter:c,selected:{id:'',version:0,publishedAt:null},latestId:null,revisions:[]};snapshot.value='';tab.value='edit';
}
function bundleFor(c:Chapter):Bundle{return {format:1,seasons:[],assets:[],chapters:[c]}}
function validate(){const c=chapter.value;if(!c)return;void run(async()=>{const result=await api<{notice:string}>('/validate',bundleFor(c));message.value=result.notice})}
function save(){const c=chapter.value,d=detail.value;if(!c||!d)return;void run(async()=>{await api('/save',{bundle:bundleFor(c),expectedLatest:{[c.id]:d.latestId}});await refresh();await load(c.id);message.value='草稿已保存；正式学习内容保持原版本。'})}
function publish(){const c=chapter.value,d=detail.value;if(!c||!d||!canPublish.value||!window.confirm('发布 '+c.id+' · V'+d.selected.version+'？已有学习记录保留原版本。'))return;void run(async()=>{await api('/chapter/'+encodeURIComponent(c.id)+'/publish',{revisionId:d.selected.id});await refresh();await load(c.id);message.value='已发布 V'+detail.value?.selected.version})}
function addTarget(){chapter.value?.targets.push({text:'',meaning:'',kind:'new',evidence:null})}
function setEvidence(t:Target,value:string){t.evidence=value?{level:value as Evidence['level'],sense:t.evidence?.sense||'',source:t.evidence?.source||''}:null}
function addScene(){chapter.value?.scenes.push({art:catalog.value?.assets[0]?.key||'',caption:'',paragraphs:['']})}
function changeTab(value:typeof tab.value){tab.value=value;if(value==='dictionary')loadDictionary()}
function loadDictionary(){void run(async()=>{dictionary.value=await api<Dictionary[]>('/dictionary?q='+encodeURIComponent(dictSearch.value))})}
function readImport(event:Event){const input=event.target as HTMLInputElement;const file=input.files?.[0];if(!file)return;if(file.size>5*1024*1024){error.value='文件超过 5 MB';return}void run(async()=>{importText.value=await file.text()});input.value=''}
function validateImport(){void run(async()=>{const b=JSON.parse(importText.value);const result=await api<{notice:string;chapters:number;targets:number}>('/validate',b);message.value=result.chapters+' 章 · '+result.targets+' 项词汇。'+result.notice})}
function saveImport(){if(!allowLeave())return;void run(async()=>{const bundle=JSON.parse(importText.value) as Bundle;await api('/validate',bundle);const expectedLatest=Object.fromEntries(bundle.chapters.map(c=>[c.id,catalog.value?.chapters.find(x=>x.id===c.id)?.latest?.id??null]));if(!window.confirm('将 '+bundle.chapters.length+' 章导入为草稿？'))return;await api('/save',{bundle,expectedLatest});await refresh();detail.value=null;chapter.value=null;snapshot.value='';message.value='内容包已导入。请在章节列表逐章审核和发布。'})}
function downloadChapter(){if(!chapter.value)return;const blob=new Blob([JSON.stringify(bundleFor(chapter.value),null,2)],{type:'application/json'});const url=URL.createObjectURL(blob);const a=document.createElement('a');a.href=url;a.download=chapter.value.id+'.json';a.click();URL.revokeObjectURL(url)}
onMounted(()=>window.addEventListener('beforeunload',beforeUnload));
onUnmounted(()=>window.removeEventListener('beforeunload',beforeUnload));
</script>
<template>
<main class="cms">
 <header><div><p class="eyebrow">LINGOLIFE · CONTENT STUDIO</p><h1>内容管理</h1><p>编辑故事、审核词汇、管理版本。学习数据与内容版本独立。</p></div><button v-if="connected" class="quiet" @click="disconnect" :disabled="busy">退出管理</button></header>
 <p v-if="error" class="notice error" role="alert">{{error}}</p><p v-if="message" class="notice" role="status">{{message}}</p>
 <section v-if="!connected" class="panel login"><h2>管理员入口</h2><p class="sub">在 API 的 .env 配置 LINGO_CMS_TOKEN（至少 24 字符），重启服务后输入密钥。密钥仅保留在本次页面内存中。</p><form class="row" @submit.prevent="connect"><input v-model="token" type="password" autocomplete="off" placeholder="内容管理密钥" aria-label="内容管理密钥"><button :disabled="busy||token.length<24">进入管理</button></form></section>
 <template v-else>
 <div class="cms-metrics"><div class="panel"><small>章节总数</small><h2>{{metrics.chapters}}</h2></div><div class="panel"><small>已发布章节</small><h2>{{metrics.published}}</h2></div><div class="panel"><small>待发布草稿</small><h2>{{metrics.drafts}}</h2></div></div>
 <div class="row cms-tabs"><button v-for="item in ([['edit','章节编辑'],['preview','阅读预览'],['dictionary','词汇字典'],['assets','素材库'],['import','批量导入']] as const)" :key="item[0]" class="quiet" :class="{active:tab===item[0]}" :disabled="busy" @click="changeTab(item[0])">{{item[1]}}</button></div>
 <section v-if="tab==='edit'||tab==='preview'" class="panel ai-author"><div class="section-title"><div><h2>AI 内容生成</h2><p class="sub">按 {{level}} 难度延续已发布故事。生成下一章到编辑器，人工审核后才保存。</p></div></div><div class="fields"><label>生成模型<select v-model="aiProvider" :disabled="busy"><option value="codex">本地 Codex CLI</option><option value="api">已配置的第三方 API</option></select></label><label>章节主题 / 情节方向<input v-model="aiTheme" :disabled="busy" maxlength="500" placeholder="例如：职业面试、朋友关系、日常生活"></label></div><label class="personalize"><input v-model="aiPersonalize" type="checkbox" :disabled="busy"> 使用个人词库与最近查词、回忆记录调整候选词（可选）</label><p class="sub">只生成一章，使用两个近期已发布章节的剧情和历史词汇。不发送个人英文作答、身份或 API 密钥。模型输出未经完整 CEFR 审核。</p><button :disabled="busy" @click="generateChapter">{{aiGenerating?'模型生成中…':'生成下一章草稿候选'}}</button><p v-if="aiReport" class="sub">生成时校验：{{aiReport.words}} 词 · {{aiReport.targets}} 项目标词 · {{aiReport.reviews}} 项跨章复现 · {{aiReport.sourceChecked}} 项已有词典依据。{{aiReport.notice}}</p><p v-if="aiReport?.coverage" class="sub">本次词汇记录覆盖 {{aiReport.coverage.recordedPercent}}%，有认识记录 {{aiReport.coverage.recognizedPercent}}%，标记生词 {{aiReport.coverage.newPercent}}%，未评估 {{aiReport.coverage.unassessedPercent}}%。该数据不代表实际掌握率。</p></section>
 <div v-if="tab==='edit'||tab==='preview'" class="cms-layout">
 <aside class="panel chapter-list"><div class="section-title"><h2>章节目录</h2><button class="quiet" :disabled="busy" @click="newChapter">新建</button></div><div class="row"><button v-for="l in (['A2','B1','B2'] as const)" :key="l" class="quiet" :class="{active:level===l}" :disabled="busy" @click="changeLevel(l)">{{l}}</button></div><input v-model="search" placeholder="搜索章节" aria-label="搜索章节"><div v-for="c in visible" :key="c.id"><button class="chapter-item" :class="{selected:chapter?.id===c.id}" :disabled="busy" @click="open(c.id)"><small>{{c.id}} · 第 {{c.volume}} 卷</small><strong>{{c.latest?.title||c.id}}</strong><small>{{c.latest?.zh}} · V{{c.latest?.version}} · {{c.latest?.publishedAt?'已发布':'待发布'}}</small></button></div><p v-if="!visible.length" class="sub">没有匹配章节。</p></aside>
 <section v-if="!chapter||!detail" class="panel"><h2>选择章节开始编辑</h2><p class="sub">新章节可以通过批量导入创建。历史版本可以查看或另存为新草稿。</p></section>
 <article v-else class="cms-editor" :aria-busy="busy">
 <section class="panel"><div class="section-title"><div><h2>{{chapter.title}}</h2><p class="sub">{{chapter.id}} · {{isNew?'新章节':('V'+detail.selected.version)}} · {{detail.selected.publishedAt?'已发布':'草稿'}} · {{dirty?'有未保存修改':'已同步'}}</p></div><button class="quiet" @click="downloadChapter">导出 JSON</button></div><div class="row"><label v-if="!isNew">版本 <select :value="detail.selected.id" :disabled="busy" @change="open(chapter.id,($event.target as HTMLSelectElement).value)"><option v-for="r in detail.revisions" :key="r.id" :value="r.id">V{{r.version}} · {{r.publishedAt?'已发布':'草稿'}}</option></select></label><button class="quiet" :disabled="busy" @click="validate">校验</button><button :disabled="busy||!dirty" @click="save">保存新草稿</button><button :disabled="busy||!canPublish" @click="publish">发布当前草稿</button></div><p class="sub">正文 {{words}} 词（{{limits[chapter.level][0]}}–{{limits[chapter.level][1]}}），目标词 {{chapter.targets.length}} 项（{{limits[chapter.level][2]}}–{{limits[chapter.level][3]}}）。发布不会改写历史版本。</p></section>
 <template v-if="tab==='preview'"><section class="panel preview"><h2>{{chapter.title}}</h2><p>{{chapter.zh}}</p><div v-for="(s,i) in chapter.scenes" :key="i"><StoryIllustration :art="catalog?.assets.find(a=>a.key===s.art)?.locator||s.art" :caption="s.caption"/><p v-for="(p,j) in s.paragraphs" :key="j" lang="en">{{p}}</p></div><h3>理解题</h3><p>{{chapter.question}}</p><p v-for="(o,i) in chapter.options" :key="i">{{i===chapter.correct?'✓ ':''}}{{o}}</p><h3>参考表达</h3><p>{{chapter.reference}}</p></section></template>
 <template v-else>
 <fieldset class="editor-fields" :disabled="busy">
 <section class="panel"><h2>基本信息</h2><label v-if="isNew">所属卷<select v-model.number="chapter.volume"><option v-for="v in catalog?.seasons.find(s=>s.level===chapter?.level)?.volumes||[]" :key="v.id" :value="v.id">{{v.title}}</option></select></label><div class="fields"><label>英文标题<input v-model="chapter.title"></label><label>中文标题<input v-model="chapter.zh"></label></div><label>学习主题<input v-model="chapter.topic"></label></section>
 <section class="panel"><div class="section-title"><h2>场景与正文</h2><button class="quiet" @click="addScene">添加场景</button></div><div v-for="(s,i) in chapter.scenes" :key="i" class="edit-block"><div class="section-title"><h3>场景 {{i+1}}</h3><button class="quiet" @click="chapter.scenes.splice(i,1)">移除</button></div><div class="fields"><label>插画资源<select v-model="s.art"><option v-for="a in catalog?.assets||[]" :key="a.key" :value="a.key">{{a.key}}</option></select></label><label>插画说明<input v-model="s.caption"></label></div><label>段落（每个空行分隔一段）<textarea :value="s.paragraphs.join('\n\n')" rows="9" @change="s.paragraphs=($event.target as HTMLTextAreaElement).value.split(/\n\s*\n/).map(p=>p.trim()).filter(Boolean)"></textarea></label></div></section>
 <section class="panel"><div class="section-title"><h2>目标词汇与义项</h2><button class="quiet" @click="addTarget">添加目标词</button></div><div v-for="(t,i) in chapter.targets" :key="i" class="edit-block"><div class="fields"><label>词汇<input v-model="t.text" @change="t.forms=undefined"></label><label>具体释义<input v-model="t.meaning"></label><label>学习用途<select v-model="t.kind"><option value="new">本章引入</option><option value="review">跨章复现</option></select></label><label>CEFR 义项等级<select :value="t.evidence?.level||''" @change="setEvidence(t,($event.target as HTMLSelectElement).value)"><option value="">待核查</option><option v-for="l in ['A1','A2','B1','B2']" :key="l">{{l}}</option></select></label></div><template v-if="t.evidence"><label>义项说明<input v-model="t.evidence.sense"></label><label>出处 URL<input v-model="t.evidence.source" type="url"></label></template><p v-if="t.forms?.length" class="sub">已关联词形：{{t.forms.join(' · ')}}</p><button class="quiet" @click="chapter.targets.splice(i,1)">移除词汇</button></div></section>
 <section class="panel"><h2>理解题与表达练习</h2><label>题目<textarea v-model="chapter.question" rows="2"></textarea></label><div v-for="(_,i) in chapter.options" :key="i" class="option-field"><input type="radio" v-model="chapter.correct" :value="i" :aria-label="'选项 '+(i+1)+' 为正确答案'"><input v-model="chapter.options[i]" :aria-label="'选项 '+(i+1)"></div><label>表达任务<textarea v-model="chapter.prompt" rows="3"></textarea></label><label>参考答案<textarea v-model="chapter.reference" rows="5"></textarea></label></section>
 <section class="panel"><h2>剧情选择</h2><div v-for="(c,i) in chapter.choices" :key="i" class="edit-block"><h3>选项 {{i+1}}</h3><label>选项文字<input v-model="c.label"></label><label>选择结果<textarea v-model="c.effect" rows="2"></textarea></label><label>下一章开头<textarea v-model="c.nextOpening" rows="3"></textarea></label></div><h3>历史回顾规则</h3><p class="sub">从此前章节的选择触发对应文字。</p><button v-if="chapter.index>0" class="quiet" @click="chapter.recalls.push({from:0,choices:['','']})">添加回顾</button><div v-for="(r,i) in chapter.recalls" :key="i" class="edit-block"><label>来源章节<select v-model.number="r.from"><option v-for="n in chapter.index" :key="n" :value="n-1">第 {{n}} 章</option></select></label><label>选择一<textarea v-model="r.choices[0]" rows="2"></textarea></label><label>选择二<textarea v-model="r.choices[1]" rows="2"></textarea></label><button class="quiet" @click="chapter.recalls.splice(i,1)">移除回顾规则</button></div></section>
 </fieldset>
 </template>
 </article>
 </div>
 <section v-else-if="tab==='dictionary'" class="panel"><h2>共享词汇字典</h2><p class="sub">按词条及中文义项搜索。义项修改通过章节草稿发布，历史关联保留。</p><form class="row" @submit.prevent="loadDictionary"><input v-model="dictSearch" placeholder="输入英文或中文释义"><button :disabled="busy">搜索</button></form><div v-for="w in dictionary" :key="w.normalized" class="edit-block"><h3>{{w.text}}</h3><p class="sub">{{w.forms.join(' · ')}}</p><div v-for="s in w.senses" :key="s.id" class="sense"><strong>{{s.meaning}}</strong> · {{s.cefr||'待核查'}} · {{s._count.targets}} 个版本关联<p v-if="s.evidence" class="sub">{{s.evidence}}</p><a v-if="s.source" :href="s.source" target="_blank" rel="noopener noreferrer">义项来源</a></div></div><p v-if="!dictionary.length" class="sub">没有匹配词条。</p></section>
 <section v-else-if="tab==='assets'" class="panel"><h2>素材库</h2><p class="sub">已注册的内置插画。外部媒体上传尚未开放。</p><div class="asset-grid"><div v-for="a in catalog?.assets||[]" :key="a.key"><StoryIllustration :art="a.locator" :caption="a.key"/><p class="sub">{{a.key}} · {{a.kind}}</p></div></div></section>
 <section v-else class="panel"><h2>导入内容包</h2><p class="sub">可导入新章节或批量更新现有章节。输入 format: 1 的内容 JSON，校验后只保存草稿。</p><label class="file">选择 JSON 文件<input type="file" accept=".json,application/json" @change="readImport"></label><textarea v-model="importText" rows="15" placeholder="粘贴 JSON 内容包" aria-label="JSON 内容包"></textarea><div class="row"><button class="quiet" :disabled="busy||!importText.trim()" @click="validateImport">校验 JSON</button><button :disabled="busy||!importText.trim()" @click="saveImport">保存为草稿</button></div></section>
 </template>
</main>
</template>
<style scoped>
.cms{align-self:flex-start;min-width:0}.cms-metrics{display:grid;grid-template-columns:repeat(3,minmax(0,1fr));gap:12px}.cms-metrics h2{font-size:25px;margin:6px 0 0}.cms-tabs{margin:12px 0;flex-wrap:wrap}.cms .active{background:#5268d8;color:#fff}.cms-layout{display:grid;grid-template-columns:minmax(180px,240px) minmax(0,1fr);gap:15px;align-items:start}.chapter-list{position:sticky;top:12px;max-height:calc(100vh - 24px);overflow:auto}.chapter-item{width:100%;display:grid;gap:4px;text-align:left;color:#26354a;background:transparent;border-bottom:1px solid #e5e8ef;border-radius:4px;white-space:normal;padding:12px 5px}.chapter-item.selected{background:#eef0ff;color:#4056bd}.chapter-item small{font-weight:400;font-size:11px}.ai-author .personalize{display:flex!important;align-items:center;gap:8px}.cms .ai-author input[type=checkbox]{width:auto;flex:none}.cms-editor{min-width:0}.editor-fields{min-width:0;border:0;padding:0;margin:0}.editor-fields:disabled{opacity:.75}.cms .panel{margin-bottom:12px}.cms label:not(.file){display:grid;gap:5px;margin:8px 0;font-size:13px}.cms input:not([type=radio]),.cms textarea,.cms select{min-width:0;width:100%;box-sizing:border-box}.cms textarea{resize:vertical}.cms .row{flex-wrap:wrap}.cms .row>input{flex:1;min-width:120px}.cms .row>label{min-width:110px}.fields{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:8px 12px}.edit-block{border-top:1px solid #e5e8ef;padding:12px 0}.option-field{display:flex;align-items:center;gap:10px;margin:8px 0}.option-field input[type=radio]{width:18px;flex:none}.asset-grid{display:grid;grid-template-columns:repeat(3,minmax(0,1fr));gap:14px}.sense{margin:8px 0;padding:8px;border-radius:6px;background:#f5f6f9}.preview p[lang=en]{font-family:Georgia,serif;font-size:19px;line-height:1.85}.cms .section-title{flex-wrap:wrap;gap:8px}@media(max-width:950px){.cms-layout{grid-template-columns:1fr}.chapter-list{position:static;max-height:320px}.asset-grid{grid-template-columns:repeat(2,minmax(0,1fr))}}@media(max-width:500px){.fields,.asset-grid{grid-template-columns:1fr}.cms-metrics{gap:5px}.cms-metrics .panel{padding:10px}.cms-metrics small{font-size:10px}}
</style>
