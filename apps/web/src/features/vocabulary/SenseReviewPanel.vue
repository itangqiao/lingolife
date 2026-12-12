<script setup lang="ts">
import LoadingSkeleton from '../../shared/components/LoadingSkeleton.vue';
import { computed, onMounted,onUnmounted, ref, watch } from 'vue';
import TrainingModuleHeader from '../../shared/components/TrainingModuleHeader.vue';
type Level='A2'|'B1'|'B2';
type Card={senseId:string;text:string;meaning:string;cefr:string|null;chapterId:string;revisionId:string;title:string;context:string;version:number;dueAt:string|null;isNew:boolean};
type Queue={algorithm:string;retention:number;due:number;newCount:number;upcoming:number;nextDueAt:string|null;items:Card[];notice:string};
const props=defineProps<{level:Level}>();
const queue=ref<Queue|null>(null),busy=ref(false),error=ref(''),session=ref<Card[]>([]),index=ref(0),revealed=ref(false),started=ref(false),completed=ref(0),requestId=ref(''),lastDue=ref(''),ratingPending=ref<number|null>(null);
const current=computed(()=>session.value[index.value]);
const ratings=[{value:1,label:'忘记',note:'无法回忆含义'},{value:2,label:'困难',note:'费力但回忆成功'},{value:3,label:'记得',note:'正常回忆成功'},{value:4,label:'简单',note:'轻松回忆成功'}];
let epoch=0;
const format=(date:string|null)=>date?new Date(date).toLocaleString('zh-CN',{hour12:false}):'—';
async function load(){
 const token=++epoch;busy.value=true;error.value='';
 try{const r=await fetch('/api/story/sense-review?level='+props.level);const b=await r.json();if(!r.ok)throw Error(b.message||'复习清单读取失败');if(token===epoch)queue.value=b}
 catch(e){if(token===epoch)error.value=e instanceof Error?e.message:'读取失败'}finally{if(token===epoch)busy.value=false}
}
function reset(){session.value=[];index.value=0;completed.value=0;started.value=false;revealed.value=false;requestId.value='';lastDue.value='';ratingPending.value=null}
function start(){if(!queue.value?.items.length||busy.value)return;reset();session.value=[...queue.value.items];started.value=true;requestId.value=crypto.randomUUID()}
async function finish(){reset();await load()}
async function rate(value:number){
 const card=current.value;if(!card||!revealed.value||busy.value||(ratingPending.value!==null&&ratingPending.value!==value))return;
 const token=epoch,level=props.level;busy.value=true;error.value='';ratingPending.value=value;
 try{
  const r=await fetch('/api/story/sense-review?level='+level,{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({id:requestId.value,senseId:card.senseId,version:card.version,rating:value})});const b=await r.json();
  if(!r.ok)throw Error(b.message||'保存失败');
  if(token!==epoch)return;
  lastDue.value=b.dueAt;completed.value++;index.value++;revealed.value=false;ratingPending.value=null;requestId.value=crypto.randomUUID();
 }catch(e){if(token===epoch)error.value=(e instanceof Error?e.message:'保存失败')+'；可重试同一评分，或退出后刷新清单。'}finally{if(token===epoch)busy.value=false}
}
watch(()=>props.level,()=>{reset();queue.value=null;void load()});onMounted(()=>void load());onUnmounted(()=>{epoch++});
function allowLeave(){if(busy.value)return false;return !(started.value&&!!current.value)||window.confirm('离开此练习？已经保存的记录会保留，当前未提交内容将丢失。')}
function hasUnsavedWork(){return busy.value||!!(started.value&&current.value)||ratingPending.value!==null}
defineExpose({allowLeave,hasUnsavedWork});
</script>
<template>
<section class="panel sense-srs training-module">
 <TrainingModuleHeader eyebrow="RECALL & RETAIN" title="义项间隔复习" description="FSRS · 具体含义回忆 · 目标记忆保留率 90%" :level="level" :stage="1">
  <template #actions><button class="quiet" :disabled="busy" @click="finish">{{started?'退出并刷新':'刷新'}}</button></template>
 </TrainingModuleHeader>
 <p v-if="error" role="alert" class="srs-note">{{error}}</p>
 <template v-if="!started&&queue">
  <div class="srs-metrics training-metrics"><div class="training-metric"><small>已到期</small><strong>{{queue.due}}</strong></div><div class="training-metric"><small>待首次复习</small><strong>{{queue.newCount}}</strong></div><div class="training-metric"><small>尚未到期</small><strong>{{queue.upcoming}}</strong></div></div>
  <p class="srs-note">{{queue.notice}}</p><p v-if="queue.nextDueAt" class="srs-note">下次计划复习：{{format(queue.nextDueAt)}}</p>
  <button v-if="queue.items.length" :disabled="busy" @click="start">开始本组复习 · {{queue.items.length}} 项</button><p v-else class="srs-note">暂无待复习义项，继续阅读故事或等待已安排的复习。</p>
 </template>
 <template v-else-if="started">
  <p class="srs-note">已完成 {{completed}} / {{session.length}} 项</p><progress class="training-progress" :value="completed" :max="session.length"/>
  <div v-if="current" class="srs-card training-practice-card"><small>{{current.title}} · {{current.isNew?'首次复习':'到期复习'}}</small><h3>{{current.text}}</h3><p>{{current.context}}</p><p class="srs-note">先回忆这个词在本句中的具体中文含义。</p><button v-if="!revealed" :disabled="busy" @click="revealed=true">显示释义</button>
   <template v-else><div class="srs-answer"><strong>{{current.meaning}}</strong><small>{{current.cefr||'等级待核查'}}</small></div><p class="srs-note">根据刚才独立回忆的表现评分，系统保存实际评分并计算下次复习。</p><div class="srs-ratings training-option-grid"><button v-for="rating in ratings" :key="rating.value" class="quiet training-choice" :disabled="busy||(ratingPending!==null&&ratingPending!==rating.value)" @click="rate(rating.value)"><strong>{{rating.label}}</strong><small>{{rating.note}}</small></button></div></template>
  </div>
  <div v-else><h3>本组完成</h3><p class="srs-note">最近一张卡的下次复习：{{format(lastDue)}}。刷新后可查看新的到期清单。</p><button :disabled="busy" @click="finish">返回复习清单</button></div>
 </template><LoadingSkeleton v-else-if="busy" layout="word" label="正在读取复习计划" />
</section>
</template>
<style scoped>
.srs-header{display:flex;justify-content:space-between;align-items:flex-start;gap:12px}.srs-note{font-size:13px;color:inherit;opacity:.75;line-height:1.6}.srs-metrics{display:grid;grid-template-columns:repeat(3,minmax(0,1fr));gap:10px;margin:12px 0}.srs-metrics>div,.srs-card{border:1px solid #a0a0a044;border-radius:10px;padding:12px}.srs-metrics strong,.srs-ratings strong,.srs-answer small{display:block}.srs-metrics strong{font-size:24px;margin-top:5px}.srs-card h3{font-size:26px;margin:14px 0 8px}.srs-card>p{line-height:1.75}.srs-card small{opacity:.75}.srs-answer{padding:12px;border-top:1px solid #a0a0a044;margin-top:12px}.srs-ratings{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:8px}.srs-ratings small{display:block;font-size:11px}.sense-srs progress{width:100%;margin-bottom:12px}
</style>
