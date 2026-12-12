<script setup lang="ts">
import LoadingSkeleton from '../../../components/LoadingSkeleton.vue';
import { onBeforeRouteLeave } from 'vue-router';
import {computed,onMounted,onUnmounted,ref,watch} from 'vue';
import LayeredSentenceReading from '../../reading/components/LayeredSentenceReading.vue';
type Node={id:string;parent:string|null;start:number;end:number;label:string;note:string};
type Analysis={core:string;translation:string;chunks:string[];nodes:Node[]};
type Summary={id:string;sentence:string;title:string;source:string;version:number;archivedAt:string|null;updatedAt:string};
type Entry=Summary&{tokens:string[];analysis:Analysis|null};
type Revision={version:number;data:Analysis;createdAt:string};
type Page={items:Summary[];total:number;page:number};
const props=defineProps<{initialLessonId?:string}>();
const emit=defineEmits<{back:[];busy:[value:boolean]}>();
const items=ref<Summary[]>([]),total=ref(0),page=ref(1),query=ref(''),appliedQuery=ref(''),archived=ref(false);
const entry=ref<Entry|null>(null),versions=ref<Revision[]>([]),historyOpen=ref(false),viewVersion=ref<number|null>(null),viewAnalysis=ref<Analysis|null>(null);
const draft=ref<Analysis|null>(null),version=ref(0),selected=ref(''),expanded=ref<string[]>([]);
const createOpen=ref(false),sentence=ref(''),title=ref(''),source=ref('');
const parent=ref<string|null>(null),start=ref(0),end=ref(1),label=ref(''),note=ref(''),editingNode=ref<string|null>(null);
const provider=ref<'api'|'codex'>('codex'),consent=ref(false),loading=ref(true),busy=ref(false),error=ref(''),notice=ref('');
const readingOpen=ref(false),readingBusy=ref(false);
const displayed=computed(()=>draft.value||viewAnalysis.value||entry.value?.analysis||null);
const selectedNode=computed(()=>displayed.value?.nodes.find(n=>n.id===selected.value));
const tree=computed(()=>{
 const nodes=displayed.value?.nodes||[],rows:{node:Node;depth:number;children:boolean}[]=[];
 function walk(p:string|null,depth:number){for(const node of nodes.filter(n=>n.parent===p)){const children=nodes.some(n=>n.parent===node.id);rows.push({node,depth,children});if(children&&expanded.value.includes(node.id))walk(node.id,depth+1)}}
 walk(null,0);return rows;
});
const descendants=(id:string,nodes:Node[])=>{const ids=new Set([id]);for(const node of nodes)if(node.parent&&ids.has(node.parent))ids.add(node.id);return ids};
const parents=computed(()=>{const nodes=draft.value?.nodes||[];const excluded=editingNode.value?descendants(editingNode.value,nodes):new Set<string>();return nodes.filter(n=>!excluded.has(n.id))});
const pages=computed(()=>Math.max(1,Math.ceil(total.value/30)));
const preview=computed(()=>entry.value?.tokens.slice(start.value,end.value).join('').trim()||'');
let active=true,epoch=0;
watch(()=>busy.value||readingBusy.value,v=>emit('busy',v),{flush:'sync'});
async function api<T>(path:string,body?:unknown):Promise<T>{
 const r=await fetch('/api/personal-sentences'+path,body===undefined?{}:{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify(body)});
 const data=await r.json();if(!r.ok)throw Error(Array.isArray(data.message)?data.message.join('；'):data.message||'请求失败');return data;
}
function fail(e:unknown){if(active)error.value=e instanceof Error?e.message:'操作失败'}
async function load(){
 const token=++epoch;loading.value=true;error.value='';
 try{const data=await api<Page>('?q='+encodeURIComponent(appliedQuery.value)+'&archived='+String(archived.value)+'&page='+page.value);if(!active||token!==epoch)return;items.value=data.items;total.value=data.total;if(page.value>pages.value){page.value=pages.value;void load()}}
 catch(e){if(active&&token===epoch)fail(e)}finally{if(active&&token===epoch)loading.value=false}
}
function search(){page.value=1;appliedQuery.value=query.value;void load()}
function changePage(n:number){page.value=n;void load()}
function resetEditor(){parent.value=null;start.value=0;end.value=1;label.value='';note.value='';editingNode.value=null}
function adopt(row:Entry){readingOpen.value=false;readingBusy.value=false;entry.value=row;draft.value=null;viewAnalysis.value=null;viewVersion.value=null;selected.value='';expanded.value=[];versions.value=[];historyOpen.value=false;consent.value=false;resetEditor()}
async function open(id:string){if(busy.value)return;busy.value=true;error.value='';notice.value='';try{const row=await api<Entry>('/'+encodeURIComponent(id));if(active)adopt(row)}catch(e){fail(e)}finally{if(active)busy.value=false}}
async function create(){
 if(busy.value||!sentence.value.trim())return;busy.value=true;error.value='';notice.value='';
 try{const row=await api<Entry>('',{sentence:sentence.value,title:title.value,source:source.value});if(active){adopt(row);createOpen.value=false;sentence.value='';title.value='';source.value='';notice.value='已打开收藏；同句已有记录时保留原资料。'}}
 catch(e){fail(e)}finally{if(active)busy.value=false}
}
async function collect(id:string){
 busy.value=true;error.value='';notice.value='';
 try{const row=await api<Entry>('/collect',{lessonId:id});if(active){adopt(row);notice.value='已打开收藏；已有同句时保留原解析。'}}
 catch(e){fail(e)}finally{if(active)busy.value=false}
}
function hasUnsavedWork(){return busy.value||readingBusy.value||!!draft.value}
function canLeave(){return !busy.value&&!readingBusy.value&&(!draft.value||window.confirm('放弃尚未保存的解析草稿？'))}
defineExpose({allowLeave:canLeave,hasUnsavedWork});
onBeforeRouteLeave(canLeave);
function toList(){if(!canLeave())return;entry.value=null;draft.value=null;viewAnalysis.value=null;viewVersion.value=null;createOpen.value=false;notice.value='';void load()}
function back(){if(readingOpen.value)return;if(canLeave())emit('back')}
function clone(a:Analysis):Analysis{return {core:a.core,translation:a.translation,chunks:[...a.chunks],nodes:a.nodes.map(n=>({...n}))}}
function begin(a:Analysis|null){if(!entry.value||entry.value.archivedAt||busy.value)return;version.value=entry.value.version;draft.value=a?clone(a):{core:'',translation:'',chunks:[...entry.value.tokens],nodes:[]};viewAnalysis.value=null;viewVersion.value=null;selected.value='';expanded.value=draft.value.nodes.map(n=>n.id);resetEditor();error.value=''}
function cancelDraft(){if(!canLeave())return;draft.value=null;resetEditor();selected.value='';expanded.value=[];notice.value='';error.value=''}
function edit(node:Node){editingNode.value=node.id;parent.value=node.parent;start.value=node.start;end.value=node.end;label.value=node.label;note.value=node.note}
function addNode(){
 if(!draft.value||!entry.value)return;error.value='';
 if(!label.value.trim()||start.value>=end.value||start.value<0||end.value>entry.value.tokens.length){error.value='请选择有效的词段范围和句法标签';return}
 const id=editingNode.value||crypto.randomUUID(),p=parent.value,nodes=draft.value.nodes;
 const ancestor=p?nodes.find(n=>n.id===p):null;
 if(p&&(!ancestor||start.value<ancestor.start||end.value>ancestor.end||start.value===ancestor.start&&end.value===ancestor.end)){error.value='子范围必须严格包含于父节点范围内';return}
 if(nodes.some(n=>n.id!==id&&n.parent===p&&n.start<end.value&&start.value<n.end)){error.value='同级节点不能重叠';return}
 if(nodes.some(n=>n.parent===id&&(n.start<start.value||n.end>end.value||n.start===start.value&&n.end===end.value))){error.value='修改后的范围必须包含原子节点';return}
 const row={id,parent:p,start:start.value,end:end.value,label:label.value.trim(),note:note.value.trim()};
 const candidate=editingNode.value?nodes.map(n=>n.id===id?row:n):[...nodes,row];
 // Parent-first ordering is required by the server, regardless of edit order.
 const sorted:Node[]=[];function walk(p:string|null){for(const n of candidate.filter(x=>x.parent===p).sort((a,b)=>a.start-b.start)){sorted.push(n);walk(n.id)}}walk(null);
 if(sorted.length!==candidate.length||sorted.length>60){error.value='节点关系无效或超过60个节点';return}
 draft.value.nodes=sorted;expanded.value=sorted.map(n=>n.id);selected.value=id;resetEditor();
}
function remove(node:Node){if(!draft.value||!window.confirm('移除此节点及其子节点？保存前可放弃草稿。'))return;const ids=descendants(node.id,draft.value.nodes);draft.value.nodes=draft.value.nodes.filter(n=>!ids.has(n.id));selected.value='';resetEditor()}
function toggle(id:string){expanded.value=expanded.value.includes(id)?expanded.value.filter(x=>x!==id):[...expanded.value,id]}
function choose(node:Node){selected.value=node.id}
async function save(){
 if(!draft.value||!entry.value||busy.value)return;
 if(editingNode.value||label.value.trim()||note.value.trim()){error.value='请先加入或更新当前节点，再保存解析。';return}
 busy.value=true;error.value='';notice.value='';
 try{const row=await api<Entry>('/'+encodeURIComponent(entry.value.id)+'/analysis',{version:version.value,analysis:draft.value});if(active){adopt(row);notice.value='已保存解析版本 '+row.version+'，旧版本保留。'}}
 catch(e){fail(e)}finally{if(active)busy.value=false}
}
async function suggest(){
 if(!entry.value||entry.value.archivedAt||busy.value||!consent.value||draft.value)return;busy.value=true;error.value='';notice.value='';
 try{const result=await api<{version:number;analysis:Analysis}>('/'+encodeURIComponent(entry.value.id)+'/suggest',{provider:provider.value,consent:true});if(active){version.value=result.version;draft.value=clone(result.analysis);viewAnalysis.value=null;viewVersion.value=null;selected.value='';expanded.value=draft.value.nodes.map(n=>n.id);resetEditor();consent.value=false;notice.value='AI 草稿已生成，请核对语义与句法后保存。'}}
 catch(e){fail(e)}finally{if(active)busy.value=false}
}
async function showHistory(){if(!entry.value||busy.value||draft.value)return;busy.value=true;error.value='';try{const rows=await api<Revision[]>('/'+encodeURIComponent(entry.value.id)+'/versions');if(active){versions.value=rows;historyOpen.value=true}}catch(e){fail(e)}finally{if(active)busy.value=false}}
function showVersion(row:Revision){viewAnalysis.value=row.data;viewVersion.value=row.version;selected.value='';expanded.value=[]}
async function archive(){
 if(!entry.value||busy.value||draft.value)return;const next=!entry.value.archivedAt;if(next&&!window.confirm('归档此句？原文和历史解析将保留。'))return;
 busy.value=true;error.value='';notice.value='';
 try{const row=await api<Entry>('/'+encodeURIComponent(entry.value.id)+'/archive',{archived:next});if(active){adopt(row);notice.value=next?'已归档。':'已恢复收藏。'}}
 catch(e){fail(e)}finally{if(active)busy.value=false}
}
onMounted(()=>{if(props.initialLessonId){loading.value=false;void collect(props.initialLessonId)}else void load()});onUnmounted(()=>{active=false;epoch++;emit('busy',false)});
</script>
<template>
<section class="personal-sentence" aria-label="个人长难句收藏">
 <div class="section-title"><div><h2>个人长难句收藏</h2><p class="sub">保留原句、来源及每次解析版本。</p></div><button type="button" class="quiet" :disabled="busy||readingOpen||readingBusy" @click="back">返回长难句工作台</button></div>
 <p v-if="error" role="alert" class="error">{{error}}</p><p v-if="notice" role="status" class="sub">{{notice}}</p>
 <template v-if="!entry">
  <div class="row controls"><button type="button" :disabled="busy" @click="createOpen=!createOpen">{{createOpen?'收起录入':'录入英文句子'}}</button><button type="button" class="quiet" :disabled="busy||loading" @click="load">刷新</button></div>
  <form v-if="createOpen" class="detail" @submit.prevent="create"><label>英文原句<textarea v-model="sentence" maxlength="2000" rows="4" :disabled="busy" required placeholder="粘贴需要精读的英文句子"></textarea></label><label>标题<input v-model="title" maxlength="120" :disabled="busy" placeholder="可选"></label><label>来源<input v-model="source" maxlength="500" :disabled="busy" placeholder="文章名称、页码或网址（自填）"></label><p class="sub">最多 2000 字符及 180 个词段；原句精确去重。</p><button type="submit" :disabled="busy||!sentence.trim()">保存收藏</button></form>
  <form class="row controls" @submit.prevent="search"><input v-model="query" maxlength="200" aria-label="搜索收藏" placeholder="搜索原句、标题、来源" :disabled="busy"><button type="submit" :disabled="busy||loading">搜索</button><label><input type="checkbox" v-model="archived" :disabled="busy||loading" @change="search">查看归档</label></form>
  <LoadingSkeleton v-if="loading&&!items.length" layout="list" label="正在读取收藏" /><LoadingSkeleton v-else-if="loading" layout="lines" :rows="1" label="正在读取所选范围，保留上次结果"/><p v-if="!items.length&&!loading&&!busy" class="sub">当前没有收藏句。</p>
  <div class="catalog"><button v-for="row in items" :key="row.id" type="button" class="quiet" :disabled="busy||loading" @click="open(row.id)"><strong>{{row.title||'未命名句子'}}</strong><span lang="en">{{row.sentence}}</span><small>{{row.source||'未填写来源'}} · {{row.version?'解析 v'+row.version:'待解析'}}</small></button></div>
  <div class="row controls"><button type="button" class="quiet" :disabled="busy||loading||page<=1" @click="changePage(page-1)">上一页</button><span>{{page}} / {{pages}} · {{total}} 条</span><button type="button" class="quiet" :disabled="busy||loading||page>=pages" @click="changePage(page+1)">下一页</button></div>
 </template>
 <template v-else>
  <LayeredSentenceReading v-if="readingOpen&&displayed" :key="entry.id+':'+(viewVersion??entry.version)" :sentence-id="entry.id" :title="entry.title" :source="entry.source" :version="viewVersion??entry.version" :analysis="displayed" :archived="!!entry.archivedAt" @back="readingOpen=false" @busy="readingBusy=$event"/>
  <article v-else class="detail">
   <div class="row controls"><h3>{{entry.title||'个人收藏句'}}</h3><span class="sub">{{entry.archivedAt?'已归档':'收藏中'}} · {{entry.version?'已保存 v'+entry.version:'待解析'}}</span><button class="quiet" type="button" :disabled="busy" @click="toList">返回收藏目录</button><button class="quiet" type="button" :disabled="busy||!!draft" @click="archive">{{entry.archivedAt?'恢复收藏':'归档'}}</button></div>
   <p class="sub">来源：{{entry.source||'未填写'}}</p>
   <p class="original" lang="en"><span v-for="(token,i) in entry.tokens" :key="i" :class="{highlight:selectedNode&&i>=selectedNode.start&&i<selectedNode.end}">{{token}}</span></p>
   <div v-if="!draft" class="row controls"><button v-if="displayed&&entry.version" type="button" :disabled="busy" @click="readingOpen=true">开始分层精读</button><button v-if="!entry.archivedAt" type="button" :disabled="busy" @click="begin(displayed)">{{displayed?'编辑此解析':'手动标注'}}</button><button type="button" class="quiet" :disabled="busy||!entry.version" @click="showHistory">历史解析版本</button><button v-if="viewVersion!==null" type="button" class="quiet" @click="viewVersion=null;viewAnalysis=null;selected='';expanded=[]">查看最新版本</button></div>
   <div v-if="historyOpen&&!draft" class="history"><small>最近 30 个版本</small><button v-for="row in versions" :key="row.version" type="button" class="quiet" :aria-pressed="viewVersion===row.version" @click="showVersion(row)">v{{row.version}} · {{new Date(row.createdAt).toLocaleString()}}</button></div>
   <p v-if="viewVersion!==null&&!draft" class="sub">当前查看历史 v{{viewVersion}}；编辑后保存为新版本。</p>
   <template v-if="draft">
    <h4>编辑解析草稿</h4><label>简化主干<textarea v-model="draft.core" maxlength="2000" rows="2" :disabled="busy"></textarea></label><label>中文译文<textarea v-model="draft.translation" maxlength="2000" rows="3" :disabled="busy"></textarea></label>
    <div class="detail editor"><h4>{{editingNode?'编辑节点':'新增节点'}}</h4><label>父节点<select v-model="parent" :disabled="busy"><option :value="null">根层节点</option><option v-for="n in parents" :key="n.id" :value="n.id">{{n.label}} · {{entry.tokens.slice(n.start,n.end).join('').trim()}}</option></select></label>
     <div class="range"><label>起始词段<select v-model.number="start" :disabled="busy"><option v-for="(token,i) in entry.tokens" :key="i" :value="i">{{i+1}} · {{token.trim()}}</option></select></label><label>结束词段（含）<select v-model.number="end" :disabled="busy"><option v-for="(token,i) in entry.tokens" :key="i" :value="i+1">{{i+1}} · {{token.trim()}}</option></select></label></div>
     <p class="sub" lang="en">选中：{{preview||'请选择有效范围'}}</p><label>句法标签<input v-model="label" maxlength="60" :disabled="busy" placeholder="如主句、主语、关系从句"></label><label>解释<textarea v-model="note" maxlength="600" rows="2" :disabled="busy"></textarea></label><div class="row controls"><button type="button" :disabled="busy" @click="addNode">{{editingNode?'更新节点':'加入节点'}}</button><button v-if="editingNode" type="button" class="quiet" :disabled="busy" @click="resetEditor">取消节点编辑</button></div>
    </div>
   </template>
   <template v-else-if="displayed"><p v-if="displayed.core"><strong>简化主干：</strong> <span lang="en">{{displayed.core}}</span></p><p v-if="displayed.translation">{{displayed.translation}}</p></template>
   <template v-if="displayed">
    <div class="row controls"><h4>句法结构</h4><button type="button" class="quiet" @click="expanded=displayed?.nodes.map(n=>n.id)||[]">全部展开</button><button type="button" class="quiet" @click="expanded=[];selected=''">收起层级</button></div>
    <div class="tree"><div v-for="row in tree" :key="row.node.id" class="tree-row" :style="{paddingLeft:Math.min(row.depth,6)*12+'px'}"><button v-if="row.children" type="button" class="quiet expander" :aria-expanded="expanded.includes(row.node.id)" :aria-label="(expanded.includes(row.node.id)?'收起':'展开')+row.node.label" @click="toggle(row.node.id)">{{expanded.includes(row.node.id)?'−':'+'}}</button><span v-else class="expander"></span><button class="quiet node" type="button" :aria-pressed="selected===row.node.id" @click="choose(row.node)"><small>{{row.node.label}}</small><span lang="en">{{entry.tokens.slice(row.node.start,row.node.end).join('').trim()}}</span></button><template v-if="draft"><button type="button" class="quiet" :disabled="busy" @click="edit(row.node)">编辑</button><button type="button" class="quiet" :disabled="busy" @click="remove(row.node)">移除</button></template></div></div>
    <p v-if="selectedNode" class="note" role="status"><strong>{{selectedNode.label}}</strong> · {{selectedNode.note||'暂无解释'}}</p>
   </template>
   <div v-if="draft" class="row controls"><button type="button" :disabled="busy||!draft.nodes.length" @click="save">确认并保存新版本</button><button type="button" class="quiet" :disabled="busy" @click="cancelDraft">放弃草稿</button></div>
   <section v-if="!draft&&!entry.archivedAt" class="detail"><h4>可选 AI 辅助解析</h4><p class="sub">仅发送当前英文原句与词段。模型可能误判，也可能消耗额度；草稿生成后需人工核对。</p><label>模型来源<select v-model="provider" :disabled="busy"><option value="codex">Codex CLI</option><option value="api">已配置第三方 API</option></select></label><label class="consent"><input type="checkbox" v-model="consent" :disabled="busy">同意向所选模型发送本句</label><button type="button" :disabled="busy||!consent" @click="suggest">{{busy?'处理中…':'生成待审核草稿'}}</button></section>
  </article>
 </template>
 <p class="sub">自填来源由用户核对。解析版本记录结构与解释，暂不自动判分或修改词汇星级。</p>
</section>
</template>
<style scoped>
.personal-sentence{min-width:0;overflow-wrap:anywhere}.controls{align-items:center;flex-wrap:wrap;gap:8px;margin:8px 0}.controls h3,.controls h4{margin:0}.detail,.note{border:1px solid #8884;border-radius:8px;padding:12px;margin:12px 0}.detail label{display:grid;gap:4px;margin:8px 0;min-width:0}.detail .consent{display:flex;align-items:center;gap:6px}.detail input:not([type=checkbox]),.detail textarea,.detail select{width:100%;box-sizing:border-box;min-width:0}.detail textarea{resize:vertical}.range{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:8px}.catalog,.history,.tree{display:grid;gap:8px;margin:12px 0}.catalog button,.node{display:grid;gap:4px;text-align:left;white-space:normal;overflow-wrap:anywhere}.original{font-size:1.2rem;line-height:1.8;white-space:pre-wrap}.highlight{background:#b38b483b;text-decoration:underline;text-decoration-thickness:2px;text-underline-offset:4px}.tree-row{display:flex;gap:5px;align-items:flex-start;flex-wrap:wrap}.expander{flex:0 0 28px;min-width:28px;padding:4px}.node{flex:1;min-width:100px}.personal-sentence button[aria-pressed=true]{outline:2px solid currentColor;outline-offset:-2px}.error{color:#b42318}@media(max-width:520px){.range{grid-template-columns:1fr}}
</style>
