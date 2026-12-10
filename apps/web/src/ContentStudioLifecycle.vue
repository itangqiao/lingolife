<script setup lang="ts">
import StudioPagination from './StudioPagination.vue';
import {computed,onMounted,ref,watch} from 'vue';
const props=defineProps<{disabled:boolean}>();
const emit=defineEmits<{busy:[value:boolean];open:[chapterId:string,revisionId:string]}>();
type State='draft'|'in-review'|'revision-requested'|'approved'|'archived';
type Status=State|'published'|'historical-published'|'historical-draft';
type Version={id:string;version:number;title:string;zh:string;words:number;createdAt:string;publishedAt:string|null;status:Status;reviewWorkflow:{state:State;version:number;note:string;updatedAt:string}|null};
type Item={id:string;level:string;index:number;revisionCount:number;latest:Version};
type Detail={id:string;level:string;latestId:string;published:{id:string;version:number;publishedAt:string}|null;versions:Version[];limited:boolean;events:{id:string;revisionId:string;version:number;fromState:State;toState:State;note:string;createdAt:string}[];eventsLimited:boolean};
type Comparison={from:{id:string;version:number;words:number};to:{id:string;version:number;words:number};changes:{field:string;before:string;after:string}[]};
const labels:Record<Status,string>={draft:'草稿','in-review':'待审核','revision-requested':'待修订',approved:'审核通过',archived:'已归档草稿',published:'当前发布','historical-published':'历史发布','historical-draft':'历史草稿'};
const transitions:Record<State,State[]>={draft:['in-review','archived'],'in-review':['approved','revision-requested','archived'],'revision-requested':['in-review','archived'],approved:['revision-requested','archived'],archived:['draft']};
const fields:Record<string,string>={title:'英文标题',zh:'中文标题',topic:'主题',scenes:'正文与场景',targets:'目标词及义项',question:'理解题',options:'选项',correct:'答案',prompt:'表达任务',reference:'参考答案',choices:'剧情选择',recalls:'回顾任务'};
const items=ref<Item[]>([]),limited=ref(false),detail=ref<Detail|null>(null),query=ref(''),level=ref(''),status=ref(''),selected=ref(''),page=ref(1),from=ref(''),to=ref(''),comparison=ref<Comparison|null>(null),action=ref<State|''>(''),note=ref(''),confirmed=ref(false),busy=ref(false),error=ref(''),notice=ref('');
const locked=computed(()=>props.disabled||busy.value);
watch(busy,v=>emit('busy',v),{flush:'sync'});
const filtered=computed(()=>items.value.filter(c=>(!level.value||c.level===level.value)&&(!status.value||c.latest.status===status.value)&&[c.id,c.latest.title,c.latest.zh].join(' ').toLowerCase().includes(query.value.trim().toLowerCase())));
const pages=computed(()=>Math.max(1,Math.ceil(filtered.value.length/30)));
const visible=computed(()=>filtered.value.slice((page.value-1)*30,page.value*30));
watch([query,level,status],()=>page.value=1);watch(pages,n=>page.value=Math.min(page.value,n));
const latest=computed(()=>detail.value?.versions[0]);
const choices=computed(()=>latest.value&&!latest.value.publishedAt?transitions[latest.value.status as State]??[]:[]);
watch([from,to],()=>comparison.value=null);watch(action,()=>{note.value='';confirmed.value=false});
async function request<T>(path:string,body?:unknown):Promise<T>{
 const r=await fetch('/api/cms/story'+path,{method:body===undefined?'GET':'POST',headers:{'Content-Type':'application/json','X-Lingo-Local-Studio':'1'},...(body===undefined?{}:{body:JSON.stringify(body)})});
 const data=await r.json().catch(()=>null);if(!r.ok)throw Error(Array.isArray(data?.message)?data.message.join('；'):data?.message||'版本管理请求失败');return data;
}
async function run(fn:()=>Promise<void>){if(locked.value)return;busy.value=true;error.value='';notice.value='';try{await fn()}catch(e){error.value=e instanceof Error?e.message:'操作失败'}finally{busy.value=false}}
async function loadIndex(){const r=await request<{items:Item[];limited:boolean}>('/lifecycle');items.value=r.items;limited.value=r.limited}
async function loadDetail(id:string){const d=await request<Detail>('/lifecycle/'+encodeURIComponent(id));detail.value=d;selected.value=id;to.value=d.latestId;from.value=d.published&&d.published.id!==d.latestId&&d.versions.some(v=>v.id===d.published?.id)?d.published.id:d.versions[1]?.id??'';comparison.value=null;action.value='';note.value='';confirmed.value=false}
async function refresh(){await loadIndex();if(selected.value)await loadDetail(selected.value)}
onMounted(()=>void run(refresh));
function open(id:string){void run(async()=>{detail.value=null;selected.value='';await loadDetail(id)})}
function compare(){if(!detail.value||!from.value||!to.value||from.value===to.value)return;void run(async()=>{comparison.value=await request<Comparison>('/lifecycle/'+encodeURIComponent(detail.value!.id)+'/compare?'+new URLSearchParams({from:from.value,to:to.value}).toString())})}
function transition(){
 const v=latest.value,id=detail.value?.id,state=action.value;if(!v||!id||!state||!confirmed.value||!choices.value.includes(state))return;
 if(['approved','revision-requested','archived'].includes(state)&&!note.value.trim())return;
 if(!window.confirm('将 '+v.id+' 更新为「'+labels[state]+'」？已有发布版本保持原样。'))return;
 void run(async()=>{await request('/lifecycle/'+encodeURIComponent(id)+'/transition',{revisionId:v.id,state,expectedVersion:v.reviewWorkflow?.version??0,note:note.value,confirmed:true});notice.value='状态已更新：'+labels[state];try{await refresh()}catch(e){error.value='状态已保存，刷新失败：'+(e as Error).message}});
}
</script>
<template>
<section class="panel lifecycle">
 <div class="section-title"><div><h2>版本与发布管理</h2><p class="sub">故事版本的人工审核、差异比较及发布历史。</p></div><button type="button" class="quiet" :disabled="locked" @click="run(refresh)">刷新</button></div>
 <p v-if="error" class="studio-feedback studio-feedback-error" role="alert">{{error}}</p><p v-if="notice" class="studio-feedback studio-feedback-success" role="status">{{notice}}</p>
 <div class="life-metrics"><button v-for="key in (['draft','in-review','revision-requested','approved','archived','published'] as const)" :key="key" type="button" class="quiet" :class="{selected:status===key}" :disabled="locked" @click="status=status===key?'':key"><strong>{{items.filter(c=>c.latest.status===key).length}}</strong><span>{{labels[key]}}</span></button></div>
 <p class="sub">统计最新版本。已发布章节也可能有新草稿。{{limited?'目录仅展示前 500 个章节。':''}}</p>
 <div class="row studio-filterbar"><input v-model="query" placeholder="搜索章节" aria-label="搜索章节" :disabled="locked"><select v-model="level" aria-label="等级" :disabled="locked"><option value="">全部等级</option><option v-for="l in ['A2','B1','B2']" :key="l">{{l}}</option></select><select v-model="status" aria-label="最新状态" :disabled="locked"><option value="">全部状态</option><option v-for="key in (['draft','in-review','revision-requested','approved','archived','published'] as const)" :key="key" :value="key">{{labels[key]}}</option></select></div>
 <div class="life-workspace">
  <aside class="life-index"><p class="sub">{{filtered.length}} 个章节</p><button v-for="c in visible" :key="c.id" class="quiet life-row" type="button" :disabled="locked" :class="{selected:selected===c.id}" @click="open(c.id)"><strong>{{c.latest.title}}</strong><small>{{c.level}} · V{{c.latest.version}} · {{labels[c.latest.status]}} · {{c.revisionCount}} 个版本</small></button><StudioPagination :page="page" :pages="pages" :total="filtered.length" :disabled="locked" @change="page=$event"/></aside>
  <article v-if="detail&&latest" class="life-detail"><h3>{{latest.title}} · {{detail.level}}</h3><p class="sub">当前发布：{{detail.published?'V'+detail.published.version:'尚未发布'}} · 最新：V{{latest.version}} · {{labels[latest.status]}}</p>
   <section class="life-block"><h4>最新草稿审核</h4><p v-if="latest.reviewWorkflow" class="sub">最近备注：{{latest.reviewWorkflow.note||'无'}} · {{new Date(latest.reviewWorkflow.updatedAt).toLocaleString()}}</p><template v-if="choices.length"><label>下一状态<select v-model="action" :disabled="locked"><option value="">选择操作</option><option v-for="v in choices" :key="v" :value="v">{{labels[v]}}</option></select></label><label>审核备注<textarea v-model="note" :disabled="locked" maxlength="2000" rows="3" placeholder="记录审核结论、退修原因或归档理由"/></label><label class="row"><input type="checkbox" v-model="confirmed" :disabled="locked">确认更新最新版本审核状态</label><button type="button" :disabled="locked||!action||!confirmed||(['approved','revision-requested','archived'].includes(action)&&!note.trim())" @click="transition">保存审核状态</button></template><p v-else class="sub">最新版本已发布；继续修订请从章节编辑器保存新草稿。</p><p class="sub">人工审核状态为管理流程；归档阻止当前草稿发布。其他未归档草稿继续沿用原发布校验，审核通过也需手动发布。</p></section>
   <section class="life-block"><h4>版本比较</h4><div class="row"><label>基准<select v-model="from" :disabled="locked"><option value="">选择版本</option><option v-for="v in detail.versions" :key="v.id" :value="v.id">V{{v.version}} · {{labels[v.status]}}</option></select></label><label>比较<select v-model="to" :disabled="locked"><option value="">选择版本</option><option v-for="v in detail.versions" :key="v.id" :value="v.id">V{{v.version}} · {{labels[v.status]}}</option></select></label><button type="button" :disabled="locked||!from||!to||from===to" @click="compare">比较差异</button></div><template v-if="comparison"><p class="sub">V{{comparison.from.version}} → V{{comparison.to.version}} · 字数 {{comparison.from.words}} → {{comparison.to.words}} · {{comparison.changes.length}} 个变化字段</p><details v-for="c in comparison.changes" :key="c.field"><summary>{{fields[c.field]||c.field}}</summary><div class="diff"><div><small>变更前</small><pre>{{c.before}}</pre></div><div><small>变更后</small><pre>{{c.after}}</pre></div></div></details><p v-if="!comparison.changes.length">保存的内容字段一致。</p></template></section>
   <section class="life-block"><h4>版本与发布历史</h4><p v-if="detail.limited" class="sub">最多显示最近 200 个版本。</p><div v-for="v in detail.versions" :key="v.id" class="version-row"><div><strong>V{{v.version}} · {{labels[v.status]}}</strong><p class="sub">保存 {{new Date(v.createdAt).toLocaleString()}}<template v-if="v.publishedAt"> · 发布 {{new Date(v.publishedAt).toLocaleString()}}</template></p></div><button type="button" class="quiet" :disabled="locked" @click="emit('open',detail.id,v.id)">打开版本</button></div></section>
   <section class="life-block"><h4>审核操作历史</h4><p v-if="detail.eventsLimited" class="sub">最多展示最近 100 条审核操作。</p><p v-if="!detail.events.length" class="sub">暂无审核操作。</p><article v-for="e in detail.events" :key="e.id" class="version-row"><div><strong>{{e.revisionId}} · {{labels[e.fromState]}} → {{labels[e.toState]}}</strong><p>{{e.note||'无备注'}}</p><p class="sub">{{new Date(e.createdAt).toLocaleString()}}</p></div></article></section>
  </article><p v-else class="sub">选择章节查看审核状态与版本历史。</p>
 </div>
</section>
</template>
<style scoped>
.lifecycle{min-width:0}.life-metrics{display:grid;grid-template-columns:repeat(auto-fit,minmax(95px,1fr));gap:8px;margin:12px 0}.life-metrics button{display:grid;gap:4px;white-space:normal}.life-metrics strong{font-size:20px}.life-metrics span{font-size:12px;font-weight:400}.lifecycle .row{flex-wrap:wrap;gap:8px}.lifecycle .row input:not([type=checkbox]){flex:1;min-width:150px}.life-workspace{display:grid;grid-template-columns:minmax(180px,250px) minmax(0,1fr);gap:16px;margin-top:12px}.life-index{width:auto;padding:0;border:0;background:transparent;display:block;min-width:0;max-height:680px;overflow:auto}.life-row.quiet{display:grid;text-align:left;gap:4px;width:100%;white-space:normal;padding:10px;border-bottom:1px solid #8884}.life-row small{font-weight:400}.lifecycle .selected{background:#5268d815;color:#4056bd}.life-detail{min-width:0;overflow-wrap:anywhere}.life-block{border-top:1px solid #8884;margin:12px 0;padding:8px 0}.life-block label{display:grid;gap:4px;margin:8px 0}.life-block .row input[type=checkbox]{width:auto;flex:none}.diff{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:8px}.diff pre{white-space:pre-wrap;overflow-wrap:anywhere;max-height:340px;overflow:auto;padding:8px;background:#8881;font-size:12px}.version-row{display:flex;align-items:flex-start;justify-content:space-between;gap:10px;border-top:1px solid #8883;padding:8px 0}.version-row p{margin:4px 0}@media(max-width:850px){.life-workspace,.diff{grid-template-columns:1fr}.life-index{max-height:260px}}
</style>
