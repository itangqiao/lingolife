<script setup lang="ts">
import {computed,nextTick,ref,watch} from 'vue';
import {useRoute} from 'vue-router';
import {analyzeReadingPreview,previewProjection,previewPassage,MAX_PREVIEW_CHARS,type PreviewWord} from '../model/reading-preview';
const props=defineProps<{words:PreviewWord[];ready:boolean;saving:boolean}>();
const emit=defineEmits<{save:[title:string,text:string];reload:[]}>();
const route=useRoute();
const text=ref(''),title=ref(''),result=ref<ReturnType<typeof analyzeReadingPreview>|null>(null),error=ref(''),limit=ref(20),selected=ref<string[]>([]),expanded=ref(route.hash==='#reading-preview');
watch(()=>route.hash,hash=>{if(hash==='#reading-preview')expanded.value=true});
const showPassage=ref(true),highlightMode=ref<'all'|'selected'>('all'),focusedToken=ref(''),focusIndex=ref(0),passage=ref<HTMLElement|null>(null);
const parts=computed(()=>result.value?previewPassage(text.value,result.value.gaps):[]);
const selectedSet=computed(()=>new Set(selected.value));
const focusedOccurrences=computed(()=>result.value?.gaps.filter(g=>g.token===focusedToken.value)??[]);
const currentOffset=computed(()=>focusedOccurrences.value[focusIndex.value]?.start??-1);
async function locate(token:string,index=0){
 const occurrences=result.value?.gaps.filter(g=>g.token===token)??[];
 if(!occurrences.length)return;
 focusedToken.value=token;focusIndex.value=Math.max(0,Math.min(index,occurrences.length-1));showPassage.value=true;
 await nextTick();
 passage.value?.querySelector<HTMLElement>('[data-offset="'+currentOffset.value+'"]')?.scrollIntoView({block:'nearest',inline:'nearest'});
}
const rows=computed(()=>result.value?.candidates.slice(0,100)??[]);
const chosen=computed(()=>rows.value.filter(r=>selected.value.includes(r.token)));
const projected=computed(()=>result.value?previewProjection(result.value.tokens,result.value.counts.known,chosen.value):0);
const canSave=computed(()=>!!result.value?.tokens&&!!title.value.trim()&&!props.saving);
watch([text,()=>props.words,()=>props.ready],()=>{result.value=null;selected.value=[];error.value='';focusedToken.value='';focusIndex.value=0});
function choose(){selected.value=rows.value.slice(0,limit.value).map(r=>r.token)}
function analyze(){
 if(!props.ready||!text.value.trim())return;
 try{result.value=analyzeReadingPreview(text.value,props.words);error.value='';choose()}catch(e){result.value=null;error.value=e instanceof Error?e.message:'分析失败'}
}
function toggle(token:string,checked:boolean){if(checked){if(selected.value.length<50)selected.value=[...new Set([...selected.value,token])]}else selected.value=selected.value.filter(t=>t!==token)}
function save(){if(canSave.value)emit('save',title.value.trim(),text.value.trim())}
function hasUnsavedWork(){return props.saving||!!text.value.trim()||!!title.value.trim()}
function allowLeave(){return !props.saving&&(!hasUnsavedWork()||window.confirm('离开文章预览？未保存的文章将丢失。'))}
defineExpose({allowLeave,hasUnsavedWork});
</script>
<template>
 <section id="reading-preview" class="panel preview" aria-label="粘贴文章 · 词汇覆盖预检">
  <div class="preview-heading"><div><h2>文章词汇覆盖预检</h2><p class="sub">粘贴新闻、访谈或任意英文正文，先了解个人词库的精确词形覆盖。</p></div><button class="quiet" :aria-expanded="expanded" @click="expanded=!expanded">{{expanded?'收起':'开始分析 →'}}</button></div>
  <template v-if="expanded">
   <label class="preview-label">英文正文 <textarea v-model="text" :maxlength="MAX_PREVIEW_CHARS" :disabled="saving" rows="6" placeholder="Paste an English article here…"></textarea></label>
   <div class="row"><span class="sub">{{text.length.toLocaleString()}} / {{MAX_PREVIEW_CHARS.toLocaleString()}} 字符</span><button type="button" :disabled="saving||!ready||!text.trim()" @click="analyze">分析词汇覆盖</button><button v-if="!ready" class="quiet" @click="emit('reload')">重新读取词库</button><button class="quiet" :disabled="saving||!text" @click="text='';title=''">清空</button></div>
   <p v-if="!ready" class="sub" role="status">个人词库尚未成功加载。</p><p v-if="error" class="notice error" role="alert">{{error}}</p>
   <template v-if="result">
    <p v-if="!result.tokens" class="sub">正文中没有识别到英文词形。</p>
    <template v-else>
     <div class="preview-metrics"><div><span>英文总词次</span><strong>{{result.tokens}}</strong></div><div><span>不同词形</span><strong>{{result.unique}}</strong></div><div><span>精确已认识</span><strong>{{result.exactPercent}}%</strong></div></div>
     <div class="preview-track" aria-hidden="true"><span v-for="state in (['known','recorded','unassessed'] as const)" :key="state" :class="state" :style="{width:result.counts[state]/result.tokens*100+'%'}"></span></div>
     <div class="preview-legend"><span>已认识 {{result.counts.known}}</span><span>已收录待学 {{result.counts.recorded}}</span><span>未评估 {{result.counts.unassessed}}</span></div>
     <p class="sub">仅识别英文精确词形，忽略大小写和常见撇号差异。未评估包含词形变化及专名；覆盖率不等于全文理解率。</p>
     <section class="passage-section">
      <div class="preview-heading"><h3>原文词汇分布</h3><button type="button" class="quiet" :aria-expanded="showPassage" @click="showPassage=!showPassage">{{showPassage?'收起原文':'展开原文'}}</button></div>
      <template v-if="showPassage">
       <div class="row passage-tools"><label>标注 <select v-model="highlightMode"><option value="all">全部阅读缺口</option><option value="selected">仅标注学习清单</option></select></label><span class="gap-legend recorded-gap">已收录待学</span><span class="gap-legend unassessed-gap">未评估</span></div>
       <div v-if="focusedToken" class="row passage-focus"><strong>{{focusedToken}}</strong><span role="status" class="sub">第 {{focusIndex+1}} / {{focusedOccurrences.length}} 处</span><button type="button" class="quiet" :disabled="focusIndex===0" @click="locate(focusedToken,focusIndex-1)">上一处</button><button type="button" class="quiet" :disabled="focusIndex+1>=focusedOccurrences.length" @click="locate(focusedToken,focusIndex+1)">下一处</button><button type="button" class="quiet" @click="focusedToken='';focusIndex=0">取消定位</button></div>
       <div ref="passage" class="passage-body" role="region" aria-label="标注后的英文原文" tabindex="0"><template v-for="part in parts" :key="part.start"><mark v-if="part.gap" :data-offset="part.start" :class="{'recorded-gap':part.gap.state==='recorded'&&(highlightMode==='all'||selectedSet.has(part.gap.token)),'unassessed-gap':part.gap.state==='unassessed'&&(highlightMode==='all'||selectedSet.has(part.gap.token)),'focused-gap':part.start===currentOffset}">{{part.text}}</mark><template v-else>{{part.text}}</template></template></div>
       <p class="sub">保留正文的原始标点、大小写和换行。标注表示精确词形证据；选词与定位仅改变当前预览。</p>
      </template>
     </section>
     <template v-if="rows.length">
      <div class="preview-heading"><h3>优先学习清单</h3><label>选取前 <select v-model.number="limit" :disabled="saving" @change="choose"><option v-for="n in [10,20,30,50]" :key="n" :value="n">{{n}}</option></select> 词</label></div>
      <div class="projection"><span>已选 {{chosen.length}} 词 · 覆盖 {{chosen.reduce((n,r)=>n+r.count,0)}} 词次</span><strong>假设全部认识后 {{projected}}%</strong></div>
      <div class="preview-candidates"><article v-for="row in rows" :key="row.token" class="preview-row"><label><input type="checkbox" :checked="selected.includes(row.token)" :disabled="saving||(!selected.includes(row.token)&&selected.length>=50)" @change="toggle(row.token,($event.target as HTMLInputElement).checked)"><strong>{{row.token}}</strong></label><div><span class="sub">{{row.count}} 次 · {{row.state==='recorded'?'已收录待学':'未评估'}}</span><p v-if="row.word?.meaning">{{row.word.meaning}}</p><p class="sub">{{row.context}}</p></div><div class="preview-actions"><button type="button" class="quiet" @click="locate(row.token)">定位原文</button><RouterLink v-if="row.word" :to="{name:'words',query:{q:row.word.text}}">查看词条 →</RouterLink></div></article></div>
      <p class="sub">最多展示前 100 个词形，按本文词次排序。此处选取仅用于覆盖预测，正式雷达会重新计算并支持学习计划。</p>
     </template>
     <div class="preview-save"><h3>继续深度学习</h3><p class="sub">预检正文仅保留在当前页面。主动保存后，使用正式阅读雷达的词形映射、词典资料及持久学习计划。</p><label class="preview-label">材料名称 <input v-model="title" :disabled="saving" maxlength="200" placeholder="例如：BBC 新闻阅读"></label><button type="button" :disabled="!canSave" @click="save">{{saving?'保存中…':'保存正文并进入阅读雷达 →'}}</button></div>
    </template>
   </template>
  </template>
 </section>
</template>
<style scoped>
.preview{scroll-margin:16px;display:grid;gap:12px}.preview-heading{display:flex;align-items:center;justify-content:space-between;gap:10px;flex-wrap:wrap}.preview-heading h3,.preview-save h3{font-size:15px;margin:0}.preview-label{display:grid;gap:5px;font-size:13px}.preview-label textarea{margin:0}.preview-metrics{display:grid;grid-template-columns:repeat(3,minmax(0,1fr));gap:8px}.preview-metrics>div{display:grid;gap:6px;padding:10px;border:1px solid #e3e7ee;border-radius:8px;min-width:0}.preview-metrics span,.preview-legend{font-size:12px;color:#59677a}.preview-metrics strong{font-size:22px;font-variant-numeric:tabular-nums}.preview-track{display:flex;height:10px;border-radius:6px;overflow:hidden;background:#e3e7ee}.preview-track .known{background:#658b78}.preview-track .recorded{background:#8597df}.preview-track .unassessed{background:#b5becc}.preview-legend,.projection{display:flex;gap:12px;justify-content:space-between;flex-wrap:wrap}.projection{padding:12px;background:#f3f5fb;border-radius:8px;font-size:13px}.preview-candidates{max-height:360px;overflow:auto;border-block:1px solid #e3e7ee}.preview-row{display:grid;grid-template-columns:minmax(100px,1fr) minmax(100px,2fr) auto;align-items:start;gap:12px;padding:10px 0;border-bottom:1px solid #edf0f3;overflow-wrap:anywhere}.preview-row label{display:flex;gap:6px;align-items:center}.preview-row input{width:auto}.preview-row p{margin:4px 0}.preview-row a{font-size:12px}.passage-section{display:grid;gap:8px}.passage-tools,.passage-focus{flex-wrap:wrap;gap:8px}.gap-legend{font-size:12px;padding:3px 6px;border-radius:3px;color:#263242}.passage-body{white-space:pre-wrap;overflow-wrap:anywhere;line-height:1.95;font-size:16px;max-height:360px;overflow:auto;padding:14px;border:1px solid #e3e7ee;border-radius:8px}.passage-body mark{background:transparent;color:inherit;border-radius:2px}.recorded-gap,.passage-body mark.recorded-gap{background:#dce5fa;color:#24375c;text-decoration:underline;text-decoration-color:#748bc0;text-underline-offset:3px}.unassessed-gap,.passage-body mark.unassessed-gap{background:#f5e9ce;color:#594219;text-decoration:underline dotted;text-underline-offset:3px}.passage-body mark.focused-gap{outline:2px solid #52668d;outline-offset:2px;background:#dbe3f4;color:#24375c}.preview-actions{display:grid;gap:6px;justify-items:start}.preview-save{display:grid;gap:8px;padding-top:12px;border-top:1px solid #e3e7ee}.preview-save>button{justify-self:start}@media(max-width:600px){.preview-row{grid-template-columns:1fr auto}.preview-row>div:not(.preview-actions){grid-column:1/-1;grid-row:2}.preview-row>.preview-actions{grid-column:2;grid-row:1}.preview-metrics strong{font-size:18px}}
</style>
