<script setup lang="ts">
import { ref, watch } from 'vue';
const emit=defineEmits<{imported:[]}>();
const expanded=ref(false),text=ref(''),sourceName=ref('欧路熟词'),format=ref<'txt'|'csv'|'tsv'>('txt'),column=ref(1),header=ref(false),confirmed=ref(false),busy=ref(false),error=ref(''),notice=ref('');
type Preview={id:string;total:number;unique:number;duplicates:number;invalidCount:number;invalid:{row:number;value:string}[];existing:number;promote:number;create:number;unchanged:number;sample:string[];alreadyImported:boolean};
const preview=ref<Preview|null>(null);
watch([text,format,column,header,sourceName],()=>{preview.value=null;confirmed.value=false;notice.value=''});
async function readFile(event:Event){
 const file=(event.target as HTMLInputElement).files?.[0];if(!file)return;
 error.value='';
 try{
  if(file.size>2*1024*1024)throw Error('文件超过 2 MiB，请分批导出');
  let content=await file.text();
  if(file.name.toLowerCase().endsWith('.xml')){
   if(/<!DOCTYPE|<!ENTITY/i.test(content))throw Error('不支持包含 DTD 或实体的 XML');
   const doc=new DOMParser().parseFromString(content,'application/xml');
   if(doc.querySelector('parsererror'))throw Error('XML 格式错误');
   const words=Array.from(doc.querySelectorAll('word')).map(x=>x.textContent?.trim()??'').filter(Boolean);
   if(!words.length)throw Error('XML 未发现 word 元素，请导出 TXT/CSV 或转换为每行一词');
   content=words.join('\n');format.value='txt';column.value=1;header.value=false;
  }else{format.value=file.name.toLowerCase().endsWith('.csv')?'csv':file.name.toLowerCase().endsWith('.tsv')?'tsv':'txt';column.value=1;header.value=false}
  sourceName.value=file.name.slice(0,255);text.value=content;
 }catch(e){error.value=e instanceof Error?e.message:'文件读取失败'}finally{(event.target as HTMLInputElement).value=''}
}
const body=()=>({text:text.value,format:format.value,column:format.value==='txt'?0:column.value-1,header:header.value,sourceName:sourceName.value});
async function request<T>(path:string,data:unknown):Promise<T>{const r=await fetch('/api/vocabulary/known-import/'+path,{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify(data)});const result=await r.json();if(!r.ok)throw Error(Array.isArray(result.message)?result.message.join('；'):result.message||'请求失败');return result}
async function run(apply=false){
 if(busy.value||!text.value.trim())return;
 busy.value=true;error.value='';notice.value='';
 try{
  if(!apply){preview.value=await request<Preview>('preview',body());confirmed.value=false}
  else if(preview.value&&confirmed.value&&!preview.value.invalidCount){const result=await request<{created:number;promoted:number;unchanged:number;replayed:boolean}>('apply',{...body(),id:preview.value.id,confirmed:true});notice.value=result.replayed?'此熟词集合已导入，未重复修改。':'新增 '+result.created+' · 升至理解 '+result.promoted+' · 保留已有 '+result.unchanged;preview.value=null;confirmed.value=false;emit('imported')}
 }catch(e){error.value=e instanceof Error?e.message:'操作失败'}finally{busy.value=false}
}
</script>
<template><section class="known-import"><button type="button" class="quiet" :aria-expanded="expanded" @click="expanded=!expanded">{{expanded?'收起熟词导入':'导入欧路已认识词汇'}}</button>
 <template v-if="expanded"><h3>已认识词汇 · 文件导入</h3><p class="sub">仅导入你明确熟悉的词汇集合。已有更高星级、释义、复习记录保持不变；新词标为能理解，具体义项仍需独立学习。文件不会发送给第三方。</p>
 <label>选择 TXT / CSV / TSV / 含 word 元素的 XML <input type="file" accept=".txt,.csv,.tsv,.xml" :disabled="busy" @change="readFile"></label>
 <div class="row"><label>格式 <select v-model="format" :disabled="busy"><option value="txt">每行一词</option><option value="csv">CSV</option><option value="tsv">TSV</option></select></label><label v-if="format!=='txt'">单词列 <input type="number" min="1" max="101" v-model.number="column" :disabled="busy"></label><label><input type="checkbox" v-model="header" :disabled="busy"> 第一行为表头</label></div>
 <label>来源名称 <input v-model="sourceName" maxlength="255" :disabled="busy"></label><label>词汇内容 <textarea v-model="text" rows="6" maxlength="2000000" :disabled="busy" placeholder="apple&#10;maintain&#10;make a decision"></textarea></label>
 <button :disabled="busy||!text.trim()" @click="run()">预览并检查</button>
 <p v-if="error" role="alert" class="notice error">{{error}}</p><p v-if="notice" role="status">{{notice}}</p>
 <template v-if="preview"><p>共 {{preview.total}} 行 · {{preview.unique}} 个去重词汇 · {{preview.duplicates}} 重复 · {{preview.invalidCount}} 无效</p><p>新增 {{preview.create}} · 已有生词升星 {{preview.promote}} · 保持原星级 {{preview.unchanged}}</p><p class="sub">预览：{{preview.sample.join('、')}}</p><p v-for="e in preview.invalid" :key="e.row" class="sub">第 {{e.row}} 行：{{e.value||'缺少单词列'}}</p><p v-if="preview.alreadyImported" class="sub">相同规范化词集已导入；再次提交不会覆盖后续学习状态。</p><label><input type="checkbox" v-model="confirmed" :disabled="busy||!!preview.invalidCount"> 确认此列表全部是我已认识的词汇</label><button :disabled="busy||!confirmed||!!preview.invalidCount||!preview.unique" @click="run(true)">确认导入</button></template>
 </template></section></template>
<style scoped>.known-import{padding:12px 0}.known-import label{display:grid;gap:4px}.known-import textarea{width:100%;box-sizing:border-box}.known-import .row{flex-wrap:wrap;gap:10px}.known-import input[type=number]{width:6rem}</style>
