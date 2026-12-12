<script setup lang="ts">
import LoadingSkeleton from '../../shared/components/LoadingSkeleton.vue';
import {computed,onMounted,ref,watch} from 'vue';
import {useRoute} from 'vue-router';
type Fields={meaning?:string;part?:string;phonetic?:string};
type Reference={snapshotId:string;values:Fields;token:string;sourceUrl:string;attribution:string};
type Row={id:string;text:string;meaning:string;part:string;phonetic:string;rank:number|null;lookups:number;reference:Reference|null};
type Item={wordId:string;expectedText:string;mode:'dictionary'|'manual';snapshotId?:string;token?:string;meaning?:string;part?:string;phonetic?:string};
const emit=defineEmits<{refresh:[]}>();
const open=ref(false),busy=ref(false),error=ref(''),notice=ref(''),page=ref(1),total=ref(0),rows=ref<Row[]>([]),selected=ref<string[]>([]),manual=ref<{row:Row;meaning:string;part:string;phonetic:string}|null>(null);
const candidates=computed(()=>rows.value.filter(r=>r.reference));
const route=useRoute(),scope=ref<{snapshotId:string;band:string}|null>(null);
function routeScope(){const q=route.query;return q.pool==='maintenance'&&typeof q.snapshot==='string'&&typeof q.band==='string'&&/^([1-9]|10)$/.test(q.band)?{snapshotId:q.snapshot,band:q.band}:null}
function openScope(){const next=routeScope();if(!next||busy.value||manual.value||selected.value.length)return;scope.value=next;open.value=true;rows.value=[];total.value=0;void load(1)}
onMounted(openScope);watch(()=>[route.query.pool,route.query.snapshot,route.query.band],openScope);
function clearScope(){if(busy.value||manual.value||selected.value.length)return;scope.value=null;rows.value=[];total.value=0;void load(1)}
async function request<T>(path:string,body?:unknown):Promise<T>{const r=await fetch('/api/vocabulary/breadth/fill'+path,body===undefined?undefined:{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify(body)});const data=await r.json();if(!r.ok)throw Error(Array.isArray(data.message)?data.message.join('；'):data.message||'请求失败');return data}
async function load(next=1){
 if(busy.value||manual.value||selected.value.length)return;
 busy.value=true;error.value='';
 try{const params=new URLSearchParams({page:String(next),...(scope.value??{})});const data=await request<{page:number;total:number;items:Row[]}>('?'+params);page.value=data.page;total.value=data.total;rows.value=data.items}catch(e){error.value=e instanceof Error?e.message:'读取失败'}finally{busy.value=false}
}
function toggle(){open.value=!open.value;if(open.value&&!rows.value.length)void load()}
function choose(row:Row){manual.value={row,meaning:'',part:'',phonetic:''};error.value='';notice.value=''}
async function apply(items:Item[]){
 if(busy.value||!items.length)return;
 busy.value=true;error.value='';notice.value='';
 try{const data=await request<{words:number;meaning:number;part:number;phonetic:number}>('',{items});selected.value=[];manual.value=null;notice.value='补全 '+data.words+' 词 · 释义 '+data.meaning+' · 词性 '+data.part+' · 音标 '+data.phonetic;emit('refresh')}catch(e){error.value=e instanceof Error?e.message:'保存失败'}finally{busy.value=false}
 if(!selected.value.length&&!manual.value)await load(1)
}
function saveSelected(){
 if(!selected.value.length||manual.value)return;
 const items=rows.value.flatMap(r=>selected.value.includes(r.id)&&r.reference?[{wordId:r.id,expectedText:r.text,mode:'dictionary' as const,snapshotId:r.reference.snapshotId,token:r.reference.token}]:[]);
 if(items.length!==selected.value.length)return;
 if(window.confirm('确认保存已审核的 '+items.length+' 项词典释义及空白词性、音标？'))void apply(items)
}
function saveManual(){
 const m=manual.value;if(!m||!m.meaning.trim())return;
 void apply([{wordId:m.row.id,expectedText:m.row.text,mode:'manual',meaning:m.meaning,part:m.part,phonetic:m.phonetic}]);
}
defineExpose({hasUnsavedWork:()=>busy.value||!!manual.value||selected.value.length>0,allowLeave:()=>!busy.value&&(!manual.value&&!selected.value.length||window.confirm('离开补全工作台？未保存审核将丢失。'))});
</script>
<template><section class="panel fill-panel" data-breadth-detail><div class="row"><h2>生词资料快速补全</h2><button class="quiet" :disabled="busy" :aria-expanded="open" @click="toggle">{{open?'收起':'展开补全'}}</button></div>
<template v-if="open"><p class="sub">优先处理近30日查词较多的生词，其次书面词频。匹配已导入的精确词头词典参考，可审核后批量填入空白释义、词性与音标。无参考时手动录入；已有资料、星级及学习历史保持原样。</p>
<div v-if="scope" class="row"><strong>第 {{scope.band}} 高频梯度 · {{scope.snapshotId.slice(-8)}}</strong><button class="quiet" :disabled="busy||!!manual||!!selected.length" @click="clearScope">查看全部待补词</button></div><div class="row fill-controls"><strong>{{total}} 个待补释义词条</strong><button class="quiet" :disabled="busy||!!manual||!!selected.length" @click="load(1)">刷新</button><button class="quiet" :disabled="busy||!!manual||!candidates.length" @click="selected=candidates.map(r=>r.id)">勾选本页全部 {{candidates.length}} 项词典候选</button><button class="quiet" :disabled="busy||!selected.length" @click="selected=[]">清空勾选</button><button :disabled="busy||!!manual||!selected.length" @click="saveSelected">确认补全 {{selected.length}} 项</button></div>
<LoadingSkeleton v-if="busy&&!rows.length" layout="list" label="读取待补释义"/><LoadingSkeleton v-else-if="busy" layout="lines" :rows="1" label="读取或保存中，保留当前词条"/><p v-if="notice" role="status">{{notice}}</p><p v-if="error" role="alert" class="notice error">{{error}}</p>
<p v-if="!rows.length&&!busy" class="sub">当前暂无待补释义词条。</p>
<article v-for="row in rows" :key="row.id" class="fill-row"><div class="row"><strong>{{row.text}}</strong><span class="sub">近30日查词 {{row.lookups}} 次<template v-if="row.rank!==null"> · #{{row.rank}}</template></span></div><p v-if="row.part||row.phonetic" class="sub">已有资料 {{row.part}} {{row.phonetic}}</p>
<label v-if="row.reference" class="candidate"><input type="checkbox" v-model="selected" :value="row.id" :disabled="busy||!!manual"><span><strong>{{row.reference.values.part||''}}</strong> {{row.reference.values.meaning}} <span class="sub">{{row.reference.values.phonetic||''}}</span></span></label><p v-if="row.reference" class="sub"><a :href="row.reference.sourceUrl" target="_blank" rel="noopener noreferrer">ECDICT 参考</a> · {{row.reference.snapshotId.slice(-8)}}</p><p v-else class="sub">暂无可用精确词头参考；可手动补充，或使用已有 ECDICT 导入工具重新匹配新增词。</p>
<button class="quiet" :disabled="busy||!!manual||!!selected.length" @click="choose(row)">手动补全</button>
<form v-if="manual?.row.id===row.id" class="manual-fill" @submit.prevent="saveManual"><label>中文释义 <textarea v-model="manual.meaning" maxlength="2000" required></textarea></label><label v-if="!row.part">词性 <input v-model="manual.part" maxlength="100"></label><label v-if="!row.phonetic">音标 <input v-model="manual.phonetic" maxlength="200"></label><div class="row"><button :disabled="busy||!manual.meaning.trim()">保存</button><button type="button" class="quiet" :disabled="busy" @click="manual=null">取消</button></div></form></article>
<div v-if="total>30" class="row"><button :disabled="busy||!!manual||!!selected.length||page<=1" @click="load(page-1)">上一页</button><span>{{page}} / {{Math.ceil(total/30)}}</span><button :disabled="busy||!!manual||!!selected.length||page*30>=total" @click="load(page+1)">下一页</button></div>
<p class="sub">选中词典候选即审核该释义组；自动补全仅使用已保存参考。当前 ECDICT 导入按个人词库词头匹配，新增阅读词可能需要重新导入源 CSV 才有候选。</p></template></section></template>
<style scoped>.fill-panel,.fill-row,.manual-fill{display:grid;gap:8px}.fill-panel h2,.fill-panel p{margin:0}.fill-controls,.fill-row .row{flex-wrap:wrap}.fill-row{border-top:1px solid #8883;padding:10px 0;justify-items:start}.candidate{display:flex;align-items:start;gap:8px;white-space:pre-wrap;overflow-wrap:anywhere}.candidate input{width:auto;margin-top:4px;flex-shrink:0}.manual-fill{width:100%;padding:8px;border:1px solid #8883;border-radius:6px}.manual-fill label{display:grid;gap:4px}.manual-fill input,.manual-fill textarea{width:100%;box-sizing:border-box}</style>
