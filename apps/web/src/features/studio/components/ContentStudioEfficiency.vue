<script setup lang="ts">
import {computed,onMounted,ref} from 'vue';
import type {StudioTab} from '../model/content-studio';
import type {ProductionSuggestion} from '../production/model/studio-production-types';
type Window='7'|'30'|'90'|'all';
type Report={generatedAt:string;since:string;window:Window;states:{state:string;total:number}[];backlog:{under7:number;sevenTo29:number;thirtyPlus:number};events:{fromState:string|null;toState:string;total:number}[];completion:{completed:number;medianDays:number|null;currentlyDone:number};cohort:{adopted:number;done:number;linked:number;published:number};output:{linkedVersions:number;publishedVersions:number;draftVersions:number;linkedTasks:number};publications:{level:string;total:number}[];reviews:{toState:string;total:number;versions:number}[];reviewCycle:{sample:number;medianDays:number|null};missing:{withoutEvents:number;doneWithoutCompletion:number};oldest:{id:string;snapshot:ProductionSuggestion;state:string;createdAt:string;updatedAt:string;ageDays:number}[];work:{curationBatches:number;createdSenses:number;undoneBatches:number;repairBatches:number};notice:string};
const props=defineProps<{disabled:boolean}>();
const emit=defineEmits<{navigate:[tab:StudioTab]}>();
const report=ref<Report|null>(null),windowValue=ref<Window>('30'),busy=ref(false),error=ref('');
const locked=computed(()=>props.disabled||busy.value);
const stateLabel=(s:string|null)=>s===null?'认领':({planned:'待处理','in-progress':'进行中',done:'已完成',deferred:'暂缓',draft:'草稿','in-review':'待审核',approved:'审核通过','revision-requested':'待修订',archived:'已归档'} as Record<string,string>)[s]||s;
const ratio=(n:number,d:number)=>d>0?(100*n/d).toFixed(1)+'%':'—';
const duration=(n:number|null)=>n===null?'—':n.toFixed(1)+' 天';
const backlogTotal=computed(()=>report.value?report.value.backlog.under7+report.value.backlog.sevenTo29+report.value.backlog.thirtyPlus:0);
async function refresh(){if(locked.value)return;busy.value=true;error.value='';try{const r=await fetch('/api/cms/story/efficiency?'+new URLSearchParams({window:windowValue.value}),{headers:{'X-Lingo-Local-Studio':'1'}}),data=await r.json();if(!r.ok)throw Error(Array.isArray(data.message)?data.message.join('；'):data.message||'生产效率读取失败');report.value=data}catch(e){error.value=e instanceof Error?e.message:'读取失败'}finally{busy.value=false}}
onMounted(()=>void refresh());
</script>
<template>
<section class="panel studio-efficiency">
 <div class="section-title"><div><h2>内容生产效率</h2><p class="sub">实际工作流事件、任务积压及故事版本产出。</p></div><button type="button" class="quiet" :disabled="locked" @click="refresh">刷新</button></div>
 <div class="row studio-filterbar"><select v-model="windowValue" :disabled="locked" aria-label="效率统计时间范围" @change="refresh"><option value="7">最近 7 天</option><option value="30">最近 30 天</option><option value="90">最近 90 天</option><option value="all">全部记录</option></select><button type="button" class="quiet" :disabled="locked" @click="emit('navigate','production')">生产计划</button><button type="button" class="quiet" :disabled="locked" @click="emit('navigate','lifecycle')">版本与发布</button></div>
 <p v-if="error" class="studio-feedback studio-feedback-error" role="alert">{{error}}</p><p v-if="busy" class="studio-feedback studio-feedback-loading" role="status">正在汇总真实事件…</p>
 <template v-if="report">
  <p class="sub">{{report.window==='all'?'全部历史':'最近 '+report.window+' 天'}} · 截至 {{new Date(report.generatedAt).toLocaleString()}}</p>
  <div class="eff-grid">
   <div><span>当前积压</span><strong>{{backlogTotal}}</strong><small>含暂缓任务 · 全部时间</small></div>
   <div><span>窗口内完成任务</span><strong>{{report.completion.completed}}</strong><small>以完成事件去重 · 当前仍完成 {{report.completion.currentlyDone}}</small></div>
   <div><span>认领至完成中位数</span><strong>{{duration(report.completion.medianDays)}}</strong><small>仅有真实完成事件的任务</small></div>
   <div><span>审核至批准中位数</span><strong>{{duration(report.reviewCycle.medianDays)}}</strong><small>{{report.reviewCycle.sample}} 个版本样本</small></div>
  </div>
  <section class="eff-block"><h3>任务积压与年龄</h3><p class="sub">按当前状态与认领日期统计，独立于时间筛选。</p><div class="eff-grid"><div v-for="s in report.states" :key="s.state"><span>{{stateLabel(s.state)}}</span><strong>{{s.total}}</strong></div></div><div v-for="b in [{label:'不足 7 天',value:report.backlog.under7},{label:'7–29 天',value:report.backlog.sevenTo29},{label:'30 天及以上',value:report.backlog.thirtyPlus}]" :key="b.label" class="eff-bar-row"><span>{{b.label}}</span><div class="eff-track"><div :style="{width:backlogTotal?100*b.value/backlogTotal+'%':'0%'}"/></div><strong>{{b.value}}</strong></div></section>
  <section class="eff-block"><h3>认领队列现状</h3><p class="sub">按窗口内认领的任务观察当前状态，关联与发布可早于认领。</p><div class="eff-grid"><div><span>已认领</span><strong>{{report.cohort.adopted}}</strong></div><div><span>当前已完成</span><strong>{{ratio(report.cohort.done,report.cohort.adopted)}}</strong><small>{{report.cohort.done}} 项</small></div><div><span>已关联故事版本</span><strong>{{ratio(report.cohort.linked,report.cohort.adopted)}}</strong><small>{{report.cohort.linked}} 项</small></div><div><span>含已发布故事关联</span><strong>{{ratio(report.cohort.published,report.cohort.linked)}}</strong><small>{{report.cohort.published}} / {{report.cohort.linked}} 项有关联任务</small></div></div></section>
  <section class="eff-block"><h3>实际内容产出</h3><div class="eff-grid"><div><span>新增关联版本（去重）</span><strong>{{report.output.linkedVersions}}</strong><small>涉及 {{report.output.linkedTasks}} 项任务</small></div><div><span>其中已发布版本</span><strong>{{report.output.publishedVersions}}</strong><small>草稿 {{report.output.draftVersions}} · {{ratio(report.output.publishedVersions,report.output.linkedVersions)}}</small></div><div><span>窗口内故事发布版本</span><strong>{{report.publications.reduce((n,p)=>n+p.total,0)}}</strong><small>含独立发布与修订</small></div><div><span>批量创建个人义项</span><strong>{{report.work.createdSenses}}</strong><small>{{report.work.curationBatches}} 批 · {{report.work.undoneBatches}} 批已有撤销记录（创建数未扣减）</small></div></div><p class="sub">批量故事复现修复：{{report.work.repairBatches}} 批 · 分级发布：{{report.publications.map(p=>p.level+' '+p.total+' 版').join(' · ')||'暂无'}}</p></section>
  <section class="eff-block"><h3>工作流事件</h3><div class="eff-pair"><div><h4>任务状态变更</h4><p v-for="e in report.events" :key="String(e.fromState)+':'+e.toState">{{stateLabel(e.fromState)}} → {{stateLabel(e.toState)}} · {{e.total}} 次</p><p v-if="!report.events.length" class="sub">暂无可追踪事件。</p></div><div><h4>故事审核</h4><p v-for="e in report.reviews" :key="e.toState">{{stateLabel(e.toState)}} · {{e.total}} 次 / {{e.versions}} 版</p><p v-if="!report.reviews.length" class="sub">暂无审核事件。</p></div></div></section>
  <section class="eff-block"><h3>积压时间最长的任务</h3><p class="sub">最多 30 条 · 按认领时间排序</p><article v-for="task in report.oldest" :key="task.id" class="eff-task"><div><strong>{{task.snapshot.title}}</strong><p class="sub">{{task.snapshot.kind}} · {{stateLabel(task.state)}} · {{new Date(task.createdAt).toLocaleDateString()}}</p></div><strong>{{task.ageDays}} 天</strong></article><p v-if="!report.oldest.length" class="sub">当前无积压任务。</p></section>
  <details><summary>数据范围及历史缺口</summary><p>{{report.notice}}</p><p class="sub">无可追踪任务状态事件：{{report.missing.withoutEvents}} 项 · 当前完成但无完成事件：{{report.missing.doneWithoutCompletion}} 项。AI 阅读及练习产出尚未纳入。</p></details>
 </template>
</section>
</template>
<style scoped>
.studio-efficiency{min-width:0}.studio-efficiency .row{flex-wrap:wrap;gap:8px}.eff-grid{display:grid;grid-template-columns:repeat(auto-fit,minmax(155px,1fr));gap:10px;margin:12px 0}.eff-grid>div{display:grid;gap:6px;border:1px solid #8884;border-radius:8px;padding:12px;min-width:0}.eff-grid span,.eff-grid small{font-size:12px;opacity:.8}.eff-grid strong{font-size:22px}.eff-block{border-top:1px solid #8884;padding:12px 0}.eff-bar-row{display:grid;grid-template-columns:95px minmax(0,1fr) 40px;align-items:center;gap:8px;font-size:13px;margin:8px 0}.eff-track{height:10px;border-radius:5px;background:#8882;overflow:hidden}.eff-track>div{height:100%;background:#5268d8}.eff-pair{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:16px}.eff-pair p{font-size:13px}.eff-task{border-top:1px solid #8883;padding:10px 0;display:flex;justify-content:space-between;gap:12px;overflow-wrap:anywhere}.eff-task p{margin:4px 0}@media(max-width:650px){.eff-pair{grid-template-columns:1fr}}
</style>
