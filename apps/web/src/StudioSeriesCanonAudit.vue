<script setup lang="ts">
import {ref,watch,computed} from 'vue';
import type {CanonAuditRow,SeriesCanon} from './studio-series-canon-rules';
const props=defineProps<{planId:string;canon:SeriesCanon|null;disabled:boolean;revision:string}>();
type Report={planId:string;checkedAt:string;canon:SeriesCanon|null;rows:CanonAuditRow[];notice:string};
const opened=ref(false),busy=ref(false),error=ref(''),report=ref<Report|null>(null);
const locked=computed(()=>busy.value||props.disabled);
watch(()=>[props.planId,props.revision],()=>{report.value=null;error.value=''});
async function load(){if(locked.value)return;busy.value=true;error.value='';report.value=null;const id=props.planId,revision=props.revision;try{const r=await fetch('/api/cms/story/batch-plans/'+encodeURIComponent(id)+'/series-audit',{headers:{'X-Lingo-Local-Studio':'1'}});const data=await r.json();if(!r.ok)throw Error(Array.isArray(data?.message)?data.message.join('；'):data?.message||'读取失败');if(id===props.planId&&revision===props.revision&&data.planId===id)report.value=data}catch(e){if(id===props.planId&&revision===props.revision)error.value=e instanceof Error?e.message:'读取失败'}finally{busy.value=false}}
</script>
<template>
<section class="canon-audit"><div class="section-title"><div><strong>课程人物与情节核查</strong><p class="sub">固定档案 · 正式正文修订线索 · 后续章节人工复核</p></div><button type="button" class="quiet" :disabled="locked" @click="opened=!opened">{{opened?'收起':'打开档案与核查'}}</button></div>
<template v-if="opened"><template v-if="canon"><div v-for="c in canon.characters" :key="c.name" class="canon-row"><strong>{{c.name}} · {{c.role}}</strong><p class="sub">{{c.facts||'暂无额外事实'}}</p></div><p v-if="canon.setting" class="sub">场景：{{canon.setting}}</p><p v-if="canon.rules" class="sub">连续性约束：{{canon.rules}}</p></template><p v-else class="sub">本课程仅有共同设定，尚无结构化人物档案。</p>
<button type="button" class="quiet" :disabled="locked" @click="load">{{busy?'核查中…':'核查最新正式版本'}}</button><p v-if="error" class="error" role="alert">{{error}}</p>
<template v-if="report"><p class="sub">核查时间：{{new Date(report.checkedAt).toLocaleString('zh-CN')}} · 正式出版后可再次刷新。</p><article v-for="r in report.rows" :key="r.id" class="canon-row"><strong>第 {{r.ordinal+1}} 章 · {{r.title}}</strong><p class="sub">证据：{{r.source==='published'?'最新正式出版':r.source==='original'?'原始有效候选':'正文证据缺失'}} · {{r.bodyChanged===true?'正式正文与原始候选有差异':r.bodyChanged===false?'正文一致':'暂无法比较原始与正式正文'}}</p><p v-if="r.characters.length" class="sub">名称出现：{{r.characters.map(c=>c.name+' '+c.mentions+' 次').join(' · ')}}</p><p v-if="r.upstreamRevisions.length" class="sub" role="status">上游第 {{r.upstreamRevisions.join('、')}} 章正文已发生修订，建议核查时间线、关系和后续情节。</p><RouterLink v-if="r.documentId" :to="{name:'reading',query:{document:r.documentId}}">查看正式阅读材料</RouterLink></article><p class="sub">{{report.notice}}</p></template></template></section>
</template>
<style scoped>.canon-audit{border:1px solid #9994;border-radius:8px;padding:10px;margin:10px 0}.canon-row{border-top:1px solid #9994;padding:8px 0;overflow-wrap:anywhere}.canon-row p{margin:4px 0}</style>
