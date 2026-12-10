<script setup lang="ts">
import {computed,onBeforeUnmount,ref,watch} from 'vue';
type Entry={word:string;phonetic:string;meaning:string;examples:{text:string;translation:string}[];synonyms:string[];antonyms:string[]};
const props=defineProps<{word:string}>();
const open=ref(false),busy=ref(false),loaded=ref(false),error=ref(''),entry=ref<Entry|null>(null);
const tab=ref<'meaning'|'phonetic'|'examples'|'related'>('meaning');
const tabs=[{id:'meaning',label:'释义'},{id:'phonetic',label:'音标'},{id:'examples',label:'例句'},{id:'related',label:'近反义词'}] as const;
const term=computed(()=>props.word.trim());
const trigger=ref<HTMLButtonElement|null>(null);
const appUrl=computed(()=>term.value?'eudic://dict/'+encodeURIComponent(term.value):'eudic://');
const webUrl=computed(()=> 'https://dict.eudic.net/dicts/en/'+encodeURIComponent(term.value));
function isEntry(value:unknown):value is Entry{if(!value||typeof value!=='object')return false;const v=value as Partial<Entry>;return typeof v.word==='string'&&typeof v.phonetic==='string'&&typeof v.meaning==='string'&&Array.isArray(v.examples)&&v.examples.every(e=>e&&typeof e.text==='string'&&typeof e.translation==='string')&&Array.isArray(v.synonyms)&&v.synonyms.every(s=>typeof s==='string')&&Array.isArray(v.antonyms)&&v.antonyms.every(s=>typeof s==='string')}
let controller:AbortController|null=null,epoch=0;
function reset(){epoch++;controller?.abort();controller=null;open.value=false;busy.value=false;loaded.value=false;error.value='';entry.value=null;tab.value='meaning'}
watch(term,reset);onBeforeUnmount(reset);
async function query(){
 if(busy.value||!term.value)return;
 const word=term.value,version=++epoch;
 controller=new AbortController();busy.value=true;error.value='';loaded.value=false;entry.value=null;
 try{
  const r=await fetch('/api/dictionary/eudic/lookup',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({word}),signal:controller.signal});
  const data=await r.json().catch(()=>null);if(version!==epoch||word!==term.value)return;
  if(!r.ok)throw Error(typeof data?.message==='string'?data.message:'欧路查词失败（HTTP '+r.status+'）');
  if(!data||!Object.hasOwn(data,'entry')||(data.entry!==null&&!isEntry(data.entry)))throw Error('词典响应格式异常');
  entry.value=data.entry;loaded.value=true;
 }catch(e){if(version===epoch)error.value=e instanceof Error?e.message:'欧路查词失败'}
 finally{if(version===epoch){busy.value=false;controller=null}}
}
function close(){open.value=false;trigger.value?.focus({preventScroll:true})}
function toggle(){if(open.value){close();return}open.value=true;if(!loaded.value&&!busy.value)void query()}
function onKey(e:KeyboardEvent){if(e.key==='Escape'&&open.value){e.preventDefault();close()}}
</script>
<template>
 <section class="eudic-lookup" @keydown.stop="onKey">
  <button ref="trigger" type="button" class="eudic-trigger" :aria-expanded="open" :disabled="!term" :title="'使用欧路词典查询 '+term" @click.stop="toggle">
   <svg viewBox="0 0 32 32" width="22" height="22" aria-hidden="true"><rect width="32" height="32" rx="7" fill="#26785d"/><path d="M7 8h8c2 0 3 1 3 3v14c-1-2-3-2-5-2H7zM25 8h-5v15h5z" fill="#fff"/><path d="M9.5 12h4.5M9.5 15h4.5M9.5 18h3" stroke="#26785d" stroke-width="1.3" stroke-linecap="round"/></svg>
   <span>欧路词典</span><span aria-hidden="true">{{open?'⌃':'⌄'}}</span>
  </button>
  <div v-if="open" class="eudic-card" aria-label="欧路词典查词结果">
   <header class="eudic-window"><span class="eudic-dots" aria-hidden="true"><i></i><i></i><i></i></span><span>dictionary.json</span><button type="button" class="eudic-close" aria-label="关闭欧路词典" @click.stop="toggle">×</button></header>
   <div class="eudic-body">
    <div class="eudic-endpoint"><b>GET</b> <span>/api/open/v1/dicts/explain</span><small> · 实验接入</small></div>
    <div class="eudic-title"><strong lang="en">{{entry?.word||term}}</strong><span v-if="entry?.phonetic">{{entry.phonetic}}</span></div>
    <div v-if="busy" class="eudic-loading" role="status" aria-label="正在查询欧路词典"><div class="eudic-skeleton" aria-hidden="true"><i></i><i></i><i></i><div><b></b><b></b><b></b><b></b></div></div><span class="eudic-sr">正在查询欧路词典</span></div>
    <div v-else-if="error" role="alert" class="eudic-status">{{error}} <button type="button" class="quiet" @click.stop="query">重试</button></div>
    <p v-else-if="loaded&&!entry" class="eudic-status">欧路词典暂无此词的查询结果。</p>
    <template v-else-if="entry">
     <p class="eudic-meaning">{{entry.meaning}}</p>
     <div class="eudic-tabs" role="group" aria-label="词典资料"><button v-for="t in tabs" :key="t.id" type="button" :aria-pressed="tab===t.id" @click.stop="tab=t.id">{{t.label}}</button></div>
     <div v-if="tab==='phonetic'" class="eudic-detail">{{entry.phonetic||'接口未返回音标'}}</div>
     <div v-if="tab==='examples'" class="eudic-detail"><p v-if="!entry.examples.length">接口未返回例句</p><div v-for="(e,i) in entry.examples" :key="i" class="eudic-example"><p lang="en">{{e.text}}</p><p v-if="e.translation">{{e.translation}}</p></div></div>
     <div v-if="tab==='related'" class="eudic-detail"><p>近义词：{{entry.synonyms.join(' · ')||'接口未返回'}}</p><p>反义词：{{entry.antonyms.join(' · ')||'接口未返回'}}</p></div>
    </template>
   </div>
   <footer class="eudic-footer"><span>● 欧路词典</span><div class="eudic-links"><a :href="appUrl" title="需要已安装支持该协议的欧路词典">打开 App ↗</a><a :href="webUrl" target="_blank" rel="noopener noreferrer">网页词典 ↗</a><a href="https://my.eudic.net/OpenAPI/Doc_Api_Dict_Translation" target="_blank" rel="noopener noreferrer">接口文档 ↗</a></div></footer>
  </div>
 </section>
</template>
<style scoped>
.eudic-lookup{min-width:0;margin:4px 0 8px;text-align:left}.eudic-trigger{display:inline-flex;align-items:center;gap:6px;min-height:32px;padding:4px 8px;background:transparent;border:1px solid #9bb6aa80;border-radius:7px;color:inherit;font-size:12px;font-weight:600;cursor:pointer}.eudic-trigger svg{flex:none}.eudic-card{width:100%;max-width:560px;margin-top:8px;border:1px solid #dfe5ed;border-radius:14px;overflow:hidden;color:#172438;background:#fff;box-shadow:0 2px 12px #17243809;font-size:14px}.eudic-window,.eudic-footer{display:flex;align-items:center;gap:8px;justify-content:space-between;background:#f6f8fb;padding:9px 12px;color:#64748b;font-size:12px}.eudic-window{font-family:monospace;border-bottom:1px solid #e6eaf0}.eudic-dots{display:flex;gap:5px}.eudic-dots i{width:7px;height:7px;background:#f3a3a3;border-radius:50%}.eudic-dots i:nth-child(2){background:#ead18d}.eudic-dots i:nth-child(3){background:#9bd3b8}.eudic-close{margin:0;padding:0 4px;background:transparent;border:0;color:#64748b;font-size:18px;line-height:1}.eudic-body{padding:16px;max-height:360px;overflow:auto;overscroll-behavior:contain}.eudic-endpoint{font-family:monospace;color:#64748b;font-size:12px;overflow-wrap:anywhere}.eudic-endpoint b{color:#208468}.eudic-title{display:flex;flex-wrap:wrap;gap:10px;align-items:baseline;margin:16px 0 12px}.eudic-title strong{font-size:clamp(25px,5vw,42px);line-height:1.15;overflow-wrap:anywhere}.eudic-title span{font-size:14px;color:#75859a}.eudic-meaning,.eudic-status,.eudic-detail{white-space:pre-wrap;overflow-wrap:anywhere;line-height:1.65;margin:10px 0;color:#45566c}.eudic-tabs{display:flex;flex-wrap:wrap;gap:6px;margin-top:16px}.eudic-tabs button{margin:0;padding:6px 9px;border:1px solid transparent;border-radius:6px;background:#eef3fc;color:#657b99;font-size:12px}.eudic-tabs button[aria-pressed=true]{background:#e1eaf9;border-color:#b9cbe6;color:#314b72}.eudic-detail{border-top:1px solid #e6eaf0;padding-top:8px;font-size:13px}.eudic-example{padding:6px 0;border-bottom:1px solid #e6eaf0}.eudic-example p{margin:3px 0}.eudic-footer{border-top:1px solid #e6eaf0;background:#fff}.eudic-footer span{color:#277d61}.eudic-footer a{color:#64748b}.eudic-footer{flex-wrap:wrap}.eudic-links{display:flex;gap:9px;flex-wrap:wrap}.eudic-endpoint small{font-size:10px}
.eudic-skeleton{display:grid;gap:10px;margin:14px 0}.eudic-skeleton i,.eudic-skeleton b{display:block;border-radius:5px;background:#e9eef5;animation:eudic-pulse 1.4s ease-in-out infinite alternate}.eudic-skeleton i{height:14px;width:86%}.eudic-skeleton i:nth-child(2){width:64%}.eudic-skeleton i:nth-child(3){width:43%}.eudic-skeleton>div{display:flex;gap:6px;margin-top:6px;flex-wrap:wrap}.eudic-skeleton b{width:45px;height:27px}.eudic-sr{position:absolute;width:1px;height:1px;overflow:hidden;clip-path:inset(50%);white-space:nowrap}@keyframes eudic-pulse{from{opacity:.55}to{opacity:1}}@media(prefers-reduced-motion:reduce){.eudic-skeleton i,.eudic-skeleton b{animation:none}}
</style>
