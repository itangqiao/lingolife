<script setup lang="ts">
import { computed, ref } from 'vue';
import { bankLabel } from '../model/vocabulary-tags';
type Field='part'|'meaning';
type Suggestion={field:Field;value:string;token:string;sources:{id:string;label:string;url:string;detail:string}[]};
type Preview={bankId:string|null;page:number;pageSize:number;total:number;rows:{wordId:string;text:string;suggestions:Suggestion[];gaps:{field:Field;reason:string}[]}[]};
const props=defineProps<{banks:{id:string;name:string}[]}>();
const emit=defineEmits<{saved:[]}>();
const expanded=ref(false),scope=ref(''),preview=ref<Preview|null>(null),selected=ref<string[]>([]),busy=ref(false),error=ref(''),notice=ref('');
const labels={part:'词性',meaning:'释义'} as const;
const candidates=computed(()=>preview.value?.rows.flatMap(row=>row.suggestions.map(s=>({...s,wordId:row.wordId})))||[]);
const items=computed(()=>candidates.value.filter(s=>selected.value.includes(s.token)).map(s=>({wordId:s.wordId,field:s.field,token:s.token})));
const pages=computed(()=>Math.max(1,Math.ceil((preview.value?.total||0)/(preview.value?.pageSize||50))));
const scopeMatches=computed(()=>!!preview.value&&(preview.value.bankId||'')===scope.value);
async function request<T>(path:string,init?:RequestInit):Promise<T>{
  const response=await fetch('/api'+path,{...init,headers:{'Content-Type':'application/json',...init?.headers}});
  if(!response.ok){const data=await response.json().catch(()=>null);throw new Error(Array.isArray(data?.message)?data.message.join('；'):data?.message||'请求失败')}
  return response.json();
}
async function read(page:number){
  const params=new URLSearchParams({page:String(page)});
  if(scope.value)params.set('bankId',scope.value);
  preview.value=null;selected.value=[];
  preview.value=await request<Preview>('/words/reference-backfill/preview?'+params.toString());
}
async function load(page=1){
  if(busy.value||selected.value.length&&!window.confirm('放弃尚未提交的选择并重新预览？'))return;
  busy.value=true;error.value='';notice.value='';
  try{await read(page)}catch(e){error.value=e instanceof Error?e.message:'预览失败'}finally{busy.value=false}
}
function selectAll(){selected.value=candidates.value.map(s=>s.token)}
async function apply(){
  if(busy.value||!scopeMatches.value||!items.value.length||items.value.length>100)return;
  if(!window.confirm('确认仅补全所选 '+items.value.length+' 个空字段？共享词条的其他词库也会看到更新。'))return;
  busy.value=true;error.value='';notice.value='';
  try{
    const result=await request<{updated:number;skipped:number}>('/words/reference-backfill/apply',{method:'POST',body:JSON.stringify({bankId:scope.value||undefined,items:items.value})});
    notice.value='已补全 '+result.updated+' 个字段；已变更或失效候选跳过 '+result.skipped+' 项。';
    emit('saved');await read(1);
  }catch(e){error.value=e instanceof Error?e.message:'操作失败'}finally{busy.value=false}
}
</script>
<template>
<section class="panel reference-backfill" aria-label="参考资料补全">
  <div class="section-title"><div><h2>参考资料补全</h2><p class="sub">根据数据库已有来源，预览并确认补全缺失词性和释义。</p></div><button type="button" class="quiet" :aria-expanded="expanded" @click="expanded=!expanded">{{expanded?'收起':'打开补全工作台'}}</button></div>
  <template v-if="expanded">
    <p class="sub">每页检查最多 50 个词条。词性采用精确词头的来源标签；释义要求已有人工审核证据且只有一个具体释义。音标、例句和多义词请继续人工维护。</p>
    <div class="row controls"><label>范围 <select v-model="scope" :disabled="busy"><option value="">全部词汇</option><option v-for="bank in props.banks" :key="bank.id" :value="bank.id">{{bankLabel(bank.name)}}</option></select></label><button type="button" :disabled="busy" @click="load()">预览可补资料</button></div>
    <p v-if="error" role="alert" class="sub">{{error}}</p><p v-if="notice" role="status">{{notice}}</p><p v-if="busy" class="sub" aria-live="polite">正在处理…</p>
    <p v-if="preview&&!scopeMatches" class="sub">范围已更改，请重新预览后再确认。</p>
    <template v-if="preview&&scopeMatches">
      <p class="sub">该范围共有 {{preview.total}} 个词条缺少词性或释义 · 本页 {{candidates.length}} 个可补字段。</p>
      <div class="row"><button type="button" class="quiet" :disabled="busy||!candidates.length" @click="selectAll">选择本页全部候选</button><button type="button" class="quiet" :disabled="busy||!selected.length" @click="selected=[]">清空选择</button></div>
      <p v-if="!preview.rows.length" class="sub">当前页暂无待补词条。</p>
      <article v-for="row in preview.rows" :key="row.wordId" class="reference-word">
        <strong>{{row.text}}</strong>
        <div v-for="candidate in row.suggestions" :key="candidate.token" class="reference-candidate">
          <label><input v-model="selected" type="checkbox" :value="candidate.token" :disabled="busy"> {{labels[candidate.field]}}：{{candidate.value}}</label>
          <details><summary>来源证据（{{candidate.sources.length}}）</summary><div v-for="source in candidate.sources" :key="source.id" class="sub"><a :href="source.url" target="_blank" rel="noopener noreferrer">{{source.label}}</a> · {{source.detail}}</div></details>
        </div>
        <p v-for="gap in row.gaps" :key="gap.field" class="sub">{{labels[gap.field]}} · {{gap.reason}}</p>
      </article>
      <div class="row footer"><button type="button" class="quiet" :disabled="busy||preview.page<=1" @click="load(preview.page-1)">上一页</button><span>第 {{preview.page}} / {{pages}} 页</span><button type="button" class="quiet" :disabled="busy||preview.page>=pages" @click="load(preview.page+1)">下一页</button><button type="button" :disabled="busy||!items.length||items.length>100" @click="apply">确认补全 {{items.length}} 个字段</button></div>
    </template>
  </template>
</section>
</template>
<style scoped>
.reference-backfill{min-width:0}
.controls{align-items:center;flex-wrap:wrap;margin:12px 0}
.controls label{display:flex;gap:8px;align-items:center;min-width:0}
.controls select{max-width:100%;min-width:0;font:inherit;padding:7px}
.reference-word{padding:12px 0;border-top:1px solid #8884}
.reference-word p{margin:5px 0}
.reference-candidate{padding:8px 0;overflow-wrap:anywhere}
.reference-candidate label{display:flex;align-items:flex-start;gap:6px}
.reference-candidate details{font-size:.8rem;margin-left:24px}
.reference-candidate summary{cursor:pointer}
.footer{flex-wrap:wrap;align-items:center;margin-top:12px}
</style>
