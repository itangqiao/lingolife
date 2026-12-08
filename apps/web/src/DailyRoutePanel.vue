<script setup lang="ts">
import { computed,onMounted,onUnmounted,ref,watch } from 'vue';
import { type Dashboard,type StoryDestination,type StoryLevel } from './story-dashboard';
import { adaptiveLabels } from './story-adaptive';
const props=defineProps<{level:StoryLevel}>();
const emit=defineEmits<{go:[destination:StoryDestination]}>();
const board=ref<Dashboard|null>(null),busy=ref(false),error=ref('');
let epoch=0;
const next=computed(()=>board.value?.route.steps.find(s=>s.id===board.value?.route.next));
const labels={ready:'待学习',done:'今日目标达成',waiting:'暂未开放'};
async function load(){
 const e=++epoch;busy.value=true;error.value='';
 try{const r=await fetch('/api/story/dashboard?level='+props.level);const b=await r.json();if(!r.ok)throw Error(Array.isArray(b.message)?b.message.join('；'):b.message||'读取失败');if(e===epoch)board.value=b}
 catch(err){if(e===epoch){board.value=null;error.value=err instanceof Error?err.message:'读取失败'}}
 finally{if(e===epoch)busy.value=false}
}
watch(()=>props.level,()=>{board.value=null;void load()});onMounted(()=>void load());onUnmounted(()=>{epoch++});
</script>
<template>
<section class="panel daily-route">
 <div class="route-header"><div><p class="eyebrow">TODAY'S LEARNING · {{level}}</p><h2>每日学习路线</h2><p class="note">优先完成当前可学的任务，按自己的节奏安排其余内容。</p></div><button class="quiet" :disabled="busy" @click="load">刷新进度</button></div>
 <p v-if="error" role="alert" class="note">{{error}}。仍可使用下方功能入口。</p>
 <template v-if="board">
  <div class="route-focus"><div><small>{{board.date}} · {{adaptiveLabels[board.adaptive.mode]}}</small><h3>{{next?next.title:board.daily.completed===board.daily.total?'今日目标已达成':'当前可学任务已处理或待解锁'}}</h3><p>{{next?.detail||'按需回顾已有内容，或进入任务成就领取奖励。'}}</p></div><button v-if="next" @click="emit('go',next.id)">开始学习</button><button v-else class="quiet" @click="emit('go','missions')">查看任务</button></div>
  <div class="route-metrics">
   <div><small>今日任务达成</small><strong>{{board.daily.completed}} / {{board.daily.total}}</strong><progress :value="board.daily.completed" :max="board.daily.total"/></div>
   <div><small>主线已完成</small><strong>{{board.story.completed}} / {{board.story.total}}</strong><progress :value="board.story.completed" :max="Math.max(1,board.story.total)"/></div>
   <div><small>到期 / 新义项</small><strong>{{board.review.due}} / {{board.review.newCount}}</strong><button class="quiet" @click="emit('go','review')">复习</button></div>
   <div><small>学习 / 生活积分</small><strong>{{board.points.learning}} / {{board.points.world}}</strong><button class="quiet" @click="emit('go','missions')">成就</button></div>
  </div>
  <div class="route-steps"><article v-for="(s,i) in board.route.steps" :key="s.id" class="step"><div class="step-number">{{i+1}}</div><div><strong>{{s.title}}</strong><p class="note">{{s.detail}}</p><small>{{labels[s.status]}}</small></div><button class="quiet" @click="emit('go',s.id)">{{s.status==='ready'?'开始':'查看'}}</button></article></div>
  <div class="route-extra"><div><strong>本等级学习证据</strong><p class="note">原句还原 {{board.usage.choiceCorrect}} / {{board.usage.choiceAttempts}} 次正确 · 英文表达 {{board.usage.expressionAttempts}} 次 · 已解锁角色 {{board.role.unlocked}} 个</p><p class="note">听力材料 {{board.listening.completed}} / {{board.listening.total}} · 累计答对 {{board.listening.correct}} / {{board.listening.questions}} 题 · 今日 {{board.listening.today}} 次作答</p><p class="note">近期理解题 {{board.adaptive.accuracy===null?'暂无':board.adaptive.accuracy+'%'}} · 回忆自评 {{board.adaptive.recallRate===null?'暂无':board.adaptive.recallRate+'%'}}（最近 {{board.adaptive.chapters}} 章）</p></div><button class="quiet" @click="emit('go','missions')">待领取 {{board.route.rewards}} 项</button></div>
  <p class="note">{{board.notice}}</p>
 </template>
 <p v-else-if="busy" class="note">读取学习记录…</p>
 <div class="route-shortcuts"><button class="quiet" @click="emit('go','reading')">章节目录</button><button class="quiet" @click="emit('go','review')">复习中心</button><button class="quiet" @click="emit('go','listening')">听力训练</button><button class="quiet" @click="emit('go','topics')">主题词汇</button><button class="quiet" @click="emit('go','usage')">语境练习</button><button class="quiet" @click="emit('go','role')">角色对话</button><button class="quiet" @click="emit('go','world')">开放世界</button><button class="quiet" @click="emit('go','missions')">任务成就</button></div>
</section>
</template>
<style scoped>
.route-header,.route-focus,.route-extra{display:flex;align-items:center;justify-content:space-between;gap:12px;flex-wrap:wrap}.route-focus{padding:16px;border-radius:12px;background:#5268d80c;border:1px solid #5268d840;margin:12px 0}.route-focus h3{font-size:21px;margin:5px 0}.route-focus p,.note{font-size:13px;line-height:1.6;opacity:.8}.route-metrics{display:grid;grid-template-columns:repeat(auto-fit,minmax(140px,1fr));gap:10px;margin:12px 0}.route-metrics>div{border:1px solid #99999940;border-radius:10px;padding:12px}.route-metrics strong{display:block;font-size:24px;margin:5px 0}.route-metrics progress{width:100%}.route-metrics button{padding:4px 8px}.route-steps{display:grid;gap:5px;margin:12px 0}.step{display:grid;grid-template-columns:32px minmax(0,1fr) auto;align-items:center;gap:10px;padding:12px 0;border-bottom:1px solid #99999930}.step-number{width:28px;height:28px;display:grid;place-items:center;border:1px solid #99999940;border-radius:50%;font-size:13px}.step p{margin:4px 0}.route-extra{border-top:1px solid #99999940;padding-top:12px}.route-shortcuts{display:flex;flex-wrap:wrap;gap:8px;margin-top:12px}
</style>
