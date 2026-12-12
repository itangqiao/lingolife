<script setup lang="ts">
import {computed,nextTick,onMounted,ref} from 'vue';
import StudioWorldEventEditor from './StudioWorldEventEditor.vue';
const emit=defineEmits<{busy:[value:boolean];dirty:[value:boolean]}>();
type Type='role-scenario'|'world-character'|'world-event'|'life-place'|'life-activity'|'listening-lesson';
type Item={id:string;type:Type;typeLabel:string;title:string;level:string|null;chapterId:string|null;chapterIndex:number|null;parentId:string|null;parentLabel:string|null;content:unknown;relationCount:number;historyCount:number;historyExtraCount:number;relationHealthy:boolean;lifecycle:'legacy-live';updatedAt:null};
type Page={items:Item[];total:number;page:number;pages:number;pageSize:number;summary:{type:Type;label:string;total:number}[];readOnly:boolean;notice:string};
type Detail=Item&{related:{id:string;label:string}[];relationshipAudit:{healthy:boolean;relatedRecords:number;learningHistoryRecords:number;learningHistoryBreakdown:{sessionsOrDecisionsOrActionsOrAttempts:number;intensiveDictations:number};policy:string}};
const types:[Type,string][]=[['role-scenario','角色对话情景'],['world-character','世界角色'],['world-event','世界事件'],['life-place','生活地点'],['life-activity','生活活动'],['listening-lesson','故事听力']];
const type=ref<Type|'all'>('all'),level=ref(''),chapterId=ref(''),query=ref(''),page=ref(1),result=ref<Page|null>(null),selected=ref<Detail|null>(null),busy=ref(false),error=ref(''),worldEditor=ref(false);
const totalPages=computed(()=>result.value?.pages??1);
async function request<T>(path:string):Promise<T>{
 const response=await fetch('/api/cms/story'+path,{headers:{'X-Lingo-Local-Studio':'1'}});
 const data=await response.json().catch(()=>null);
 if(!response.ok)throw Error(Array.isArray(data?.message)?data.message.join('；'):data?.message||'互动内容读取失败');
 return data as T;
}
async function load(target=1){
 if(busy.value)return;busy.value=true;error.value='';
 try{
  const params=new URLSearchParams({page:String(target),pageSize:'25',type:type.value==='all'?'':type.value,level:level.value,chapterId:chapterId.value.trim(),q:query.value.trim()});
  result.value=await request<Page>('/interactive-assets?'+params.toString());page.value=result.value.page;
 }catch(e){error.value=e instanceof Error?e.message:'互动内容读取失败'}finally{busy.value=false}
}
async function open(item:Item){
 if(busy.value)return;busy.value=true;error.value='';
 selected.value=null;
 try{
  const detail=await request<Detail>('/interactive-assets/'+encodeURIComponent(item.type)+'/'+encodeURIComponent(item.id));
  if(detail.type!==item.type||detail.id!==item.id)throw Error('详情与所选内容不匹配，请刷新目录。');
  selected.value=detail;
 }
 catch(e){error.value=e instanceof Error?e.message:'详情读取失败'}finally{busy.value=false}
}
function search(){if(busy.value)return;selected.value=null;void load(1)}
function changePage(next:number){if(next<1||next>totalPages.value||busy.value)return;selected.value=null;void load(next)}
function contentText(value:unknown){return JSON.stringify(value,null,2)}
const initialEventId=ref<string>(),directory=ref<HTMLElement|null>(null),globalEntry=ref<HTMLButtonElement|null>(null);
function openWorldEditor(id?:string){
 if(busy.value)return;
 initialEventId.value=id;
 worldEditor.value=true;
}
async function closeWorldEditor(){
 const returnToRow=!!initialEventId.value;
 worldEditor.value=false;
 initialEventId.value=undefined;
 emit('dirty',false);
 emit('busy',false);
 await nextTick();
 const row=returnToRow?directory.value?.querySelector<HTMLButtonElement>('tr.chosen .interactive-name'):null;
 (row??globalEntry.value)?.focus();
}
onMounted(()=>{void load()});
</script>
<template>
<StudioWorldEventEditor v-if="worldEditor" :initial-event-id="initialEventId" @close="closeWorldEditor" @busy="emit('busy',$event)" @dirty="emit('dirty',$event)" />
<section v-show="!worldEditor" ref="directory" class="interactive-assets" aria-label="互动学习内容资产">
 <header class="interactive-heading"><div><h3>互动内容资产</h3><p>六类 PostgreSQL 内容实体 · 世界事件已接入版本工作台</p></div><div class="interactive-heading-actions"><button type="button" class="quiet" :disabled="busy" ref="globalEntry" @click="openWorldEditor()">世界事件版本管理</button><button type="button" class="quiet" :disabled="busy" @click="search">刷新</button></div></header>
 <p v-if="error" class="interactive-error" role="alert">{{error}}</p>
 <p class="interactive-notice">目录用于统一盘点与关系审计。世界事件已支持独立版本编辑、审核、发布和恢复；其他五类内容继续保持只读。</p>
 <div v-if="result" class="interactive-summary" aria-label="互动内容数量">
  <button v-for="entry in result.summary" :key="entry.type" type="button" :disabled="busy" :aria-pressed="type===entry.type" @click="type=type===entry.type?'all':entry.type;search()"><strong>{{entry.total.toLocaleString('zh-CN')}}</strong><span>{{entry.label}}</span></button>
 </div>
 <form class="interactive-filters" @submit.prevent="search">
  <input v-model="query" aria-label="搜索互动内容" placeholder="搜索名称、内容、ID">
  <select v-model="type" aria-label="内容类型"><option value="all">全部内容类型</option><option v-for="entry in types" :key="entry[0]" :value="entry[0]">{{entry[1]}}</option></select>
  <select v-model="level" aria-label="学习等级"><option value="">全部等级</option><option v-for="item in ['A1','A2','B1','B2','C1','C2']" :key="item" :value="item">{{item}}</option></select>
  <input v-model="chapterId" aria-label="章节 ID" placeholder="章节 ID">
  <button type="submit" :disabled="busy">搜索</button><button type="button" class="quiet" :disabled="busy" @click="type='all';level='';chapterId='';query='';search()">清除</button>
 </form>
 <div class="interactive-layout" :class="{'has-detail':selected}">
  <div class="interactive-table-wrap">
   <table class="interactive-table"><thead><tr><th>内容名称</th><th>类型</th><th>等级</th><th>所属内容</th><th>关联数</th><th>学习记录</th><th>关系</th></tr></thead>
    <tbody><tr v-for="item in result?.items??[]" :key="item.type+':'+item.id" :class="{chosen:selected?.id===item.id&&selected?.type===item.type}">
     <td><button type="button" class="interactive-name" :disabled="busy" @click="open(item)">{{item.title}}</button><small>{{item.id}}</small></td>
     <td>{{item.typeLabel}}</td><td>{{item.level||'—'}}</td><td>{{item.parentLabel||item.chapterId||'—'}}</td>
     <td>{{item.relationCount.toLocaleString('zh-CN')}}</td><td>{{(item.historyCount+item.historyExtraCount).toLocaleString('zh-CN')}}</td><td><span :class="item.relationHealthy?'healthy':'broken'">{{item.relationHealthy?'完整':'需核查'}}</span></td>
    </tr><tr v-if="!result?.items.length"><td colspan="7" class="interactive-empty">{{busy?'正在读取…':'当前筛选没有记录。'}}</td></tr></tbody>
   </table>
  </div>
  <aside v-if="selected" class="interactive-detail" aria-label="互动内容详情">
   <header><div><h4>{{selected.title}}</h4><small>{{selected.typeLabel}} · {{selected.id}}</small></div><button type="button" class="quiet" @click="selected=null">关闭</button></header>
   <button v-if="selected.type==='world-event'" type="button" :disabled="busy" @click="openWorldEditor(selected.id)">编辑此事件</button>
   <dl><dt>等级</dt><dd>{{selected.level||'—'}}</dd><dt>章节 ID</dt><dd>{{selected.chapterId||'—'}}</dd><dt>关联对象</dt><dd>{{selected.parentLabel||'—'}} <small v-if="selected.parentId">{{selected.parentId}}</small></dd><dt>关联记录</dt><dd>{{selected.relationCount}}</dd><dt>学习历史记录</dt><dd>{{selected.relationshipAudit.learningHistoryRecords}} <small>角色会话/决策/行动/答题 {{selected.relationshipAudit.learningHistoryBreakdown.sessionsOrDecisionsOrActionsOrAttempts}} · 听写 {{selected.relationshipAudit.learningHistoryBreakdown.intensiveDictations}}</small></dd><dt>关系完整性</dt><dd>{{selected.relationshipAudit.healthy?'通过':'存在关联缺口'}}</dd></dl>
   <section><h5>原始内容数据（只读）</h5><pre>{{contentText(selected.content)}}</pre></section>
   <section><h5>关联对象</h5><p v-for="item in selected.related" :key="item.id">{{item.label}} · {{item.id}}</p><p v-if="!selected.related.length">此类型没有独立父级关联记录。</p></section>
   <p class="interactive-history-note">{{selected.relationshipAudit.policy}}</p>
  </aside>
 </div>
 <footer v-if="result" class="interactive-footer"><span>匹配 {{result.total.toLocaleString('zh-CN')}} 项 · 第 {{result.page}} / {{result.pages}} 页 · 每页 {{result.pageSize}} 项</span><div><button type="button" class="quiet" :disabled="busy||page<=1" @click="changePage(page-1)">上一页</button><button type="button" class="quiet" :disabled="busy||page>=totalPages" @click="changePage(page+1)">下一页</button></div></footer>
</section>
</template>
<style scoped>
.interactive-assets{min-width:0;font-size:14px}.interactive-heading{display:flex;align-items:center;justify-content:space-between;gap:10px}.interactive-heading-actions{display:flex;gap:6px;flex-wrap:wrap}.interactive-heading h3{font-size:16px;margin:0 0 3px}.interactive-heading p{margin:0;color:#667085;font-size:13px}.interactive-notice{margin:9px 0;padding:8px 10px;border-left:2px solid #8994ad;background:#f7f8fa;color:#596579;font-size:13px;line-height:1.5}.interactive-error{color:#b42318}.interactive-summary{display:grid;grid-template-columns:repeat(6,minmax(0,1fr));border:1px solid #e2e5e9;border-radius:6px;overflow:hidden;margin:10px 0}.interactive-summary button{display:flex;flex-direction:column;gap:3px;align-items:flex-start;padding:8px 10px;border:0;border-right:1px solid #e2e5e9;background:#fff;text-align:left;min-width:0}.interactive-summary button:last-child{border:0}.interactive-summary button[aria-pressed=true]{background:#f1f3ff;color:#354db4}.interactive-summary strong{font-size:19px;font-variant-numeric:tabular-nums}.interactive-summary span{font-size:12px;color:#667085;overflow-wrap:anywhere}.interactive-filters{display:flex;gap:6px;flex-wrap:wrap;margin:9px 0}.interactive-filters input,.interactive-filters select,.interactive-filters button{min-width:0;min-height:34px;padding:6px 9px;border:1px solid #d8dde5;border-radius:5px;background:#fff;font-size:13px}.interactive-filters input:first-child{flex:1 1 190px}.interactive-filters input{flex:0 1 160px}.interactive-filters select{flex:0 1 140px}.interactive-layout{display:grid;grid-template-columns:minmax(0,1fr);gap:12px;min-width:0}.interactive-layout.has-detail{grid-template-columns:minmax(0,1fr) minmax(320px,420px)}.interactive-table-wrap{min-width:0;overflow:auto;border:1px solid #e2e5e9;border-radius:5px}.interactive-table{width:100%;min-width:780px;border-collapse:collapse;text-align:left;font-size:13px}.interactive-table th,.interactive-table td{padding:8px 9px;border-bottom:1px solid #e9ecf0;vertical-align:top;white-space:nowrap}.interactive-table th{background:#f7f8fa;color:#667085;font-weight:500}.interactive-table td:first-child{white-space:normal;min-width:190px}.interactive-name{border:0;padding:0;background:none;color:#344dbb;font:inherit;font-weight:600;text-align:left;cursor:pointer}.interactive-table small{display:block;color:#7b8492;font-size:11px;overflow-wrap:anywhere;margin-top:2px}.interactive-table tr.chosen{background:#f1f3ff}.interactive-empty{text-align:center;padding:28px!important;color:#667085}.healthy{color:#28734b}.broken{color:#b54708}.interactive-detail{min-width:0;border:1px solid #e2e5e9;border-radius:6px;padding:11px;overflow-wrap:anywhere}.interactive-detail>header{display:flex;justify-content:space-between;gap:8px;border-bottom:1px solid #e9ecf0;padding-bottom:8px}.interactive-detail h4{font-size:16px;margin:0 0 3px}.interactive-detail header small{color:#667085}.interactive-detail dl{display:grid;grid-template-columns:100px minmax(0,1fr);gap:7px;margin:10px 0;font-size:13px}.interactive-detail dt{color:#667085}.interactive-detail dd{margin:0;min-width:0}.interactive-detail dd small{display:block;color:#667085}.interactive-detail section{border-top:1px solid #e9ecf0;padding-top:9px;margin-top:9px}.interactive-detail h5{font-size:13px;margin:0 0 6px}.interactive-detail pre{max-height:300px;overflow:auto;padding:9px;background:#f7f8fa;border-radius:5px;font-size:12px;white-space:pre-wrap;overflow-wrap:anywhere}.interactive-history-note{color:#667085;font-size:12px;line-height:1.5}.interactive-footer{display:flex;justify-content:space-between;align-items:center;gap:8px;flex-wrap:wrap;margin-top:8px;color:#667085;font-size:12px}.interactive-footer>div{display:flex;gap:6px}.interactive-footer button{padding:5px 9px;font-size:12px}@media(max-width:1100px){.interactive-layout.has-detail{grid-template-columns:minmax(0,1fr)}}@media(max-width:760px){.interactive-summary{grid-template-columns:repeat(3,minmax(0,1fr))}.interactive-summary button:nth-child(3){border-right:0}.interactive-summary button:nth-child(-n+3){border-bottom:1px solid #e2e5e9}.interactive-filters input:first-child{flex-basis:100%}.interactive-table{min-width:720px}.interactive-detail dl{grid-template-columns:85px minmax(0,1fr)}}
</style>
