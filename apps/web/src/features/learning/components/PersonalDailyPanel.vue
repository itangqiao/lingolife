<script setup lang="ts">
import { computed, onMounted, onUnmounted, ref, watch } from 'vue';
import { bankLabel } from '../../vocabulary/model/vocabulary-tags';
import type { PersonalDaily, PersonalTask, DailyTask } from '../model/personal-daily';
const props=defineProps<{banks:{id:string;name:string}[];current:string|null}>();
const emit=defineEmits<{practice:[task:PersonalTask];manage:[];planState:[state:{plan:PersonalDaily|null;pending:boolean}]}>();
const plan=ref<PersonalDaily|null>(null),busy=ref(false),error=ref('');
const bank=computed(()=>props.banks.find(b=>b.id===props.current));
const modeLabels={meaning:'同词多义辨析',blank:'语境原形填空',mixed:'混合训练'};
let epoch=0;
async function refresh(){
 const request=++epoch;busy.value=true;error.value='';plan.value=null;emit('planState',{plan:null,pending:true});
 const query=new URLSearchParams({timeZone:Intl.DateTimeFormat().resolvedOptions().timeZone||'UTC'});
 if(props.current)query.set('bankId',props.current);
 try{const r=await fetch('/api/practice/personal-sense-daily?'+query);const b=await r.json();if(!r.ok)throw Error(Array.isArray(b.message)?b.message.join('；'):b.message||'读取失败');if(request===epoch)plan.value=b}
 catch(e){if(request===epoch)error.value=e instanceof Error?e.message:'读取失败'}
 finally{if(request===epoch){busy.value=false;emit('planState',{plan:plan.value,pending:false})}}
}
defineExpose({refresh});
function status(task:DailyTask){return task.done>=task.goal?'今日建议量已达成':task.remaining?'建议再完成 '+task.remaining+' 项':'当前暂无符合条件的任务'}
watch(()=>props.current,()=>void refresh());
onMounted(()=>void refresh());onUnmounted(()=>{epoch++});
</script>
<template>
 <section class="panel personal-daily" aria-label="每日个人词汇计划">
  <div class="section-title"><div><p class="sub">个人词库 · {{bank?bankLabel(bank.name):'全部个人词汇'}}</p><h2>今日词汇任务</h2></div><button class="quiet" :disabled="busy" @click="refresh">刷新</button></div>
  <p v-if="busy" class="sub" aria-live="polite">正在计算今日学习任务…</p><p v-if="error" role="alert">{{error}}</p>
  <template v-if="plan">
   
   <article class="daily-task"><div><strong>1. 义项回忆复习</strong><p class="sub">已到期 {{plan.review.due}} · 新卡 {{plan.review.fresh}} · {{status(plan.review)}}</p><progress :value="Math.min(plan.review.done,plan.review.goal)" :max="plan.review.goal" aria-label="今日回忆自评进度"/><small>今日已提交 {{plan.review.done}} / 建议 {{plan.review.goal}} 次自评</small></div><button :disabled="!plan.review.remaining" @click="emit('practice',{kind:'review',limit:plan.review.remaining})">开始复习</button></article>
   <article class="daily-task"><div><strong>2. 义项实战 · {{modeLabels[plan.quiz.mode]}}</strong><p class="sub">可出题 {{plan.quiz.available}} 个义项 · 近期辨析错 {{plan.quiz.meaningWrong}} · 填空错 {{plan.quiz.blankWrong}} · {{status(plan.quiz)}}</p><progress :value="Math.min(plan.quiz.done,plan.quiz.goal)" :max="plan.quiz.goal" aria-label="今日客观题进度"/><small>今日已提交 {{plan.quiz.done}} / 建议 {{plan.quiz.goal}} 道客观题</small></div><button :disabled="!plan.quiz.remaining" @click="emit('practice',{kind:'quiz',limit:plan.quiz.remaining,mode:plan.quiz.mode})">开始实战</button></article>
   <article v-if="plan.gaps.wordsWithoutSenses||plan.gaps.missingExample" class="daily-task"><div><strong>3. 补充学习资料</strong><p class="sub">{{plan.gaps.wordsWithoutSenses}} 个词待建立义项 · {{plan.gaps.missingExample}} 个义项待补例句</p></div><button class="quiet" @click="emit('manage')">管理词库</button></article>
   <details class="daily-explanation"><summary>任务与统计说明</summary><p class="sub">{{plan.date}} · 按当前词库和真实保存记录动态安排，与主线故事任务独立。建议量为每日各 10 次实际提交；当日重复练习可累计活动次数。任务按可用内容缩减，归档义项不参与当前统计。</p></details>
  </template>
 </section>
</template>
<style scoped>
.daily-task{display:flex;align-items:center;gap:14px;justify-content:space-between;padding:14px 0;border-top:1px solid #8883}.daily-task>div{flex:1;min-width:0}.daily-task p{margin:5px 0}.daily-task progress{display:block;width:100%;height:8px;margin:8px 0}.daily-task small{font-size:13px}.daily-explanation{margin-top:8px;font-size:13px;color:#59677a}.daily-explanation summary{cursor:pointer}.daily-explanation p{margin:8px 0 0}.daily-task button{flex-shrink:0;white-space:nowrap}@media(max-width:480px){.daily-task{align-items:flex-start;flex-direction:column}}
</style>
