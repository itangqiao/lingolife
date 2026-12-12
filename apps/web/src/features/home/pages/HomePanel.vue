<script setup lang="ts">
import LoadingSkeleton from '../../../components/LoadingSkeleton.vue';
import { homeQuickLinks } from '../model/home-quick-links';
import { computed, onMounted, onUnmounted, ref, useId } from 'vue';
import {moveTabFocus} from '../../../utils/tab-navigation';
import { useRouter } from 'vue-router';
import { storyLocation } from '../../../routes/route-state';
import { useVocabulary } from '../../vocabulary/store/vocabulary-state';
import { bankLabel, hasMeaning } from '../../vocabulary/model/vocabulary-tags';
import { masteryDistribution } from '../../vocabulary/model/vocabulary-focus';
import { HOME_MINUTES,nextHomeTask,nextStoryChapter,type HomeStory } from '../model/home-learning';
import { strategyInventory,strategyEvidence,selectStrategyEvidence,recommendBatch,type StrategyStatus } from '../../breadth/model/breadth-strategy';
import { BREADTH_CHECKPOINT_KEY,parseCheckpoint,restoreRows,type Checkpoint } from '../../breadth/model/breadth-checkpoint';
import { readTiming,TIMING_PREFIX,type TimingSample } from '../../../shared/learning/timing/breadth-timing';
import DailyRoutePanel from '../components/DailyRoutePanel.vue';
import ExamCoveragePanel from '../../vocabulary/components/ExamCoveragePanel.vue';
import PersonalDailyPanel from '../../learning/components/PersonalDailyPanel.vue';
import GlobalReadingReinforcement from '../../reading/components/GlobalReadingReinforcement.vue';
import type { PersonalTask, PersonalDaily } from '../../learning/model/personal-daily';
import type { StoryDestination, StoryLevel } from '../../story/model/story-dashboard';

type Word={id:string;text:string;meaning:string;mastery:string};
type Bank={id:string;name:string;words:Word[]};
const props=defineProps<{banks:Bank[];current:string|null}>();
const emit=defineEmits<{go:[page:'banks'|'words'|'sprint'|'practice'|'reading'|'chat'|'life'|'mission'|'story'|'events'|'progress'];storyGo:[destination:StoryDestination];personalTask:[task:PersonalTask];personalManage:[]}>();
const router=useRouter();
const {loaded:banksReady,busy:banksBusy,run:runVocabulary,refresh:refreshVocabulary}=useVocabulary();
const words=ref<Word[]>([]),schedules=ref<{wordId:string;dueAt:string|null}[]>([]);
const storyLevel=ref<StoryLevel>('A2'),story=ref<HomeStory|null>(null);
const storyChapter=computed(()=>nextStoryChapter(story.value,storyLevel.value));
const workspaceKey='lingolife-home-workspace';
const workspace=ref<'vocabulary'|'story'>('vocabulary');
const secondaryView=ref<'coverage'|'tools'|'words'>('coverage');
const secondaryId=useId(),secondaryTabs=['coverage','tools','words'] as const;
function secondaryKey(event:KeyboardEvent){const next=moveTabFocus(event,secondaryTabs,secondaryView.value,secondaryId);if(next)secondaryView.value=next}
const busy=ref(false),storyBusy=ref(false),error=ref(''),storyError=ref('');
const wordsReady=ref(false),practiceReady=ref(false);
type BreadthSummary=StrategyStatus&{date:string;today:{words:number;known:number;later:number;promoted:number};recommended:{budget:number;left:number;handledIds:string[]};due:number};
const breadthStatus=ref<BreadthSummary|null>(null),breadthUnavailable=ref(false);
const homeMinutes=ref<number>(10),homeSamples=ref<TimingSample[]>([]),savedBatch=ref<Checkpoint|null>(null),storageWarning=ref(false);
function readLocalLearning(){
 storageWarning.value=false;
 try{savedBatch.value=parseCheckpoint(localStorage.getItem(BREADTH_CHECKPOINT_KEY))}catch{savedBatch.value=null;storageWarning.value=true}
 try{homeSamples.value=readTiming(localStorage)}catch{homeSamples.value=[];storageWarning.value=true}
}
function onLearningStorage(e:StorageEvent){if(e.key===null||e.key===BREADTH_CHECKPOINT_KEY||e.key.startsWith(TIMING_PREFIX))readLocalLearning()}
const inventory=computed(()=>wordsReady.value&&breadthStatus.value?strategyInventory(words.value,breadthStatus.value):null);
const homeBatch=computed(()=>inventory.value&&breadthStatus.value?recommendBatch(homeMinutes.value,breadthStatus.value.recommended.left,inventory.value,selectStrategyEvidence(breadthStatus.value.pace,strategyEvidence(homeSamples.value,Date.parse(breadthStatus.value.asOf)))):null);
const checkpointInfo=computed(()=>{
 const saved=savedBatch.value;
 if(!saved)return {remaining:0,pending:0};
 const unresolved=saved.ids.filter(id=>!Object.hasOwn(saved.decisions,id)&&!saved.skipped.includes(id));
 // On a successful overview read, verify the same live eligibility as the existing checkpoint restore.
 const remaining=!busy.value&&wordsReady.value&&breadthStatus.value?restoreRows(saved,words.value,new Set(breadthStatus.value.states.filter(s=>s.dueAt&&Date.parse(s.dueAt)>Date.now()).map(s=>s.wordId))).rows.map(w=>w.id):unresolved;
 return {remaining:remaining.length,pending:remaining.filter(id=>Object.hasOwn(saved.pending,id)).length};
});
const sprintTargets=computed(()=>{const i=inventory.value,s=breadthStatus.value;if(!i||!s)return {};const e=selectStrategyEvidence(s.pace,strategyEvidence(homeSamples.value,Date.parse(s.asOf)));return Object.fromEntries(HOME_MINUTES.map(m=>[m,recommendBatch(m,s.recommended.left,i,e).target]))});
const dailyPanel=ref<InstanceType<typeof PersonalDailyPanel>|null>(null);
const personalState=ref<{plan:PersonalDaily|null;pending:boolean}>({plan:null,pending:true});
const homeTask=computed(()=>nextHomeTask({checkpointRemaining:checkpointInfo.value.remaining,checkpointPending:checkpointInfo.value.pending,busy:busy.value,ready:!!inventory.value,wordCount:words.value.length,batch:homeBatch.value,missing:inventory.value?.missing??0,cooling:inventory.value?.cooling??0,personalPending:personalState.value.pending,personalPlan:personalState.value.plan,currentBankId:props.current}));
const taskTitle=computed(()=>{switch(homeTask.value.kind){
 case 'resume':return '继续未完成的速览批次';
 case 'personal-review':return '优先复习到期义项';
 case 'batch':return homeTask.value.due>0?'优先复现，再积累新词':'积累下一批新词';
 case 'loading':return '正在读取学习计划';
 case 'unavailable':return '学习计划暂不可用';
 case 'fill':return '补充待学词汇释义';
 case 'import':return '建立个人目标词库';
 case 'time':return '调整本次可用时间';
 case 'reading':return homeTask.value.reason==='budget'?'今日建议已完成 · 进入阅读':'切换到阅读训练';
}});
function goNext(){
 const task=homeTask.value;
 switch(task.kind){
  case 'resume':void router.push({name:'sprint'});break;
  case 'personal-review':emit('personalTask',{kind:'review',limit:task.count,bankId:task.bankId});break;
  case 'batch':void router.push({name:'sprint',query:{minutes:String(homeMinutes.value)},hash:'#breadth-time'});break;
  case 'fill':openVocabulary({mastery:'NEW',readiness:'missing'});break;
  case 'import':emit('go','banks');break;
  case 'reading':emit('go','reading');break;
  case 'unavailable':void loadOverview();break;
 }
}
const goalReached=computed(()=>Math.max(0,(breadthStatus.value?.recommended.budget??0)-(breadthStatus.value?.recommended.left??0)));
const storyVisited=ref(false);
function selectWorkspace(value:'vocabulary'|'story',remember=true){
 if(workspace.value===value)return;
 workspace.value=value;
 if(remember){try{sessionStorage.setItem(workspaceKey,value)}catch{/* Storage is optional. */}}
 if(value==='story'&&!storyBusy.value){storyVisited.value=true;void loadStory()}
}
function openVocabulary(query:Record<string,string>={}){void router.push({name:'words',query})}
let dataEpoch=0,storyEpoch=0;
const bank=computed(()=>props.banks.find(b=>b.id===props.current));
const liveWords=computed(()=>new Map(words.value.map(w=>[w.id,w])));
const pool=computed(()=>bank.value?bank.value.words.map(w=>liveWords.value.get(w.id)||w):words.value);
const scheduleByWord=computed(()=>new Map(schedules.value.map(s=>[s.wordId,s.dueAt])));
const due=computed(()=>pool.value.filter(w=>{const d=scheduleByWord.value.get(w.id);return hasMeaning(w)&&(!d||Date.parse(d)<=Date.now())}).length);
const missingMeaning=computed(()=>pool.value.filter(w=>!hasMeaning(w)).length);
const masteryCounts=computed(()=>masteryDistribution(words.value));
const understood=computed(()=>masteryCounts.value.PASSIVE+masteryCounts.value.LEARNING+masteryCounts.value.ACTIVE);
const masterySegments=[
 {key:'NEW',label:'生词',color:'#b5becc'},
 {key:'PASSIVE',label:'能理解',color:'#8597df'},
 {key:'LEARNING',label:'正在运用',color:'#c89c66'},
 {key:'ACTIVE',label:'主动使用',color:'#658b78'},
] as const;
const masteryTotal=computed(()=>masterySegments.reduce((n,s)=>n+masteryCounts.value[s.key],0));
const dateLabel=new Date().toLocaleDateString('zh-CN',{month:'long',day:'numeric',weekday:'long'});

async function request<T>(path:string):Promise<T>{const r=await fetch('/api'+path);if(!r.ok)throw Error('读取失败');return await r.json() as T}
async function loadOverview(){
 const epoch=++dataEpoch;busy.value=true;error.value='';readLocalLearning();
 const [w,p,b]=await Promise.allSettled([
  request<Word[]>('/words'),
  request<{schedules:{wordId:string;dueAt:string|null}[]}>('/practice'),
  request<BreadthSummary>('/vocabulary/breadth/status'),
 ]);
 if(epoch!==dataEpoch)return;
 wordsReady.value=w.status==='fulfilled';practiceReady.value=p.status==='fulfilled';
 if(w.status==='fulfilled')words.value=w.value;else words.value=[];
 if(p.status==='fulfilled')schedules.value=p.value.schedules;else schedules.value=[];
 
 breadthStatus.value=b.status==='fulfilled'?b.value:null;breadthUnavailable.value=b.status==='rejected';
 const failed=[w.status==='rejected'?'词汇':'',p.status==='rejected'?'复习计划':''].filter(Boolean);
 error.value=failed.length?failed.join('、')+'暂时无法读取，可重新加载。':'';
 busy.value=false;
}
function refreshOverview(){if(workspace.value==='story')void loadStory();void loadOverview();void dailyPanel.value?.refresh();if(!banksReady.value&&!banksBusy.value)void runVocabulary(refreshVocabulary)}
async function loadStory(){
 const epoch=++storyEpoch,l=storyLevel.value;storyBusy.value=true;storyError.value='';story.value=null;
 try{
  const result=await request<HomeStory>('/story?level='+l);
  if(epoch!==storyEpoch)return;
  if(result.level!==l||!Array.isArray(result.chapters))throw Error('故事等级或章节不匹配');
  story.value=result;
 }catch{if(epoch===storyEpoch)storyError.value='主线故事暂时无法加载。'}
 finally{if(epoch===storyEpoch)storyBusy.value=false}
}
function chooseLevel(l:StoryLevel){
 if(storyLevel.value===l)return;
 storyLevel.value=l;try{localStorage.setItem('lingolife-story-level',l)}catch{}void loadStory();
}
function openStory(destination:StoryDestination,chapterId?:string){
 void router.push(storyLocation(destination,{level:storyLevel.value,chapter:chapterId})).catch(()=>{});
}
onMounted(()=>{
 try{const l=localStorage.getItem('lingolife-story-level');if(l==='A2'||l==='B1'||l==='B2')storyLevel.value=l}catch{}
 // Restore after the level so the first request targets the selected story.
 try{if(sessionStorage.getItem(workspaceKey)==='story')selectWorkspace('story',false)}catch{/* Keep the vocabulary default. */}
 window.addEventListener('storage',onLearningStorage);
 void loadOverview();
});
onUnmounted(()=>{dataEpoch++;storyEpoch++;window.removeEventListener('storage',onLearningStorage)});
</script>

<template>
 <main class="home learning-home">
  <header class="home-heading">
   <div><p class="sub home-date">{{dateLabel}}</p><h1>学习首页</h1></div>
   <button type="button" class="quiet" :disabled="busy" @click="refreshOverview">{{busy?'刷新中…':'刷新概览'}}</button>
  </header>
  <p v-if="error" class="notice error" role="alert">{{error}}</p>
  <div class="home-section-heading">
   <h2>今日学习</h2>
   <div class="workspace-switch" role="group" aria-label="切换学习计划">
    <button :class="{selected:workspace==='vocabulary'}" :aria-pressed="workspace==='vocabulary'" @click="selectWorkspace('vocabulary')">词汇计划</button>
    <button :class="{selected:workspace==='story'}" :aria-pressed="workspace==='story'" @click="selectWorkspace('story')">故事旅程</button>
   </div>
  </div>
  <section v-if="workspace==='story'" class="home-hero panel" aria-label="开始学习">
   <section class="home-next" aria-label="当前推荐任务">
    <div class="home-next-heading"><span class="sub">下一步学习 · 主线故事</span><div class="workspace-switch" role="group" aria-label="选择故事英语等级"><button v-for="l in (['A2','B1','B2'] as const)" :key="l" :class="{selected:storyLevel===l}" :aria-pressed="storyLevel===l" @click="chooseLevel(l)">{{l}}</button></div></div>
    <LoadingSkeleton v-if="storyBusy" layout="lines" :rows="3" label="正在读取故事"/>
    <template v-else-if="storyError">
     <p role="alert">{{storyError}}</p>
     <button type="button" @click="loadStory">重试</button>
    </template>
    <template v-else-if="storyChapter">
     <h2>{{storyChapter.title}}</h2>
     <p>{{storyChapter.zh}}</p>
     <button type="button" @click="openStory('reading',storyChapter.id)">继续主线故事 →</button>
    </template>
    <template v-else>
     <h2>{{story?.chapters.length&&story.completed===story.chapters.length?'已读完当前主线':'暂无可继续的章节'}}</h2>
     <button type="button" @click="openStory('reading')">查看章节目录 →</button>
    </template>
   </section>
   <div v-if="story" class="hero-progress">
    <p class="sub">{{storyLevel}} · 已读 {{story.completed}} / {{story.chapters.length}} 章</p>
    <h2>{{story.title}}</h2>
    <p>{{story.summary}}</p>
   </div>
  </section>
  <section v-else class="home-hero panel" aria-label="开始学习">
   <div class="hero-copy">
    <section class="home-next" aria-label="当前推荐任务"><div class="home-next-heading"><div><span class="sub">下一步学习</span><LoadingSkeleton v-if="homeTask.kind==='loading'" layout="lines" :rows="2" label="正在读取学习计划"/><h2 v-else>{{taskTitle}}</h2></div><label v-if="homeTask.kind!=='resume'&&homeTask.kind!=='personal-review'">可用时间 <select v-model.number="homeMinutes" :disabled="busy"><option v-for="m in HOME_MINUTES" :key="m" :value="m">{{m}} 分钟</option></select></label></div>
    <template v-if="homeTask.kind==='resume'"><p>本地断点还有 {{homeTask.count}} 个待处理词条<span v-if="homeTask.pending">（{{homeTask.pending}} 个待确认提交）</span>。进入后会重新校验数据库状态。</p></template>
    <p v-else-if="homeTask.kind==='personal-review'">本轮建议复习 {{homeTask.count}} 个到期义项。</p>
    <template v-else-if="homeTask.kind==='batch'"><div class="home-next-metrics"><span><b>{{homeTask.target}}</b> 推荐词条</span><span><b>{{homeTask.due}}</b> 到期复现</span><span><b>{{homeTask.fresh}}</b> 新词候选</span></div><p>{{homeTask.estimatedMinutes===null?'样本不足，先小批试学；时长待测。':'预计有效计时 '+homeTask.estimatedMinutes+' 分钟；实际总用时可能更长。'}}</p></template>
    <p v-else-if="homeTask.kind==='fill'">{{homeTask.count}} 个未处理生词待补释义。</p><p v-else-if="homeTask.kind==='import'">导入雅思、考研或其他目标词表后开始积累。</p><p v-else-if="homeTask.kind==='reading'">{{homeTask.reason==='budget'?'今日词条建议预算已完成，可转向阅读。':homeTask.reason==='cooling'?'部分生词处于暂缓期，先用阅读复现英语语境。':'当前暂无符合条件的可学词，可继续阅读并积累新词。'}}</p><p v-else-if="homeTask.kind==='time'">当前时间较短，请选择更长的学习时间。</p><p v-else-if="homeTask.kind==='unavailable'">刷新词汇及速览状态后重新推荐。</p>
    <button v-if="homeTask.kind!=='loading'&&homeTask.kind!=='time'" type="button" :disabled="busy&&homeTask.kind!=='resume'" @click="goNext">{{homeTask.kind==='resume'?'恢复速览 →':homeTask.kind==='personal-review'?'开始义项复习 →':homeTask.kind==='batch'?'查看推荐批次 →':homeTask.kind==='fill'?'补充释义 →':homeTask.kind==='import'?'导入词库 →':homeTask.kind==='reading'?'进入阅读 →':'重新读取'}}</button>
    <p v-if="storageWarning" class="sub">本地学习记录部分不可读取，时间推荐可能采用试学方案。</p>
    </section>
    <div class="row hero-actions"><button class="quiet" @click="emit('go','sprint')">万词速览</button><button class="quiet" @click="emit('go','practice')">进入复习</button><button class="quiet" @click="router.push({name:'reading',hash:'#reading-preview'})">分析英文文章</button></div>
    <details v-if="breadthStatus" class="hero-today" aria-label="今日速览详情"><summary class="hero-today-header"><strong>今日速览</strong><span class="sub" :title="breadthStatus.date+' · 北京时间'">{{goalReached}} / {{breadthStatus.recommended.budget}} 词</span></summary><div class="hero-today-metrics"><span>已处理 <b>{{breadthStatus.today.words}}</b></span><span>实际升星 <b>{{breadthStatus.today.promoted}}</b></span><span>到期复现 <b>{{breadthStatus.due}}</b></span></div><progress :value="Math.min(goalReached,breadthStatus.recommended.budget)" :max="Math.max(1,breadthStatus.recommended.budget)" aria-label="今日速览建议预算进度"></progress></details>
    <p v-else-if="breadthUnavailable" class="sub">今日速览记录暂不可用，仍可进入万词速览。</p>
   </div>
   <div class="hero-progress">
    <span class="goal-label">万词目标 · 理解及以上（自评）</span>
    <strong>{{wordsReady?understood.toLocaleString():'—'}}<small> / 10,000</small></strong>
    <progress :value="wordsReady?Math.min(understood,10000):0" :max="10000" aria-label="个人词库理解词汇目标进度"></progress>
    <details v-if="wordsReady" class="mastery-overview" aria-label="个人词库掌握度分布">
      <summary class="mastery-overview-title"><strong>掌握度分布</strong><span class="sub">{{masteryTotal.toLocaleString()}} 个词条</span></summary>
      <div v-if="masteryTotal" class="mastery-track" aria-hidden="true"><span v-for="segment in masterySegments" :key="segment.key" :style="{width:(masteryCounts[segment.key]/masteryTotal*100)+'%',background:segment.color}"></span></div>
      <div v-else class="mastery-track empty-track" aria-hidden="true"></div>
      <div class="mastery-legend"><button v-for="segment in masterySegments" :key="segment.key" type="button" @click="openVocabulary({mastery:segment.key})" :aria-label="'查看'+segment.label+' '+masteryCounts[segment.key]+' 词'"><span class="mastery-dot" :style="{background:segment.color}"></span><span>{{segment.label}}</span><b>{{masteryCounts[segment.key].toLocaleString()}}</b></button></div>
    </details>
    <div class="row hero-links"><button class="text-link" @click="openVocabulary()">查看词汇 →</button><RouterLink class="text-link" :to="{name:'progress'}">学习进度 →</RouterLink></div>
   </div>
  </section>
  <section v-if="workspace==='vocabulary'" class="home-stats" aria-label="学习概况" :aria-busy="busy">
   <button class="metric-card" type="button" @click="emit('go','banks')"><span>当前学习范围</span><strong class="metric-bank">{{banksReady?(bank?bankLabel(bank.name):'全部个人词汇'):'—'}}</strong><small>{{banksReady&&bank?bank.words.length+' 词 · ':''}}切换词库 →</small></button>
   <button class="metric-card" type="button" @click="emit('go','practice')"><span>单词级待复习</span><strong>{{wordsReady&&practiceReady&&banksReady?due.toLocaleString():'—'}}</strong><small>当前范围 →</small></button>
  </section>

  <div class="home-content-grid">
   <div class="home-primary">
    <div v-show="workspace==='vocabulary'">
     <PersonalDailyPanel ref="dailyPanel" @plan-state="personalState=$event" :banks="banks" :current="current" @practice="emit('personalTask',$event)" @manage="emit('personalManage')"/>
     <GlobalReadingReinforcement :blocked="busy||homeTask.kind==='resume'" :minutes="inventory&&homeTask.kind!=='resume'?homeMinutes:undefined" :reserve-sprint="!!homeBatch?.target" :sprint-targets="sprintTargets"/>
     <p v-if="wordsReady&&missingMeaning" class="home-gap sub">{{missingMeaning}} 个词待补释义 <button class="text-link" @click="openVocabulary({readiness:'missing',...(bank?{source:'bank:'+bank.id}:{})})">直接补充释义 →</button></p>
    </div>
    <div v-if="storyVisited" v-show="workspace==='story'" class="story-workspace">
     <DailyRoutePanel :level="storyLevel" @go="openStory($event)" @resume="openStory('reading',$event)"/>
    </div>
   </div>
   <section class="home-secondary" aria-label="学习辅助信息">
    <div class="workspace-switch secondary-switch" role="tablist" aria-label="切换辅助信息" @keydown="secondaryKey">
     <button type="button" role="tab" :id="secondaryId+'-tab-coverage'" :aria-controls="secondaryId+'-panel-coverage'" :tabindex="secondaryView==='coverage'?0:-1" :class="{selected:secondaryView==='coverage'}" :aria-selected="secondaryView==='coverage'" @click="secondaryView='coverage'">考试覆盖</button>
     <button type="button" role="tab" :id="secondaryId+'-tab-tools'" :aria-controls="secondaryId+'-panel-tools'" :tabindex="secondaryView==='tools'?0:-1" :class="{selected:secondaryView==='tools'}" :aria-selected="secondaryView==='tools'" @click="secondaryView='tools'">学习工具</button>
     <button type="button" role="tab" :id="secondaryId+'-tab-words'" :aria-controls="secondaryId+'-panel-words'" :tabindex="secondaryView==='words'?0:-1" :class="{selected:secondaryView==='words'}" :aria-selected="secondaryView==='words'" @click="secondaryView='words'">词汇预览</button>
    </div>
    <div v-show="secondaryView==='coverage'" role="tabpanel" :id="secondaryId+'-panel-coverage'" :aria-labelledby="secondaryId+'-tab-coverage'" tabindex="0">
    <ExamCoveragePanel :banks="banks" :words="words" :ready="wordsReady&&banksReady" @open="openVocabulary" @banks="emit('go','banks')"/>
    </div>
    <section v-show="secondaryView==='tools'" role="tabpanel" :id="secondaryId+'-panel-tools'" :aria-labelledby="secondaryId+'-tab-tools'" tabindex="0" class="panel home-quick" aria-label="学习工具">
     <div class="quick-grid"><button v-for="item in homeQuickLinks" :key="item.page" class="quick-link" @click="emit('go',item.page)"><strong>{{item.label}}</strong><span>{{item.detail}}</span></button></div>
    </section>
    <section v-show="secondaryView==='words'" role="tabpanel" :id="secondaryId+'-panel-words'" :aria-labelledby="secondaryId+'-tab-words'" tabindex="0" class="panel home-recent">
     <div class="section-title"><h2>词汇预览</h2><button class="text-link" @click="emit('go','words')">全部 →</button></div>
     <LoadingSkeleton v-if="busy&&!wordsReady" layout="list" :rows="3" label="正在读取词汇"/>
     <p v-else-if="!wordsReady" class="sub">词汇暂时无法读取。</p>
     <p v-else-if="!words.length" class="sub">还没有词汇，可先导入目标词库。</p>
     <button v-for="word in words.slice(-3).reverse()" :key="word.id" class="recent-word recent-link" @click="openVocabulary({q:word.text})"><strong>{{word.text}} <span aria-hidden="true">→</span></strong><p class="sub">{{word.meaning||'待补释义'}}</p></button>
    </section>
   </section>
  </div>
 </main>
</template>

<style scoped>
.home-hero{overflow-wrap:anywhere}.home-next-heading{flex-wrap:wrap}
.learning-home{align-self:flex-start;container-type:inline-size;min-width:0}.home-heading{display:flex;align-items:center;justify-content:space-between}.home-heading .home-date{margin:0 0 4px;font-size:13px}.home-heading>button{white-space:nowrap}
.home-hero{display:grid;grid-template-columns:minmax(0,1.45fr) minmax(0,1fr);gap:22px;align-items:center;padding:20px 22px;background:#f0f2fc;border-color:#dce2f5;margin-bottom:12px}.hero-copy{min-width:0}.home-next{display:grid;gap:8px;padding:0;margin:0 0 8px}.home-next-heading{display:flex;justify-content:space-between;align-items:center;gap:8px;flex-wrap:wrap}.home-next-heading h2{font-size:21px;letter-spacing:-.02em;margin:3px 0 0;color:#27366a}.home-next-heading label{display:flex;gap:6px;align-items:center;font-size:12px;margin:0}.home-next p{margin:0;color:#59677a;font-size:14px;line-height:1.5}.home-next-metrics{display:flex;gap:12px;flex-wrap:wrap}.home-next-metrics span{font-size:12px;color:#59677a}.home-next-metrics b{font-size:18px;color:#27366a;font-variant-numeric:tabular-nums}.home-next>button{justify-self:start}.hero-actions{gap:12px;flex-wrap:wrap}.hero-actions button{min-height:32px;background:transparent;border:0;padding:4px 0;color:#344dbb;font-size:12px;font-weight:500}.hero-actions button:hover{text-decoration:underline}.hero-progress{display:grid;gap:7px;min-width:0;border-left:1px solid #dce2f5;padding-left:22px}.hero-progress strong{font-size:28px;font-variant-numeric:tabular-nums;line-height:1.2;color:#27366a}.hero-progress strong small{font-size:14px;font-weight:500;color:#59677a}.hero-progress progress{width:100%;height:8px;accent-color:#5268d8}.text-link{background:transparent;padding:4px 0;color:#344dbb;font-size:13px;font-weight:600;justify-self:start;text-align:left}.text-link:hover{text-decoration:underline}
.home-stats{display:grid;grid-template-columns:minmax(0,1.5fr) minmax(0,1fr);gap:0;margin-bottom:18px;border:1px solid #e3e7ee;background:white;border-radius:10px}.metric-card{display:flex;align-items:center;flex-wrap:wrap;gap:5px 10px;min-width:0;text-align:left;background:transparent;color:#27344a;border:0;padding:10px 12px;border-radius:8px}.metric-card+.metric-card{border-left:1px solid #e3e7ee;border-radius:0 8px 8px 0}.metric-card:hover{background:#f4f5fc}.metric-card:focus-visible,.hero-actions button:focus-visible{outline:2px solid #344dbb;outline-offset:-2px}.metric-card>span,.metric-card>small{font-size:12px;color:#59677a;line-height:1.4}.metric-card strong{font-size:16px;font-variant-numeric:tabular-nums;overflow-wrap:anywhere;min-width:0}.metric-card .metric-bank{font-size:14px;line-height:1.5}.metric-card small{margin-left:auto}
.home-section-heading{display:flex;gap:12px;justify-content:space-between;align-items:center;margin-bottom:12px}.workspace-switch{display:inline-flex;gap:3px;padding:3px;border:1px solid #e3e7ee;background:#edf0f5;border-radius:9px;flex-shrink:0}.workspace-switch button{background:transparent;color:#59677a;font-size:13px;padding:7px 11px;border-radius:6px;white-space:nowrap}.workspace-switch button.selected{background:white;color:#344dbb;box-shadow:0 1px 3px #27344a18}.home-content-grid{display:grid;grid-template-columns:minmax(0,1.6fr) minmax(240px,1fr);gap:14px;align-items:start}.home-primary,.home-secondary{min-width:0;width:100%;box-sizing:border-box}.home-secondary{display:grid;gap:8px;align-content:start}.goal-label{font-size:14px;color:#475675}.goal-caption{font-size:13px;color:#59677a}.hero-links{gap:16px}.home-primary :deep(.personal-daily){margin-bottom:10px;padding:16px}.home-primary :deep(.daily-task){padding:11px 0}.home-primary :deep(.daily-task button){padding:9px 12px;font-size:13px}.home-gap{display:flex;justify-content:space-between;align-items:center;flex-wrap:wrap;gap:6px;padding:0 4px}.home-quick,.home-recent,.story-intro{padding:15px;margin-bottom:12px}.home-quick h2{margin-bottom:10px}.quick-grid{display:grid;grid-template-columns:1fr;gap:0}.quick-link{display:grid;gap:3px;text-align:left;background:white;color:#27344a;padding:9px 6px;border-bottom:1px solid #edf0f3;border-radius:0;min-width:0}.quick-link:last-child{border:0}.quick-link:hover{background:#f4f5fc;color:#344dbb}.quick-link strong{font-size:14px}.quick-link span,.quick-link small{font-size:12px;font-weight:400;color:#59677a}.home-recent .section-title,.story-intro .section-title{margin-bottom:8px}.recent-word{padding:8px 0;border-bottom:1px solid #edf0f3;overflow-wrap:anywhere}.recent-word:last-child{border:0;padding-bottom:0}.recent-word .sub{margin-bottom:0}.story-intro .section-title{flex-wrap:wrap}.story-actions{margin-top:12px}
@container(max-width:760px){.home-hero{grid-template-columns:1fr;gap:14px}.hero-progress{border-left:0;border-top:1px solid #dce2f5;padding:14px 0 0}.home-stats{grid-template-columns:1fr}.metric-card+.metric-card{border-left:0;border-top:1px solid #e3e7ee;border-radius:0 0 8px 8px}.home-content-grid{grid-template-columns:1fr}.quick-grid{grid-template-columns:repeat(2,minmax(0,1fr));gap:6px}.quick-link{border:1px solid #edf0f3;border-radius:8px;padding:10px}.quick-link:last-child{border:1px solid #edf0f3}}@container(max-width:420px){.home-hero{padding:16px;gap:10px}.hero-progress{gap:5px;padding-top:10px}.hero-today{margin-top:8px;padding-top:5px}.mastery-overview{padding-top:4px;margin-top:0}.home-next-heading h2{font-size:19px}.home-section-heading{align-items:flex-start;flex-direction:column}.metric-card{padding:9px 10px}.quick-grid{grid-template-columns:1fr}.home-heading>button{margin-top:0;padding:8px 10px;font-size:13px}}
.hero-today{border-top:1px solid #dce2f5;margin-top:14px;padding-top:11px;display:grid;gap:6px}.hero-today-header{display:flex;align-items:center;justify-content:space-between;gap:6px;flex-wrap:wrap}.hero-today-header strong{font-size:13px;color:#27366a}.hero-today-metrics{display:flex;gap:12px;flex-wrap:wrap;font-size:12px;color:#59677a}.hero-today-metrics b{color:#27366a;font-variant-numeric:tabular-nums}.hero-today progress{width:100%;height:6px;accent-color:#5268d8}.hero-today p{margin:0}.hero-today:not([open]),.mastery-overview:not([open]){gap:0}.hero-today-header,.mastery-overview-title{cursor:pointer;min-height:30px}.hero-today-header:before,.mastery-overview-title:before{content:"";width:7px;height:7px;border-right:1.5px solid currentColor;border-bottom:1.5px solid currentColor;transform:rotate(-45deg);margin:0 3px}.hero-today[open] .hero-today-header:before,.mastery-overview[open] .mastery-overview-title:before{transform:rotate(45deg)}.hero-today-header>strong,.mastery-overview-title>strong{margin-right:auto}.hero-today-header:focus-visible,.mastery-overview-title:focus-visible{outline:2px solid #344dbb;outline-offset:3px}.hero-today[open] .hero-today-metrics{padding:4px 0}.recent-link{display:block;width:100%;text-align:left;background:transparent;border-radius:0;color:#27344a;font-weight:400;min-width:0}.recent-link:hover{background:#f4f5fc}.recent-link strong span{color:#5268d8;font-size:12px}

.mastery-overview{border-top:1px solid #dce2f5;padding-top:10px;margin-top:3px;display:grid;gap:7px}.mastery-overview-title{display:flex;align-items:center;justify-content:space-between;gap:8px;flex-wrap:wrap}.mastery-overview-title strong{font-size:13px;color:#27366a}.mastery-overview-title .sub{font-size:12px}.mastery-track{display:flex;height:8px;border-radius:6px;overflow:hidden;background:#e0e4ef}.mastery-track span{height:100%;min-width:0}.mastery-legend{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:4px}.mastery-legend button{display:flex;gap:5px;align-items:center;background:transparent;color:#475675;padding:5px 3px;text-align:left;font-size:12px;font-weight:400;min-width:0}.mastery-legend button:hover{background:#e4e9fb;color:#344dbb}.mastery-dot{width:8px;height:8px;border-radius:2px;flex-shrink:0}.mastery-legend button b{font-size:12px;color:#27366a;margin-left:auto;white-space:nowrap;font-variant-numeric:tabular-nums}
.secondary-switch{display:flex;width:100%;box-sizing:border-box;margin-bottom:8px}.secondary-switch button{flex:1;min-width:0;padding:7px 4px;font-size:12px;white-space:normal;overflow-wrap:anywhere}.workspace-switch button:focus-visible{outline:2px solid #344dbb;outline-offset:1px}.home-secondary .home-quick,.home-secondary .home-recent{margin-bottom:0}
</style>
