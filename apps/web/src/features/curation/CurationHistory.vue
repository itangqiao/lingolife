<script setup lang="ts">
import LoadingSkeleton from '../../shared/components/LoadingSkeleton.vue';
import { ref, watch } from 'vue';
const props=defineProps<{bankId:string;revision:number;standalone?:boolean;disabled?:boolean}>();
const emit=defineEmits<{archived:[];busy:[value:boolean]}>();
type Batch={id:string;bankId:string;bankName:string;submitted:number;created:number;duplicates:number;updatedWords:number;createdAt:string;undoneAt:string|null};
type Detail=Batch&{items:{wordId:string;wordText:string;part:string;meaning:string;example:string;senseId:string|null;outcome:string}[];partChanges:{wordId:string;before:string;after:string}[]};
const open=ref(!!props.standalone),all=ref(!!props.standalone),page=ref(1),total=ref(0),rows=ref<Batch[]>([]),busy=ref(false),error=ref('');
const detail=ref<Detail|null>(null),detailBusy=ref(false),detailError=ref('');
type UndoPlan={rows:{senseId:string;wordText:string;part:string;meaning:string;reason:string}[];eligible:string[];token:string};
const undo=ref<UndoPlan|null>(null),undoBusy=ref(false),undoError=ref(''),undoNotice=ref('');
defineExpose({isUndoPending:()=>undoBusy.value});
let version=0,detailVersion=0;
async function read<T>(path:string,init?:RequestInit):Promise<T>{
 const response=await fetch('/api'+path,init);
 if(!response.ok){const body=await response.json().catch(()=>null);throw Error(typeof body?.message==='string'?body.message:'请求失败，请刷新后重试')}
 return response.json();
}
function closeDetail(){undo.value=null;undoError.value='';detailVersion++;detail.value=null;detailBusy.value=false;detailError.value=''}
async function load(){
 const v=++version;closeDetail();rows.value=[];total.value=0;error.value='';busy.value=false;
 if(!open.value||(!all.value&&!props.bankId))return;
 busy.value=true;
 try{
  const q=new URLSearchParams({page:String(page.value)});if(!all.value)q.set('bankId',props.bankId);
  const data=await read<{total:number;page:number;items:Batch[]}>('/vocabulary/curation-history?'+q);
  if(v!==version)return;
  rows.value=data.items;total.value=data.total;
 }catch(e){if(v===version)error.value=e instanceof Error?e.message:'读取失败'}finally{if(v===version)busy.value=false}
}
watch(()=>[open.value,all.value,props.bankId,props.revision],()=>{page.value=1;void load()},{immediate:true});
watch(undoBusy,v=>emit('busy',v),{flush:'sync'});
function move(delta:number){if(props.disabled||undoBusy.value||busy.value||page.value+delta<1||(delta>0&&page.value*20>=total.value))return;page.value+=delta;void load()}
async function show(id:string){
 if(props.disabled||undoBusy.value)return;
 const v=++detailVersion;undo.value=null;undoError.value='';detail.value=null;detailError.value='';detailBusy.value=true;
 try{const data=await read<Detail>('/vocabulary/curation-history/'+encodeURIComponent(id));if(v===detailVersion)detail.value=data}
 catch(e){if(v===detailVersion)detailError.value=e instanceof Error?e.message:'读取失败'}finally{if(v===detailVersion)detailBusy.value=false}
}
async function previewUndo(){
 if(props.disabled||!detail.value||undoBusy.value||detail.value.undoneAt)return;
 const id=detail.value.id,v=detailVersion;undo.value=null;undoError.value='';undoBusy.value=true;
 try{const result=await read<UndoPlan>('/vocabulary/curation-history/'+encodeURIComponent(id)+'/undo-preview');if(v===detailVersion)undo.value=result}
 catch(e){if(v===detailVersion)undoError.value=e instanceof Error?e.message:'预检失败'}finally{undoBusy.value=false}
}
async function confirmUndo(){
 if(props.disabled||!detail.value||!undo.value?.eligible.length||undoBusy.value||detail.value.undoneAt)return;
 const id=detail.value.id,plan=undo.value;
 if(!window.confirm('归档 '+plan.eligible.length+' 条符合条件的义项？其余义项、历史和词性摘要保留。'))return;
 undoBusy.value=true;undoError.value='';undoNotice.value='';
 try{
  const result=await read<{archived:number;protected:number}>('/vocabulary/curation-history/'+encodeURIComponent(id)+'/undo',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({token:plan.token})});
  undoNotice.value='已归档 '+result.archived+' 条，保留受保护义项 '+result.protected+' 条。';undo.value=null;emit('archived');await load();
 }catch(e){undo.value=null;undoError.value=e instanceof Error?e.message:'撤销失败，请重新预检'}finally{undoBusy.value=false}
}
</script>
<template>
 <section class="history">
  <div class="row"><strong>建卡历史</strong><button type="button" class="quiet" :aria-expanded="open"  :disabled="disabled||undoBusy" @click="open=!open">{{open?'收起':'查看历史'}}</button></div>
  <template v-if="open">
   <p class="sub">记录功能上线后的成功提交，包含重复跳过和词性摘要更新；历史内容保留提交时快照。</p>
   <label><input v-model="all" type="checkbox" :disabled="standalone||disabled||undoBusy"> 所有词库（含已移除的词库）</label>
   <p v-if="undoNotice" role="status">{{undoNotice}}</p><p v-if="undoError" role="alert">{{undoError}}</p><LoadingSkeleton v-if="busy&&!rows.length" layout="list" label="正在读取批次" /><p v-if="error" role="alert">{{error}} <button type="button" class="quiet" @click="load">重试</button></p>
   <p v-if="!busy&&!error&&!rows.length" class="sub">暂无已记录的批次。</p>
   <article v-for="row in rows" :key="row.id" class="batch row"><div><strong>{{row.bankName}}</strong><small>{{new Date(row.createdAt).toLocaleString()}}{{row.undoneAt?' · 已执行撤销':''}}</small><p>提交 {{row.submitted}} · 新增 {{row.created}} · 跳过 {{row.duplicates}} · 更新词条 {{row.updatedWords}}</p></div><button type="button" class="quiet" :disabled="disabled||undoBusy" @click="show(row.id)">详情</button></article>
   <div v-if="total" class="row"><button type="button" class="quiet" :disabled="disabled||undoBusy||busy||page===1" @click="move(-1)">上一页</button><span class="sub">第 {{page}} / {{Math.ceil(total/20)}} 页 · {{total}} 批</span><button type="button" class="quiet" :disabled="disabled||undoBusy||busy||page*20>=total" @click="move(1)">下一页</button></div>
   <LoadingSkeleton v-if="detailBusy&&!detail" layout="lines" label="读取批次详情" /><p v-if="detailError" role="alert">{{detailError}}</p>
   <section v-if="detail" class="details">
    <div class="row"><strong>{{detail.bankName}} · 批次详情</strong><button type="button" class="quiet" :disabled="disabled||undoBusy" @click="closeDetail">关闭</button></div>
    <p class="sub">批次 ID：{{detail.id}}</p>
    <p v-if="detail.undoneAt" class="sub">已执行一次撤销。原义项可在个人义项库手动恢复。</p>
    <template v-else><button type="button" class="quiet" :disabled="disabled||undoBusy||!detail.created" @click="previewUndo">检查可撤销义项</button><section v-if="undo" class="batch"><p>可归档 {{undo.eligible.length}} 条 · 受保护 {{undo.rows.length-undo.eligible.length}} 条</p><p class="sub">仅归档本次新增且未经后续维护的义项；保留词性摘要和全部历史。每批只执行一次。</p><p v-for="row in undo.rows" :key="row.senseId">{{row.wordText}} · {{row.part}} · {{row.meaning}} — {{row.reason||'可归档'}}</p><button type="button" :disabled="disabled||undoBusy||!undo.eligible.length" @click="confirmUndo">确认归档可撤销义项</button></section></template>
    <article v-for="(item,index) in detail.items" :key="index" class="batch"><strong>{{item.wordText}} · {{item.part}}</strong><span> · {{item.outcome==='created'?'新增':'重复跳过'}}</span><p>{{item.meaning}}</p><small v-if="item.example">{{item.example}}</small></article>
    <details v-if="detail.partChanges.length"><summary>词性摘要变更（{{detail.partChanges.length}}）</summary><p v-for="change in detail.partChanges" :key="change.wordId">{{detail.items.find(item=>item.wordId===change.wordId)?.wordText||change.wordId}}：{{change.before||'空'}} → {{change.after}}</p></details>
   </section>
  </template>
 </section>
</template>
<style scoped>
.history{border:1px solid #8884;border-radius:8px;padding:12px;margin:12px 0}.row{display:flex;align-items:center;justify-content:space-between;gap:8px;flex-wrap:wrap}.batch{border-top:1px solid #8883;padding:8px 0;overflow-wrap:anywhere}.batch p{margin:4px 0}.batch small{display:block;color:var(--muted,#777)}.sub{font-size:.82rem;color:var(--muted,#777)}.details{max-height:460px;overflow:auto;border:1px solid #8884;border-radius:8px;padding:10px;margin-top:10px}
</style>
