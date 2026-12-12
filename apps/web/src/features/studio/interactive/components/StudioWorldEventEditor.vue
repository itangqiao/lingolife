<script setup lang="ts">
import {computed,onMounted,ref,watch} from 'vue';
import {useWorldEventReceipt} from '../composables/useWorldEventReceipt';
import StudioReviewEditor from '../../components/StudioReviewEditor.vue';
type Choice={reply:string;outcome:string;trust:number;closeness:number;cooperation:number;relationship?:'friends'|'dating'|'study-partners'};
type Content={title:string;category:string;message:string;choices:Choice[];after?:{eventId:string;choices:number[];delayDays:number};minTrust?:number;optionalRomance?:boolean};
type Item={id:string;title:string;level:string;chapterIndex:number;character:string;historyCount:number;version:number;status:string;publishedVersion:number|null;versions:number};
type Revision={id:string;version:number;content:Content;digest:string;status:string;isBaseline:boolean;restoredFromVersion:number|null;createdAt:string;publishedAt:string|null};
type Detail={asset:{id:string;level:string;chapterId:string;chapterIndex:number;characterId:string;character:string;sourceContent:Content;historyCount:number};versions:Revision[];history:{id:string;day:number;choice:number;revisionId:string;snapshot:unknown;createdAt:string}[];runtime:string};
type Compare={from:{version:number;digest:string};to:{version:number;digest:string};changed:boolean;changes:{field:string;before:unknown;after:unknown}[];before:Content;after:Content};
const props=defineProps<{initialEventId?:string}>();
const emit=defineEmits<{close:[];busy:[value:boolean];dirty:[value:boolean]}>();
const items=ref<Item[]>([]),selectedId=ref(''),detail=ref<Detail|null>(null),content=ref<Content|null>(null),activeVersion=ref(0),filter=ref(''),level=ref(''),busy=ref(false),saving=ref(false),reviewBusy=ref(false),reviewDirty=ref(false),confirmed=ref(false),formDirty=ref(false),error=ref(''),notice=ref(''),compareFrom=ref(''),compareTo=ref(''),comparison=ref<Compare|null>(null);
const {receipt,committed:recordWrite,syncReceipt}=useWorldEventReceipt(loadDetail,loadIndex,notice,error);
const selected=computed(()=>items.value.find(x=>x.id===selectedId.value));
const latest=computed(()=>detail.value?.versions[0]??null);
const current=computed(()=>detail.value?.versions.find(x=>x.version===activeVersion.value)??null);
const editable=computed(()=>!receipt.value&&!!detail.value&&activeVersion.value===(latest.value?.version??0));
const reviewKey=computed(()=>detail.value&&activeVersion.value>1?'interactive:world-event:'+detail.value.asset.id+':'+activeVersion.value:'');
const canLeave=computed(()=>!formDirty.value&&!reviewDirty.value);
const locked=computed(()=>busy.value||reviewBusy.value||saving.value);
const reviewEpoch=ref(0);
watch(locked,value=>emit('busy',value),{flush:'sync'});
watch(canLeave,clean=>{if(!clean)confirmed.value=false;emit('dirty',!clean)},{flush:'sync'});
function allowDiscard(){return !locked.value&&(canLeave.value||window.confirm('当前存在未保存修改，确认放弃修改并继续？'))}
const canPublish=computed(()=>editable.value&&current.value?.status==='approved'&&confirmed.value&&!locked.value&&canLeave.value);
const visible=computed(()=>items.value.filter(x=>(!level.value||x.level===level.value)&&[x.id,x.title,x.character].join(' ').toLowerCase().includes(filter.value.trim().toLowerCase())));
async function request<T>(path:string,body?:unknown):Promise<T>{
 const response=await fetch('/api/cms/story'+path,{method:body===undefined?'GET':'POST',cache:'no-store',headers:{'Content-Type':'application/json','X-Lingo-Local-Studio':'1'},...(body===undefined?{}:{body:JSON.stringify(body)})});
 const data=await response.json().catch(()=>null);if(!response.ok)throw Error(Array.isArray(data?.message)?data.message.join('；'):data?.message||'世界事件管理失败');return data as T;
}
async function run(fn:()=>Promise<void>){if(busy.value||reviewBusy.value)return;busy.value=true;error.value='';notice.value='';try{await fn()}catch(e){error.value=e instanceof Error?e.message:'操作失败'}finally{busy.value=false}}
function clone<T>(v:T):T{return JSON.parse(JSON.stringify(v)) as T}
async function loadIndex(){const result=await request<{items:Item[]}>('/world-events/workspace');items.value=result.items}
async function loadDetail(id:string){
 const d=await request<Detail>('/world-events/'+encodeURIComponent(id)+'/workspace');const nextContent=clone((d.versions[0]?.content??d.asset.sourceContent) as Content);
 detail.value=d;selectedId.value=id;reviewEpoch.value++;
 activeVersion.value=d.versions[0]?.version??0;formDirty.value=false;
 content.value=nextContent;
 compareFrom.value=d.versions.at(-1)?.version.toString()??'';compareTo.value=d.versions[0]?.version.toString()??'';
 comparison.value=null;confirmed.value=false;reviewDirty.value=false;
}
async function refresh(){await loadIndex();if(selectedId.value&&items.value.some(x=>x.id===selectedId.value))await loadDetail(selectedId.value)}
function committed(message:string){
 confirmed.value=false;
 formDirty.value=false;
 reviewDirty.value=false;
 return recordWrite(detail.value!.asset.id,message);
}
function requestRefresh(){
 if(receipt.value){void run(syncReceipt);return}
 if(allowDiscard())void run(refresh);
}
function reloadVersion(){
 if(!detail.value||!editable.value||!allowDiscard())return;
 content.value=clone(current.value?.content??detail.value.asset.sourceContent);
 formDirty.value=false;reviewDirty.value=false;confirmed.value=false;reviewEpoch.value++;
}
function open(id:string){if(allowDiscard())void run(async()=>loadDetail(id))}
function viewVersion(version:number){const row=detail.value?.versions.find(x=>x.version===version);if(!row||activeVersion.value===version||!allowDiscard())return;activeVersion.value=version;content.value=clone(row.content);formDirty.value=false;reviewDirty.value=false;confirmed.value=false;comparison.value=null}
function changed(){confirmed.value=false;formDirty.value=true}
function toggleAfter(enabled:boolean){if(!content.value)return;if(enabled)content.value.after={eventId:'',choices:[0],delayDays:1};else delete content.value.after;changed()}
function close(){if(allowDiscard())emit('close')}
function addChoice(){if(!content.value||content.value.choices.length>=4)return;content.value.choices.push({reply:'',outcome:'',trust:0,closeness:0,cooperation:0});changed()}
function removeChoice(index:number){if(!content.value||content.value.choices.length<=2)return;content.value.choices.splice(index,1);changed()}
async function saveDraft(){
 if(locked.value||!detail.value||!content.value||!editable.value||reviewDirty.value||!formDirty.value)return;
 saving.value=true;await run(async()=>{
  const expectedVersion=latest.value?.version??1;
  const saved=await request<{version:number}>('/world-events/'+encodeURIComponent(detail.value!.asset.id)+'/drafts',{expectedVersion,content:content.value});
  await committed('草稿 V'+saved.version+' 已保存。内容已生成独立快照。');
 });saving.value=false;
}
async function compare(){if(!detail.value||!compareFrom.value||!compareTo.value)return;await run(async()=>{comparison.value=await request<Compare>('/world-events/'+encodeURIComponent(detail.value!.asset.id)+'/compare?'+new URLSearchParams({from:compareFrom.value,to:compareTo.value}).toString())})}
async function restore(version:number){
 if(!detail.value||!editable.value||!allowDiscard()||!window.confirm('将 V'+version+' 的内容复制为新的草稿？历史版本保持不变，恢复版本仍须重新审核。'))return;
 await run(async()=>{const r=await request<{version:number;restoredFromVersion:number}>('/world-events/'+encodeURIComponent(detail.value!.asset.id)+'/revisions/'+version+'/restore',{expectedVersion:latest.value?.version??1,confirmed:true});await committed('已创建 V'+r.version+' 恢复草稿，来源 V'+r.restoredFromVersion+'。');});
}
async function publish(){
 if(!detail.value||!current.value||!canPublish.value)return;
 if(!window.confirm('确认发布世界事件 V'+current.value.version+'？发布快照将保持不可变。'))return;
 await run(async()=>{const version=current.value!.version;await request('/world-events/'+encodeURIComponent(detail.value!.asset.id)+'/revisions/'+version+'/publish',{expectedVersion:version,confirmed:true});await committed('V'+version+' 已发布。学习端仍使用原始内容，运行时切换将在 P0-D 完成。');});
}
function reviewSaved(saved:{status:string}|null){
 if(!saved||!current.value)return;
 current.value.status=saved.status==='approved'?'approved':saved.status==='in_review'?'in-review':saved.status==='changes_requested'?'revision-requested':'draft';
 void loadIndex().catch(()=>{});
}
onMounted(()=>void run(async()=>{
 await loadIndex();
 const id=props.initialEventId;
 if(!id)return;
 if(!items.value.some(item=>item.id===id))throw Error('所选事件已不在当前目录，请返回资产目录刷新。');
 await loadDetail(id);
}));
</script>
<template>
<section class="world-editor">
 <header class="world-editor-head"><div><h3>世界事件 · 版本工作台</h3><p>结构化编辑 · 草稿 · 审核 · 发布 · 恢复</p></div><div><button type="button" class="quiet" :disabled="locked" @click="requestRefresh">{{receipt?'重试刷新':'刷新'}}</button><button type="button" class="quiet" :disabled="locked" @click="close">返回资产目录</button></div></header>
 <p v-if="error" class="world-feedback error" role="alert">{{error}}</p><p v-if="notice" class="world-feedback" role="status">{{notice}}</p>
 <p class="world-runtime">{{detail?.runtime||'编辑与审核只写入 CMS 修订表；学习端继续读取现有世界事件内容。发布版本将在后续消费者迁移阶段生效。'}}</p>
 <div v-if="!receipt" class="world-layout">
  <aside class="world-index">
   <div class="world-index-tools"><input v-model="filter" aria-label="搜索世界事件" placeholder="搜索事件、角色或 ID"><select v-model="level" aria-label="筛选等级"><option value="">全部等级</option><option>A2</option><option>B1</option><option>B2</option></select></div>
   <div class="world-event-list"><button v-for="item in visible" :key="item.id" type="button" class="world-event-row" :class="{selected:selectedId===item.id}" :disabled="locked" @click="open(item.id)"><span><strong>{{item.title}}</strong><small>{{item.level}} · 第 {{item.chapterIndex+1}} 章 · {{item.character}}</small><small>{{item.id}} · {{item.historyCount}} 条历史</small></span><em>V{{item.version||'—'}} · {{item.status==='baseline-pending'?'待建基线':item.status}}</em></button><p v-if="!visible.length" class="world-empty">没有匹配事件</p></div>
   <footer>{{visible.length}} / {{items.length}} 个事件 · {{items.filter(x=>x.status==='baseline-pending').length}} 个待建基线</footer>
  </aside>
  <main v-if="detail&&content" class="world-detail">
   <div class="world-detail-title"><div><h4>{{content.title}}</h4><p>{{detail.asset.level}} · {{detail.asset.chapterId}} · {{detail.asset.character}} · {{detail.asset.historyCount}} 条学习历史</p></div><span>V{{activeVersion||'源内容'}}</span></div>
   <div class="world-version-strip"><button v-for="v in detail.versions" :key="v.id" type="button" :class="{active:activeVersion===v.version}"  :disabled="locked" @click="viewVersion(v.version)">V{{v.version}} · {{v.status}}<small>{{v.isBaseline?'基线':v.restoredFromVersion?'恢复自 V'+v.restoredFromVersion:v.publishedAt?'已发布':''}}</small></button><span v-if="!detail.versions.length">当前数据库尚无版本基线；首次保存会在同一事务中固化 V1，再创建 V2 草稿。</span></div>
   <div class="world-editor-toolbar"><span v-if="current">Digest {{current.digest.slice(0,12)}}…</span><span v-else>原始内容只读快照</span><button type="button" class="quiet" :disabled="locked||!editable" @click="reloadVersion">重载当前版本</button><button type="button" :disabled="locked||!editable||reviewDirty||!formDirty" @click="saveDraft">保存为新草稿</button></div>
   <fieldset class="world-fields" :disabled="locked||!editable">
    <label>事件标题<input v-model="content.title" maxlength="160" @input="changed"></label>
    <label>事件分类<select v-model="content.category" @change="changed"><option v-for="c in ['friendship','work','home','education','daily','community']" :key="c" :value="c">{{c}}</option></select></label>
    <label class="wide">场景引导<textarea v-model="content.message" rows="3" maxlength="1200" @input="changed"/></label>
    <section class="world-choice-section"><header><strong>学习者选择</strong><span>{{content.choices.length}} / 4</span><button type="button" class="quiet" :disabled="locked||!editable||content.choices.length>=4" @click="addChoice">新增选项</button></header>
     <article v-for="(choice,index) in content.choices" :key="index" class="world-choice"><header><strong>选项 {{index+1}}</strong><button type="button" class="quiet" :disabled="locked||!editable||content.choices.length<=2" @click="removeChoice(index)">删除</button></header><div class="world-choice-grid"><label class="wide">英文回复<input v-model="choice.reply" maxlength="600" @input="changed"></label><label class="wide">选择结果<textarea v-model="choice.outcome" rows="2" maxlength="1000" @input="changed"/></label><label>信任<input v-model.number="choice.trust" type="number" min="0" max="5" @input="changed"></label><label>亲密<input v-model.number="choice.closeness" type="number" min="0" max="5" @input="changed"></label><label>合作<input v-model.number="choice.cooperation" type="number" min="0" max="5" @input="changed"></label><label>关系结果<select v-model="choice.relationship" @change="changed"><option :value="undefined">保持当前关系</option><option value="friends">朋友</option><option value="dating">约会</option><option value="study-partners">学习伙伴</option></select></label></div></article>
    </section>
    <section class="world-branch-section"><header><strong>后续事件条件</strong><label><input type="checkbox" :checked="!!content.after" @change="toggleAfter(($event.target as HTMLInputElement).checked)">启用前置事件</label></header><template v-if="content.after"><label>前置事件 ID<input v-model="content.after.eventId" maxlength="160" @input="changed"></label><label>允许前置选项（逗号分隔）<input :value="content.after.choices.join(',')" @change="content.after.choices=($event.target as HTMLInputElement).value.split(',').map(v=>Number(v.trim()));changed()"></label><label>等待天数<input v-model.number="content.after.delayDays" type="number" min="1" max="365" @input="changed"></label></template><label>最低信任值<input v-model.number="content.minTrust" type="number" min="0" max="100" @input="changed"></label><label><input v-model="content.optionalRomance" type="checkbox" @change="changed">可选关系支线</label></section>
   </fieldset>
   <section v-if="current&&activeVersion>1&&current.status!=='published'" class="world-review">
    <header><strong>版本审核</strong><span>V{{current.version}} · {{current.status}}</span></header>
    <fieldset class="world-review-fields" :disabled="busy||saving">
    <StudioReviewEditor :key="reviewKey+':'+reviewEpoch" :target-key="reviewKey" :title="content.title" :disabled="reviewBusy" @busy="reviewBusy=$event" @dirty="reviewDirty=$event" @saved="reviewSaved"/>
    </fieldset>
    <p v-if="formDirty" role="status">内容已修改，请先保存为新草稿并重新审核，或重载当前版本。</p>
    <label class="world-confirm"><input v-model="confirmed" type="checkbox" :disabled="locked||!editable||current.status!=='approved'||!canLeave">我已检查场景语境、语言等级、关系条件和全部选项。</label>
    <button type="button" :disabled="!canPublish" @click="publish">发布 V{{current.version}}</button>
   </section>
   <section class="world-versions"><header><strong>版本比较与恢复</strong><span>{{detail.versions.length}} 个版本</span></header><div class="world-compare-tools"><select v-model="compareFrom" aria-label="比较起始版本"><option v-for="v in detail.versions" :key="v.version" :value="String(v.version)">V{{v.version}}</option></select><span>对比</span><select v-model="compareTo" aria-label="比较目标版本"><option v-for="v in detail.versions" :key="v.version" :value="String(v.version)">V{{v.version}}</option></select><button type="button" class="quiet" :disabled="locked||detail.versions.length<2" @click="compare">比较</button></div><div v-if="comparison" class="world-diff"><div class="world-diff-changes"><strong>{{comparison.changes.length}} 个字段发生变化</strong><div v-for="change in comparison.changes" :key="change.field"><b>{{change.field}}</b><span>V{{comparison.from.version}}：{{JSON.stringify(change.before)}}</span><span>V{{comparison.to.version}}：{{JSON.stringify(change.after)}}</span></div></div><div><h5>V{{comparison.from.version}}</h5><pre>{{JSON.stringify(comparison.before,null,2)}}</pre></div><div><h5>V{{comparison.to.version}}</h5><pre>{{JSON.stringify(comparison.after,null,2)}}</pre></div></div><div class="world-restore-list"><button v-for="v in detail.versions.filter(x=>x.status==='published'&&x.version!==latest?.version)" :key="v.id" type="button" class="quiet" :disabled="locked||!editable" @click="restore(v.version)">恢复 V{{v.version}} 为新草稿</button></div></section>
   <section class="world-history"><header><strong>学习历史审计</strong><span>{{detail.history.length}} / {{detail.asset.historyCount}}</span></header><p>历史决策只读展示。发布与恢复均保留原始 eventId、revisionId、choice 和 snapshot。</p><table><thead><tr><th>模拟日</th><th>选择</th><th>历史版本</th><th>结果快照</th></tr></thead><tbody><tr v-for="h in detail.history" :key="h.id"><td>{{h.day}}</td><td>{{h.choice+1}}</td><td>{{h.revisionId}}</td><td><pre>{{JSON.stringify(h.snapshot)}}</pre></td></tr><tr v-if="!detail.history.length"><td colspan="4">当前事件暂无学习决策记录</td></tr></tbody></table></section>
  </main>
  <main v-else class="world-empty-detail">选择一条世界事件开始管理。</main>
 </div>
</section>
</template>
<style scoped>
.world-review-fields{margin:0;padding:0;border:0;min-width:0}
.world-editor{min-width:0;color:var(--studio-text,#202734);font-size:14px}.world-editor-head{display:flex;align-items:center;justify-content:space-between;gap:10px;margin-bottom:8px}.world-editor-head>div:last-child{display:flex;gap:6px}.world-editor-head h3{margin:0;font-size:17px}.world-editor-head p,.world-detail-title p{margin:3px 0 0;color:#667085;font-size:13px}.world-feedback{margin:7px 0;padding:8px 10px;background:#f2f5fa;font-size:13px}.world-feedback.error{color:#b42318;background:#fff3f1}.world-runtime{margin:8px 0;padding:8px 10px;border-left:2px solid #74839b;background:#f7f8fa;color:#596579;font-size:13px;line-height:1.5}.world-layout{display:grid;grid-template-columns:minmax(250px,310px) minmax(0,1fr);gap:14px;min-height:650px}.world-index{min-width:0;border-right:1px solid #e3e7ed;padding-right:12px}.world-index-tools{display:grid;grid-template-columns:minmax(0,1fr) 90px;gap:6px}.world-index-tools input,.world-index-tools select,.world-fields input,.world-fields select,.world-fields textarea,.world-compare-tools select{box-sizing:border-box;width:100%;min-width:0;min-height:32px;padding:6px 8px;border:1px solid #d9dee7;border-radius:4px;background:#fff;font:inherit;font-size:13px}.world-event-list{display:grid;gap:2px;max-height:700px;overflow:auto;margin:8px 0}.world-event-row{display:flex;justify-content:space-between;align-items:center;gap:8px;width:100%;padding:9px 7px;border:0;border-bottom:1px solid #edf0f3;background:#fff;text-align:left;cursor:pointer}.world-event-row.selected,.world-event-row:hover{background:#f3f5fa}.world-event-row span{display:grid;gap:3px;min-width:0}.world-event-row strong{font-size:13px}.world-event-row small,.world-event-row em{font-size:12px;color:#788292;overflow-wrap:anywhere}.world-event-row em{font-style:normal;flex-shrink:0}.world-index footer{padding:6px 0;color:#667085;font-size:12px}.world-detail{min-width:0}.world-detail-title{display:flex;align-items:flex-start;justify-content:space-between;gap:10px;border-bottom:1px solid #e4e7ec;padding-bottom:9px}.world-detail-title h4{margin:0;font-size:17px}.world-detail-title>span{color:#52627a;font-size:13px;font-weight:600}.world-version-strip{display:flex;gap:5px;overflow:auto;padding:8px 0}.world-version-strip button{display:grid;gap:2px;flex:0 0 auto;padding:6px 9px;border:1px solid #dfe4eb;border-radius:4px;background:#fff;font-size:12px}.world-version-strip button.active{border-color:#7c8da8;background:#f2f5fa}.world-version-strip small{color:#667085;font-size:11px}.world-version-strip>span{font-size:12px;color:#667085}.world-editor-toolbar{display:flex;align-items:center;gap:8px;flex-wrap:wrap;padding:7px 0;border-bottom:1px solid #e4e7ec}.world-editor-toolbar>span{margin-right:auto;color:#667085;font-size:12px;font-variant-numeric:tabular-nums}.world-fields{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:9px;padding:10px 0;border:0;margin:0}.world-fields>label{display:grid;gap:4px;min-width:0;color:#667085;font-size:13px}.world-fields .wide{grid-column:1/-1}.world-fields textarea{resize:vertical}.world-choice-section,.world-branch-section,.world-review,.world-versions,.world-history{grid-column:1/-1;border-top:1px solid #e4e7ec;padding:8px 0}.world-choice-section>header,.world-branch-section>header,.world-review>header,.world-versions>header,.world-history>header{display:flex;align-items:center;gap:10px;margin-bottom:7px}.world-choice-section>header span,.world-review>header span,.world-versions>header span,.world-history>header span{margin-left:auto;color:#667085;font-size:12px}.world-choice{padding:9px;border:1px solid #e3e7ed;border-radius:4px;margin:7px 0}.world-choice>header{display:flex;justify-content:space-between;align-items:center;margin-bottom:7px;font-size:13px}.world-choice-grid{display:grid;grid-template-columns:repeat(4,minmax(0,1fr));gap:7px}.world-choice-grid label,.world-branch-section label{display:grid;gap:4px;min-width:0;font-size:13px;color:#667085}.world-branch-section{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:8px}.world-branch-section>header{grid-column:1/-1}.world-branch-section>header label,.world-branch-section>label:last-child{display:flex;align-items:center}.world-confirm{display:flex;align-items:center;gap:7px;margin:9px 0;font-size:13px}.world-compare-tools{display:flex;align-items:center;gap:7px;max-width:460px}.world-compare-tools select{max-width:100px}.world-diff{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:9px;margin-top:8px}.world-diff-changes{grid-column:1/-1;display:grid;gap:6px;padding:8px;background:#f7f8fa;font-size:13px}.world-diff-changes>div{display:grid;grid-template-columns:120px 1fr 1fr;gap:8px;padding:5px 0;border-top:1px solid #e3e7ed}.world-diff-changes span{overflow-wrap:anywhere;color:#596579}.world-diff pre,.world-history pre{max-height:250px;overflow:auto;padding:8px;background:#f7f8fa;font-size:12px;white-space:pre-wrap;overflow-wrap:anywhere}.world-restore-list{display:flex;gap:6px;flex-wrap:wrap;margin-top:8px}.world-history p{font-size:13px;color:#667085}.world-history table{width:100%;border-collapse:collapse;font-size:13px}.world-history td,.world-history th{padding:7px;border-bottom:1px solid #e8ebf0;text-align:left;vertical-align:top}.world-empty,.world-empty-detail{padding:28px;text-align:center;color:#7a8493}.world-empty-detail{align-self:center}@media(max-width:980px){.world-layout{grid-template-columns:minmax(0,1fr)}.world-index{border-right:0;border-bottom:1px solid #e3e7ed;padding:0 0 10px}.world-event-list{max-height:260px}}@media(max-width:620px){.world-editor-head{align-items:flex-start;flex-direction:column}.world-fields,.world-branch-section{grid-template-columns:minmax(0,1fr)}.world-fields .wide{grid-column:auto}.world-choice-grid,.world-diff{grid-template-columns:minmax(0,1fr)}.world-diff-changes>div{grid-template-columns:minmax(0,1fr)}.world-choice-grid .wide{grid-column:auto}.world-compare-tools{flex-wrap:wrap}.world-history{overflow:auto}.world-history table{min-width:560px}}
</style>
