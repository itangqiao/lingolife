<script setup lang="ts">
import { ref, watch } from 'vue';
const props=defineProps<{bankId:string;revision:number}>();
type Batch={id:string;bankId:string;bankName:string;submitted:number;created:number;duplicates:number;updatedWords:number;createdAt:string};
type Detail=Batch&{items:{wordId:string;wordText:string;part:string;meaning:string;example:string;senseId:string|null;outcome:string}[];partChanges:{wordId:string;before:string;after:string}[]};
const open=ref(false),all=ref(false),page=ref(1),total=ref(0),rows=ref<Batch[]>([]),busy=ref(false),error=ref('');
const detail=ref<Detail|null>(null),detailBusy=ref(false),detailError=ref('');
let version=0,detailVersion=0;
async function read<T>(path:string):Promise<T>{
 const response=await fetch('/api'+path);
 if(!response.ok)throw Error('读取建卡历史失败');
 return response.json();
}
function closeDetail(){detailVersion++;detail.value=null;detailBusy.value=false;detailError.value=''}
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
watch(()=>[open.value,all.value,props.bankId,props.revision],()=>{page.value=1;void load()});
function move(delta:number){if(busy.value||page.value+delta<1||(delta>0&&page.value*20>=total.value))return;page.value+=delta;void load()}
async function show(id:string){
 const v=++detailVersion;detail.value=null;detailError.value='';detailBusy.value=true;
 try{const data=await read<Detail>('/vocabulary/curation-history/'+encodeURIComponent(id));if(v===detailVersion)detail.value=data}
 catch(e){if(v===detailVersion)detailError.value=e instanceof Error?e.message:'读取失败'}finally{if(v===detailVersion)detailBusy.value=false}
}
</script>
<template>
 <section class="history">
  <div class="row"><strong>建卡历史</strong><button type="button" class="quiet" :aria-expanded="open" @click="open=!open">{{open?'收起':'查看历史'}}</button></div>
  <template v-if="open">
   <p class="sub">记录功能上线后的成功提交，包含重复跳过和词性摘要更新；历史内容保留提交时快照。</p>
   <label><input v-model="all" type="checkbox"> 所有词库（含已移除的词库）</label>
   <p v-if="busy" role="status">正在读取…</p><p v-if="error" role="alert">{{error}} <button type="button" class="quiet" @click="load">重试</button></p>
   <p v-if="!busy&&!error&&!rows.length" class="sub">暂无已记录的批次。</p>
   <article v-for="row in rows" :key="row.id" class="batch row"><div><strong>{{row.bankName}}</strong><small>{{new Date(row.createdAt).toLocaleString()}}</small><p>提交 {{row.submitted}} · 新增 {{row.created}} · 跳过 {{row.duplicates}} · 更新词条 {{row.updatedWords}}</p></div><button type="button" class="quiet" @click="show(row.id)">详情</button></article>
   <div v-if="total" class="row"><button type="button" class="quiet" :disabled="busy||page===1" @click="move(-1)">上一页</button><span class="sub">第 {{page}} / {{Math.ceil(total/20)}} 页 · {{total}} 批</span><button type="button" class="quiet" :disabled="busy||page*20>=total" @click="move(1)">下一页</button></div>
   <p v-if="detailBusy" role="status">读取批次详情…</p><p v-if="detailError" role="alert">{{detailError}}</p>
   <section v-if="detail" class="details">
    <div class="row"><strong>{{detail.bankName}} · 批次详情</strong><button type="button" class="quiet" @click="closeDetail">关闭</button></div>
    <p class="sub">批次 ID：{{detail.id}}</p>
    <article v-for="(item,index) in detail.items" :key="index" class="batch"><strong>{{item.wordText}} · {{item.part}}</strong><span> · {{item.outcome==='created'?'新增':'重复跳过'}}</span><p>{{item.meaning}}</p><small v-if="item.example">{{item.example}}</small></article>
    <details v-if="detail.partChanges.length"><summary>词性摘要变更（{{detail.partChanges.length}}）</summary><p v-for="change in detail.partChanges" :key="change.wordId">{{detail.items.find(item=>item.wordId===change.wordId)?.wordText||change.wordId}}：{{change.before||'空'}} → {{change.after}}</p></details>
   </section>
  </template>
 </section>
</template>
<style scoped>
.history{border:1px solid #8884;border-radius:8px;padding:12px;margin:12px 0}.row{display:flex;align-items:center;justify-content:space-between;gap:8px;flex-wrap:wrap}.batch{border-top:1px solid #8883;padding:8px 0;overflow-wrap:anywhere}.batch p{margin:4px 0}.batch small{display:block;color:var(--muted,#777)}.sub{font-size:.82rem;color:var(--muted,#777)}.details{max-height:460px;overflow:auto;border:1px solid #8884;border-radius:8px;padding:10px;margin-top:10px}
</style>
