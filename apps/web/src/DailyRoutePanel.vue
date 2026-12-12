<script setup lang="ts">
import LoadingSkeleton from './LoadingSkeleton.vue';
import { computed,onMounted,onUnmounted,ref,watch } from 'vue';
import { nextReadyStep,type Dashboard,type StoryDestination,type StoryLevel } from './story-dashboard';
import { adaptiveLabels } from './story-adaptive';
import StoryIllustration from './StoryIllustration.vue';
const props=defineProps<{level:StoryLevel;seasonArt?:string;navigationBusy?:boolean}>();
const emit=defineEmits<{go:[destination:StoryDestination];resume:[chapterId:string]}>();
const board=ref<Dashboard|null>(null),busy=ref(false),error=ref('');
let epoch=0;
const next=computed(()=>nextReadyStep(board.value));
const navigationLocked=computed(()=>busy.value||props.navigationBusy);
const featuredChapter=computed(()=>next.value?.id==='reading'?board.value?.story.nextChapter:null);
function startNext(){if(navigationLocked.value)return;if(featuredChapter.value)emit('resume',featuredChapter.value.id);else if(next.value)emit('go',next.value.id);else emit('go','missions')}
const labels={ready:'待学习',done:'今日目标达成',waiting:'暂未开放'};
async function load(){
 const e=++epoch,level=props.level;busy.value=true;error.value='';
 try{
  const r=await fetch('/api/story/dashboard?level='+level);
  const b=await r.json();
  if(e!==epoch)return;
  if(!r.ok)throw Error(Array.isArray(b?.message)?b.message.join('；'):b?.message||'读取失败');
  if(b?.level!==level)throw Error('返回的学习计划等级不匹配');
  board.value=b;
 }
 catch(err){if(e===epoch){board.value=null;error.value=err instanceof Error?err.message:'读取失败'}}
 finally{if(e===epoch)busy.value=false}
}
defineExpose({refresh:load});
watch(()=>props.level,()=>{board.value=null;void load()});onMounted(()=>void load());onUnmounted(()=>{epoch++});
</script>
<template>
<div class="daily-route" :aria-busy="busy">
 <p v-if="error" role="alert" class="notice error">{{level}} 学习计划：{{error}}。</p>
 <template v-if="board">
  <div class="route-header"><div><h2>继续你的旅程</h2><p class="note">{{level}} · {{board.date}} · {{adaptiveLabels[board.adaptive.mode]}}</p></div><button class="refresh-link" :disabled="busy" @click="load">{{busy?'刷新中…':'刷新进度'}}</button></div>
  <section class="route-focus" :class="{'with-art':featuredChapter&&seasonArt}">
   <div class="focus-copy">
    <p class="focus-kicker">{{featuredChapter?'当前章节':next?'下一项学习':'今日学习'}}</p>
    <h3 :lang="featuredChapter?'en':undefined">{{featuredChapter?.title||next?.title||(board.daily.completed===board.daily.total?'今日目标已达成':'当前可学任务已处理或待解锁')}}</h3>
    <p v-if="featuredChapter" class="chapter-sub">{{featuredChapter.zh}} · {{featuredChapter.words}} 词</p>
    <p class="focus-detail">{{next?.detail||'按需回顾已有内容，或进入任务成就领取奖励。'}}</p>
    <button class="focus-action" :disabled="navigationLocked" @click="startNext">{{featuredChapter?'开始阅读':next?'开始学习':'查看任务'}} <span aria-hidden="true">→</span></button>
   </div>
   <div v-if="featuredChapter&&seasonArt" class="focus-art"><StoryIllustration :art="seasonArt" :caption="board.story.title"/></div>
  </section>
  <section class="route-metrics" aria-label="学习概况">
   <div class="metric"><span>今日任务</span><strong>{{board.daily.completed}}<small> / {{board.daily.total}}</small></strong><progress aria-label="今日任务进度" :value="board.daily.completed" :max="Math.max(1,board.daily.total)"/></div>
   <div class="metric"><span>主线进度</span><strong>{{board.story.completed}}<small> / {{board.story.total}} 章</small></strong><progress aria-label="主线进度" :value="board.story.completed" :max="Math.max(1,board.story.total)"/></div>
   <div class="metric"><span>待复习义项</span><strong>{{board.review.due}}<small> 项</small></strong><button class="text-action" :disabled="navigationLocked" @click="emit('go','review')">新义项 {{board.review.newCount}} →</button></div>
   <div class="metric"><span>学习积分</span><strong>{{board.points.learning}}</strong><button class="text-action" :disabled="navigationLocked" @click="emit('go','missions')">生活积分 {{board.points.world}} →</button></div>
  </section>
  <section class="panel route-plan">
   <div class="plan-header"><h2>今日学习计划</h2><span class="note">{{board.daily.completed}} / {{board.daily.total}} 已完成</span></div>
   <div class="route-steps">
    <article v-for="(s,i) in board.route.steps" :key="s.id" class="step" :class="{'current-step':s.id===next?.id,'waiting-step':s.status==='waiting'}">
     <div class="step-number" :class="{'done-number':s.status==='done'}" aria-hidden="true">{{s.status==='done'?'✓':String(i+1).padStart(2,'0')}}</div>
     <div class="step-copy"><strong>{{s.title}}</strong><p class="note">{{s.detail}}</p></div>
     <div class="step-end"><span class="step-status">{{s.id===next?.id?'当前任务':labels[s.status]}}</span><button v-if="s.id!==next?.id&&s.status!=='waiting'" class="text-action" :disabled="navigationLocked" @click="emit('go',s.id)" :aria-label="(s.status==='ready'?'开始':'查看')+s.title">{{s.status==='ready'?'开始':'查看'}} →</button><button v-else-if="s.status==='waiting'" class="text-action" :disabled="navigationLocked" @click="emit('go',s.id)" :aria-label="'查看'+s.title">查看 →</button></div>
    </article>
   </div>
  </section>
  <details class="route-extra">
   <summary>学习证据与更多数据</summary>
   <div class="evidence-body"><div><p class="note">原句还原 {{board.usage.choiceCorrect}} / {{board.usage.choiceAttempts}} 次正确 · 英文表达 {{board.usage.expressionAttempts}} 次 · 已解锁角色 {{board.role.unlocked}} 个</p><p class="note">听力材料 {{board.listening.completed}} / {{board.listening.total}} · 累计答对 {{board.listening.correct}} / {{board.listening.questions}} 题 · 今日 {{board.listening.today}} 次作答</p><p class="note">近期理解题 {{board.adaptive.accuracy===null?'暂无':board.adaptive.accuracy+'%'}} · 回忆自评 {{board.adaptive.recallRate===null?'暂无':board.adaptive.recallRate+'%'}}（最近 {{board.adaptive.chapters}} 章）</p><p class="note">{{board.notice}}</p></div><button class="quiet" :disabled="navigationLocked" @click="emit('go','missions')">待领取 {{board.route.rewards}} 项</button></div>
  </details>
 </template>
 <LoadingSkeleton v-else-if="busy" layout="dashboard" label="读取学习记录" />
 <button v-else class="quiet" @click="load">重新读取学习记录</button>
</div>
</template>
<style scoped>
.daily-route{display:grid;gap:16px;min-width:0;container-type:inline-size}.route-header,.plan-header{display:flex;align-items:center;justify-content:space-between;gap:12px}.route-header .note{margin:4px 0 0}.note{font-size:13px;line-height:1.6;color:#59677a;margin:0}.refresh-link,.text-action{background:transparent;color:#344dbb;padding:6px 0;font-size:13px;font-weight:600}.refresh-link:hover,.text-action:hover{text-decoration:underline}.route-focus{display:grid;gap:20px;align-items:center;background:#edf0fc;border-radius:16px;padding:24px 28px;min-width:0}.route-focus.with-art{grid-template-columns:minmax(0,1fr) minmax(0,.85fr)}.focus-copy{min-width:0}.focus-kicker{font-size:12px;font-weight:600;letter-spacing:.06em;color:#52618e;margin:0 0 8px}.route-focus h3{font-size:26px;color:#26366c;line-height:1.25;margin:0;overflow-wrap:anywhere}.chapter-sub{margin:8px 0 0;font-size:14px;color:#475675}.focus-detail{font-size:14px;line-height:1.6;color:#475675;margin:8px 0 16px}.focus-action{min-height:44px}.focus-art{min-width:0;border-radius:10px;overflow:hidden}.focus-art :deep(figure){margin:0}.focus-art :deep(svg){display:block;width:100%;height:auto}.focus-art :deep(figcaption){display:none}.route-metrics{display:grid;grid-template-columns:repeat(4,minmax(0,1fr));background:white;border:1px solid #e3e7ee;border-radius:12px;padding:16px 0}.metric{display:grid;gap:6px;align-content:start;min-width:0;padding:0 18px;border-right:1px solid #edf0f3}.metric:last-child{border-right:0}.metric>span{font-size:13px;color:#59677a}.metric strong{font-size:25px;line-height:1.25;font-variant-numeric:tabular-nums}.metric small{font-weight:500;font-size:13px;color:#59677a}.metric progress{width:100%;height:6px;accent-color:#5268d8;margin:7px 0}.metric .text-action{justify-self:start;text-align:left;padding:0}.route-plan{margin:0;padding:20px 24px}.plan-header{margin-bottom:8px}.step{display:grid;grid-template-columns:32px minmax(0,1fr) auto;align-items:center;gap:12px;padding:13px 0;border-bottom:1px solid #edf0f3}.step:last-child{border-bottom:0;padding-bottom:0}.step-number{width:30px;height:30px;display:grid;place-items:center;border-radius:8px;background:#f0f2f6;color:#59677a;font-size:12px;font-weight:600}.current-step .step-number{background:#e8edff;color:#344dbb}.done-number{background:#e7f4ec;color:#21674a}.step-copy{min-width:0}.step-copy .note{margin-top:3px;overflow-wrap:anywhere}.step-end{display:flex;flex-direction:column;align-items:flex-end;gap:2px;min-width:0}.step-status{font-size:12px;color:#59677a}.current-step .step-status{color:#344dbb;font-weight:600}.waiting-step .step-number{color:#727d8e}.route-extra{padding:12px 4px;color:#59677a;font-size:13px}.route-extra summary{cursor:pointer;font-weight:600}.evidence-body{display:flex;flex-wrap:wrap;gap:12px;justify-content:space-between;align-items:start;padding-top:12px}.evidence-body p+p{margin-top:5px}
@container (max-width:740px){.route-metrics{grid-template-columns:repeat(2,minmax(0,1fr));row-gap:16px}.metric:nth-child(2){border-right:0}.route-focus.with-art{grid-template-columns:minmax(0,1fr) minmax(0,.65fr)}}
@container (max-width:480px){.route-focus,.route-focus.with-art{grid-template-columns:1fr;padding:20px}.focus-art{order:-1}.route-focus h3{font-size:23px}.route-plan{padding:16px}.metric{padding:0 12px}.step{gap:8px;grid-template-columns:30px minmax(0,1fr)}.step-end{grid-column:2;flex-direction:row;justify-content:space-between;align-items:center}.step-end .text-action{min-height:36px}.plan-header{flex-wrap:wrap}}
</style>
