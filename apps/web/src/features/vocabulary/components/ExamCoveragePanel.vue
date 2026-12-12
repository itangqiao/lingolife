<script setup lang="ts">
import {computed,ref,useId} from 'vue';
import {moveTabFocus} from '../../../utils/tab-navigation';
import {examCoverage,type VocabularyBank,type CoverageWord} from '../model/vocabulary-tags';
const props=defineProps<{banks:VocabularyBank[];words:CoverageWord[];ready:boolean}>();
const emit=defineEmits<{open:[query:Record<string,string>] ;banks:[]}>();
const coverage=computed(()=>examCoverage(props.banks,props.words));
const view=ref<'overview'|'sources'>('overview');
const viewId=useId(),views=['overview','sources'] as const;
function viewKey(event:KeyboardEvent){const next=moveTabFocus(event,views,view.value,viewId);if(next)view.value=next}
function percentText(value:number|null){return value===null?'—':value.toFixed(1)+'%'}
const sourceLabels={source:'名称匹配的来源词表',group:'派生词库',custom:'自定义考试词库'} as const;
</script>
<template>
 <section class="panel exam-coverage" aria-label="考试词库覆盖率">
  <div class="exam-heading"><div><h2>考试词库覆盖率</h2><p class="sub">理解及以上 · 按唯一词条统计</p></div><button class="exam-link" type="button" @click="emit('banks')">全部词库 →</button></div>
  <p v-if="!ready" class="sub">个人词汇统计尚未加载。</p>
  <p v-else-if="!coverage.sources.length" class="sub">当前词库列表中暂无可识别的考试词库，前往目标词库检查导入情况。</p>
  <template v-else>
   <div class="exam-switch" role="tablist" aria-label="考试词库覆盖率视图" @keydown="viewKey">
    <button type="button" role="tab" :id="viewId+'-tab-overview'" :aria-controls="viewId+'-panel-overview'" :tabindex="view==='overview'?0:-1" :class="{selected:view==='overview'}" :aria-selected="view==='overview'" @click="view='overview'">覆盖概览</button>
    <button type="button" role="tab" :id="viewId+'-tab-sources'" :aria-controls="viewId+'-panel-sources'" :tabindex="view==='sources'?0:-1" :class="{selected:view==='sources'}" :aria-selected="view==='sources'" @click="view='sources'">来源明细（{{coverage.sources.length}}）</button>
   </div>
   <div v-show="view==='overview'" role="tabpanel" :id="viewId+'-panel-overview'" :aria-labelledby="viewId+'-tab-overview'" tabindex="0" class="exam-overview">
   <div class="exam-summary"><span>两类考试合计去重</span><strong>{{coverage.combined.known.toLocaleString()}} / {{coverage.combined.total.toLocaleString()}}</strong><span>{{percentText(coverage.combined.percent)}}</span><span>生词 {{coverage.combined.fresh.toLocaleString()}}</span></div>
   <article v-for="row in coverage.rows" :key="row.key" class="exam-row">
    <div class="exam-row-title"><button type="button" class="exam-link exam-name" @click="emit('open',{source:row.key})">{{row.label}} →</button><strong>{{percentText(row.percent)}}</strong></div>
    <div v-if="row.percent!==null" class="exam-track" aria-hidden="true"><span :style="{width:row.percent+'%'}"></span></div>
    <div class="exam-row-meta"><span>已认识 {{row.known.toLocaleString()}} / {{row.total.toLocaleString()}}</span><button v-if="row.fresh" type="button" class="exam-link" @click="emit('open',{source:row.key,mastery:'NEW'})">生词 {{row.fresh.toLocaleString()}} →</button></div>
    <p v-if="row.unavailable" class="sub exam-warning">{{row.unavailable}} 个词条掌握记录不可用，暂不计算百分比。</p>
   </article>
   </div>
   <div v-show="view==='sources'" role="tabpanel" :id="viewId+'-panel-sources'" :aria-labelledby="viewId+'-tab-sources'" tabindex="0" class="exam-sources">
    <article v-for="source in coverage.sources" :key="source.key" class="exam-source">
     <div><button type="button" class="exam-link exam-name" @click="emit('open',{source:source.key})">{{source.label}}</button><p class="sub">{{source.kind==='source'?sourceLabels.source:source.kind==='group'?sourceLabels.group:sourceLabels.custom}} · {{source.exams.join(' / ')}}</p></div>
     <strong>{{percentText(source.percent)}}</strong>
     <div v-if="source.percent!==null" class="exam-track" aria-hidden="true"><span :style="{width:source.percent+'%'}"></span></div>
     <span class="sub">认识 {{source.known}} / {{source.total}}<template v-if="source.unavailable"> · 缺记录 {{source.unavailable}}</template></span>
     <button v-if="source.missingMeaning" class="exam-link" type="button" @click="emit('open',{source:source.key,readiness:'missing'})">待补释义 {{source.missingMeaning}} →</button>
    </article>
   </div>
   <p class="sub exam-note">按当前已收录的来源及考试标签计算；名称匹配不验证原始文件完整性。共同词汇在各考试内分别计入，合计只计一次。覆盖率表示自评掌握度，不代表考试大纲完整度、真题频率或成绩。</p>
  </template>
 </section>
</template>
<style scoped>
.exam-coverage{display:grid;gap:10px;margin-bottom:12px;padding:14px;min-width:0}.exam-heading,.exam-summary,.exam-row-title,.exam-row-meta{display:flex;align-items:center;justify-content:space-between;gap:8px;flex-wrap:wrap}.exam-heading h2{margin:0;font-size:16px}.exam-heading p,.exam-note,.exam-warning{margin:3px 0 0}.exam-link{background:transparent;color:#344dbb;padding:3px 0;text-align:left;font-size:12px;font-weight:600;overflow-wrap:anywhere}.exam-link:hover{text-decoration:underline}.exam-name{font-size:13px}.exam-overview{display:grid;gap:10px}.exam-summary{padding:10px;background:#f3f5fb;border-radius:8px;font-size:12px}.exam-summary strong{font-variant-numeric:tabular-nums;font-size:14px}.exam-row{display:grid;gap:5px;min-width:0}.exam-row-title strong,.exam-source strong{font-size:14px;color:#27344a;font-variant-numeric:tabular-nums}.exam-track{height:7px;background:#e3e7ee;border-radius:5px;overflow:hidden}.exam-track span{display:block;height:100%;background:#658b78;border-radius:5px}.exam-row-meta{font-size:12px;color:#59677a}.exam-switch{display:flex;gap:3px;padding:3px;border:1px solid #e3e7ee;background:#edf0f5;border-radius:9px;min-width:0}.exam-switch button{flex:1;min-width:0;background:transparent;color:#59677a;font-size:12px;padding:7px 6px;border-radius:6px;overflow-wrap:anywhere}.exam-switch button.selected{background:white;color:#344dbb;box-shadow:0 1px 3px #27344a18}.exam-switch button:focus-visible{outline:2px solid #344dbb;outline-offset:1px}.exam-sources{max-height:360px;overflow:auto;padding-right:4px}.exam-source{display:grid;grid-template-columns:minmax(0,1fr) auto;align-items:center;gap:6px;padding:9px 0;border-bottom:1px solid #edf0f3}.exam-source p{margin:2px 0}.exam-source .exam-track{grid-column:1/-1}.exam-note{font-size:12px;line-height:1.55}.exam-warning{font-size:12px}
</style>
