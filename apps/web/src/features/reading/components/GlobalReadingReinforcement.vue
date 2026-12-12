<script setup lang="ts">
import {ref,onBeforeUnmount,computed,onMounted,watch} from 'vue';
import {JOINT_PLAN_KEY,decodeJointSnapshot,summarizeJointProgress,type JointSnapshot,type JointProgress} from '../../learning/model/joint-progress';
import {readTiming} from '../../../shared/learning/timing/breadth-timing';
import {syncLocalActiveTiming} from '../../../shared/learning/timing/sync-active-timing';
import {resumeJointReview,sameSnapshotRaw} from '../../learning/model/joint-resume';
import {decodeJointPlanStore,type JointPlanStore,type ArchivedJointPlan} from '../../learning/model/joint-history';
import JointPlanHistory from '../../learning/components/JointPlanHistory.vue';
import LearningTrend from '../../progress/components/LearningTrend.vue';
import StrategyDailyReminder from '../../learning/components/StrategyDailyReminder.vue';
import {planJointLearning,type JointReview,type JointAllocationOptions} from '../../learning/model/joint-learning';
import {readReviewTiming,reviewPace,selectReviewPace,type ReviewPace} from '../../../shared/learning/timing/review-timing';
import {REVIEW_GOAL_KEY,reviewGoals,decodeReviewGoal,effectiveReviewBudget,type ReviewGoal} from '../../learning/model/review-goal';
import {useRouter} from 'vue-router';
const props=withDefaults(defineProps<{blocked?:boolean;minutes?:number;reserveSprint?:boolean;sprintTargets?:Record<number,number>;entry?:boolean}>(),{blocked:false});
const router=useRouter();
const panel=ref<HTMLDetailsElement|null>(null);
type ReinforcementView='today'|'plans'|'analysis';
const view=ref<ReinforcementView>('today'),visitedAnalysis=ref(false);
const views=[{id:'today',label:'本次学习'},{id:'plans',label:'计划与记录'},{id:'analysis',label:'长期分析'}] as const;
function selectView(next:ReinforcementView){view.value=next;if(next==='analysis')visitedAnalysis.value=true;if(next==='plans'&&!snapshotReadable.value&&!planBusy.value)void syncPlan()}
watch(()=>props.sprintTargets,targets=>{if(!targets)view.value='today'});
type Summary={reviewPace?:ReviewPace;observationCandidates?:{id:string;days:number;end:string}[];jointReview?:JointReview;reviewBudget?:{date:string;goal:number;processed:number;left:number;policy?:{mode:'baseline'|'focus'|'balanced'|'steady';activeDays:number;tested:number;correct:number;rate:number|null;median:number|null}};asOf:string;scope:{total:number;scanned:number;supported:number;legacy:number;limit:number;cohort:number};reinforcement:{failed:number;confirmed:number;pending:number;eligible:number;waitingInterval:number;reviewedToday:number;reviewCooldown:number;needsMeaning:number;missing:number;nextBatchAt:string|null;batch:string[];items:{id:string;text:string;timing:string;availability:string;status:string}[]}};
const data=ref<Summary|null>(null),loading=ref(false),error=ref('');let epoch=0;
const localPace=ref(reviewPace([],Date.now())),timingUnavailable=ref(false);
const pace=computed(()=>selectReviewPace(data.value?.reviewPace,localPace.value));
const reviewGoal=ref<ReviewGoal>('auto'),goalError=ref('');
function readGoal(){try{reviewGoal.value=decodeReviewGoal(localStorage.getItem(REVIEW_GOAL_KEY));goalError.value=''}catch{reviewGoal.value='auto';goalError.value='本机策略设置不可读取，采用自动配额。'}}
function changeGoal(e:Event){
 const select=e.target as HTMLSelectElement;
 if(props.blocked||loading.value||progressBusy.value||resuming.value){select.value=String(reviewGoal.value);return}
 const goal=decodeReviewGoal(select.value);
 try{if(goal==='auto')localStorage.removeItem(REVIEW_GOAL_KEY);else localStorage.setItem(REVIEW_GOAL_KEY,String(goal));reviewGoal.value=goal;goalError.value=''}
 catch{select.value=String(reviewGoal.value);goalError.value='本机策略设置保存失败，请重试。'}
}
function goalStorage(e:StorageEvent){if(e.key===null||e.key===REVIEW_GOAL_KEY)readGoal()}
const budget=computed(()=>data.value?.reviewBudget?effectiveReviewBudget(data.value.reviewBudget,reviewGoal.value):null);
function refreshPace(){try{localPace.value=reviewPace(readReviewTiming(localStorage),Date.now());timingUnavailable.value=false}catch{localPace.value=reviewPace([],Date.now());timingUnavailable.value=true}}
function allocationOptions(latest:Summary):JointAllocationOptions{return {sprintTargets:props.sprintTargets,mode:latest.reviewBudget?.policy?.mode}}
const joint=computed(()=>props.minutes!==undefined&&data.value?.jointReview&&data.value.reviewBudget?planJointLearning(props.minutes,!!props.reserveSprint,data.value.jointReview,budget.value?.left??0,pace.value.seconds,allocationOptions(data.value)):null);
const jointObservationCount=computed(()=>{const ids=new Set(data.value?.observationCandidates?.map(w=>w.id)??[]);return joint.value?.ids.filter(id=>ids.has(id)).length??0});
const snapshot=ref<JointSnapshot|null>(null),progress=ref<JointProgress|null>(null),progressBusy=ref(false),progressError=ref('');
const observed=ref<ReturnType<typeof summarizeJointProgress>|null>(null);
let progressEpoch=0,resumeEpoch=0,planEpoch=0,snapshotRaw:string|null=null;
const timingSyncBusy=ref(false),timingSyncMessage=ref('');
async function syncTiming(){
 if(timingSyncBusy.value||props.blocked||planBusy.value||progressBusy.value||resuming.value)return;
 timingSyncBusy.value=true;timingSyncMessage.value='';
 try{const r=await syncLocalActiveTiming(localStorage);timingSyncMessage.value='新增 '+r.saved+' 条，已存在 '+r.existing+' 条，未匹配 '+r.unmatched+' 条，冲突保留服务器 '+r.conflicting+' 条。';await syncPlan();await load()}
 catch{timingSyncMessage.value='部分计时可能已同步，本机样本保留，可安全重试。'}finally{timingSyncBusy.value=false}
}
const snapshotReadable=ref(false),resuming=ref(false),history=ref<ArchivedJointPlan[]>([]);
const serverRevision=ref<number|null>(null),planBusy=ref(false),legacy=ref<JointPlanStore|null>(null),legacyError=ref('');
let legacyRaw:string|null=null;
type ServerPlan={revision:number|null;store:JointPlanStore};
const legacyAvailable=computed(()=>!!(legacy.value?.current||legacy.value?.history.length));
function readLegacy(){
 try{legacyRaw=localStorage.getItem(JOINT_PLAN_KEY);legacy.value=decodeJointPlanStore(legacyRaw);legacyError.value=''}
 catch{legacy.value=null;legacyError.value='本机旧档案无法读取，原始记录仍保留。'}
}
function planStorage(e:StorageEvent){if(props.sprintTargets&&(e.key===null||e.key===JOINT_PLAN_KEY))readLegacy()}
function applyServer(next:ServerPlan){
 progressEpoch++;resumeEpoch++;progressBusy.value=false;resuming.value=false;progress.value=null;observed.value=null;
 serverRevision.value=next.revision;snapshot.value=next.store.current;history.value=next.store.history;
 snapshotRaw=JSON.stringify(next);snapshotReadable.value=true;
}
async function serverPlan(init?:RequestInit):Promise<ServerPlan>{
 const response=await fetch('/api/vocabulary/reading/joint-plan',{cache:'no-store',...init});
 if(!response.ok)throw Error(response.status===409?'服务器计划已更新，请刷新后重新确认。':'服务器联合计划暂不可用。');
 const data=await response.json();
 if(!(data.revision===null||Number.isSafeInteger(data.revision)&&data.revision>=1))throw Error('服务器计划版本无效');
 return {revision:data.revision,store:decodeJointPlanStore(JSON.stringify(data.store))};
}
function snapshotUnchanged(raw:string|null){return snapshotReadable.value&&sameSnapshotRaw(raw,snapshotRaw)}
async function syncPlan(){
 if(!props.sprintTargets||planBusy.value||resuming.value||progressBusy.value)return;
 const token=++planEpoch;planBusy.value=true;progressError.value='';snapshotReadable.value=false;
 readLegacy();
 try{const next=await serverPlan();if(token===planEpoch){if(snapshotRaw===JSON.stringify(next))snapshotReadable.value=true;else applyServer(next);await refreshProgress()}}
 catch(e){if(token===planEpoch)progressError.value=e instanceof Error?e.message:'读取服务器计划失败'}
 finally{if(token===planEpoch)planBusy.value=false}
}
async function importLegacy(){
 if(props.blocked||planBusy.value||loading.value||progressBusy.value||resuming.value||!snapshotReadable.value||serverRevision.value!==null||!legacyAvailable.value)return;
 if(!window.confirm('将本机当前计划和最近历史导入空服务器？本机原档案将继续保留。'))return;
 const token=++planEpoch;planBusy.value=true;progressError.value='';
 try{
  if(localStorage.getItem(JOINT_PLAN_KEY)!==legacyRaw||!legacy.value)throw Error('本机记录已变化，请刷新后重新确认。');
  const next=await serverPlan({method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({mode:'import',expectedRevision:null,store:legacy.value})});
  if(token===planEpoch){applyServer(next);await refreshProgress()}
 }catch(e){if(token===planEpoch){snapshotReadable.value=false;progressError.value=e instanceof Error?e.message:'导入失败'}}
 finally{if(token===planEpoch)planBusy.value=false}
}
async function refreshProgress(){
 const saved=snapshot.value,raw=snapshotRaw;if(!saved||progressBusy.value)return null;
 const token=++progressEpoch;progressBusy.value=true;progressError.value='';progress.value=null;observed.value=null;
 try{const q=new URLSearchParams({since:saved.since});const r=await fetch('/api/vocabulary/reading/joint-plan/progress?'+q,{cache:'no-store'});if(!r.ok)throw Error('服务器计划观察暂不可用，请刷新计划后重试。');const next=await r.json() as JointProgress;
 let reviews:ReturnType<typeof readReviewTiming>=[],sprint:ReturnType<typeof readTiming>=[];try{reviews=readReviewTiming(localStorage);sprint=readTiming(localStorage)}catch{}
 if(token===progressEpoch&&snapshotUnchanged(raw)){observed.value=summarizeJointProgress(saved,next,reviews,sprint);progress.value=next;return next}return null}
 catch(e){if(token===progressEpoch)progressError.value=e instanceof Error?e.message:'计划观察失败';return null}
 finally{if(token===progressEpoch)progressBusy.value=false}
}
async function savePlan(){
 if(props.blocked||loading.value||planBusy.value||progressBusy.value||resuming.value||!snapshotReadable.value||props.minutes===undefined)return;
 if(serverRevision.value===null&&legacyAvailable.value){progressError.value='请先导入本机已有计划，再保存新计划。';return}
 const raw=snapshotRaw,expectedRevision=serverRevision.value;
 if(snapshot.value&&!window.confirm('替换服务器当前联合计划？旧计划将进入服务器长期档案，实际学习记录仍保留。'))return;
 const token=++planEpoch;planBusy.value=true;progressError.value='';
 try{
  const latest=await load();if(token!==planEpoch||!latest?.jointReview||!latest.reviewBudget||props.blocked||props.minutes===undefined||!snapshotUnchanged(raw))return;
  const next=planJointLearning(props.minutes,!!props.reserveSprint,latest.jointReview,effectiveReviewBudget(latest.reviewBudget,reviewGoal.value).left,selectReviewPace(latest.reviewPace,localPace.value).seconds,allocationOptions(latest));
  const plan=decodeJointSnapshot(JSON.stringify({version:1,since:latest.asOf,total:next.total,sprintMinutes:next.sprintMinutes,sprintTarget:next.sprintMinutes?props.sprintTargets?.[next.sprintMinutes]??0:0,ids:next.ids,reinforcement:next.reinforcement,secondsPerWord:next.secondsPerWord}));
  if(!plan)throw Error('暂无计划');
  const saved=await serverPlan({method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({mode:'save',expectedRevision,plan})});
  if(token===planEpoch){applyServer(saved);await refreshProgress()}
 }catch(e){if(token===planEpoch){snapshotReadable.value=false;progressError.value=e instanceof Error?e.message:'保存计划失败'}}
 finally{if(token===planEpoch)planBusy.value=false}
}
function refreshVisiblePlan(){if(document.visibilityState==='visible'&&panel.value?.open&&!props.blocked)void syncPlan()}
onMounted(()=>{document.addEventListener('visibilitychange',refreshVisiblePlan);readGoal();window.addEventListener('storage',goalStorage);window.addEventListener('storage',planStorage);if(props.sprintTargets)readLegacy()});
async function resumeSaved(){
 const saved=snapshot.value,raw=snapshotRaw;
 if(!saved||props.blocked||loading.value||planBusy.value||progressBusy.value||resuming.value)return;
 if(!snapshotUnchanged(raw))return;
 const operation=++resumeEpoch,expectedRevision=serverRevision.value;resuming.value=true;progressError.value='';
 try{
  const current=await refreshProgress();if(operation!==resumeEpoch||!current||current.closed||props.blocked||!snapshotUnchanged(raw))return;
  const remaining=observed.value?.remaining??[];if(!remaining.length)return;
  const token=progressEpoch,q=new URLSearchParams({resumeIds:JSON.stringify(remaining)});
  const response=await fetch('/api/vocabulary/reading/reinforcement?'+q);if(!response.ok)throw Error('无法重新核验原计划复习词');
  const latest=await response.json() as Summary;
  if(operation!==resumeEpoch||token!==progressEpoch||props.blocked||!snapshotUnchanged(raw)||!latest.jointReview||!latest.reviewBudget)return;
  readGoal();const result=resumeJointReview(saved,current,{asOf:latest.asOf,jointReview:latest.jointReview},effectiveReviewBudget(latest.reviewBudget,reviewGoal.value).left);
  if(result.ids.length){const fresh=await serverPlan();if(operation!==resumeEpoch||props.blocked||!snapshotUnchanged(raw))return;if(fresh.revision!==expectedRevision){applyServer(fresh);progressError.value='服务器计划已在其他设备更新，请重新核对。';return}await router.push({name:'practice',query:{reviewWords:result.ids}});return}
  progressError.value=result.closed?'该学习日已结束，请保存新计划。':result.budgetDeferred?'今日推荐复习额度已用完。':'剩余词暂不符合当前复习资格（冷却、排程或词条变化），原计划保留。';
 }catch(e){if(operation===resumeEpoch&&snapshotUnchanged(raw))progressError.value=e instanceof Error?e.message:'续学失败'}finally{if(operation===resumeEpoch)resuming.value=false}
}
async function resumeSprint(){
 const saved=snapshot.value,raw=snapshotRaw,revision=serverRevision.value;
 if(!saved?.sprintMinutes||props.blocked||loading.value||planBusy.value||progressBusy.value||resuming.value||!snapshotUnchanged(raw))return;
 const token=++resumeEpoch;resuming.value=true;progressError.value='';
 try{
  const current=await refreshProgress();
  if(token!==resumeEpoch||props.blocked||!current||current.closed||!snapshotUnchanged(raw)||!observed.value||observed.value.sprintWords>=saved.sprintTarget)return;
  const fresh=await serverPlan();
  if(token!==resumeEpoch||props.blocked||!snapshotUnchanged(raw))return;
  if(fresh.revision!==revision){applyServer(fresh);progressError.value='服务器计划已在其他设备更新，请重新核对。';return}
  await router.push({name:'sprint',query:{minutes:String(saved.sprintMinutes)},hash:'#breadth-time'});
 }catch(e){if(token===resumeEpoch)progressError.value=e instanceof Error?e.message:'续学失败'}finally{if(token===resumeEpoch)resuming.value=false}
}
const recommendedBatch=computed(()=>data.value?.reinforcement.batch.slice(0,budget.value?.left??0)??[]);
async function load(){
 if(loading.value||props.blocked)return null;
 const token=++epoch;loading.value=true;error.value='';readGoal();refreshPace();
 try{const r=await fetch('/api/vocabulary/reading/reinforcement');if(!r.ok)throw Error('补强计划暂不可用');const next=await r.json() as Summary;if(token===epoch){data.value=next;return next}return null}
 catch(e){if(token===epoch){data.value=null;error.value=e instanceof Error?e.message:'读取失败'}return null}
 finally{if(token===epoch)loading.value=false}
}
async function startJoint(){
 if(props.blocked||loading.value||progressBusy.value||resuming.value||props.minutes===undefined)return;
 const latest=await load();if(!latest?.jointReview||!latest.reviewBudget||props.blocked||props.minutes===undefined)return;
 const plan=planJointLearning(props.minutes,!!props.reserveSprint,latest.jointReview,effectiveReviewBudget(latest.reviewBudget,reviewGoal.value).left,selectReviewPace(latest.reviewPace,localPace.value).seconds,allocationOptions(latest));
 if(plan.ids.length)await router.push({name:'practice',query:{reviewWords:plan.ids}});
}
async function start(){
 if(props.blocked||loading.value||progressBusy.value||resuming.value)return;
 const latest=await load();
 if(!latest||props.blocked||!latest.reviewBudget)return;
 const ids=latest.reinforcement.batch.slice(0,effectiveReviewBudget(latest.reviewBudget,reviewGoal.value).left);
 if(ids.length)await router.push({name:'practice',query:{reviewWords:ids}});
}
function toggle(e:Event){if((e.currentTarget as HTMLDetailsElement).open){void load();if(props.sprintTargets)void syncPlan()}}
function openEntry(){if(props.entry&&panel.value){view.value='today';panel.value.open=true}}
onMounted(openEntry);watch(()=>props.entry,openEntry);watch(()=>props.blocked,blocked=>{if(!blocked&&panel.value?.open&&props.entry&&!data.value)void load()});
onBeforeUnmount(()=>{document.removeEventListener('visibilitychange',refreshVisiblePlan);epoch++;progressEpoch++;resumeEpoch++;planEpoch++;window.removeEventListener('storage',goalStorage);window.removeEventListener('storage',planStorage)});
</script>
<template>
 <details ref="panel" :id="props.entry?'breadth-reinforcement':undefined" class="global-reinforcement" @toggle="toggle">
  <summary><strong>阅读词汇补强</strong><span v-if="data&&!loading" class="sub">{{data.reinforcement.eligible}} 个可复习</span></summary>
  <p class="sub">独立于万词速览预算；优先处理实际回忆失败且已结束冷却的词。普通复习可能包含相同词条，开始前重新核对补强范围，完成后按数据库记录轮换。</p>
  <div v-if="loading" class="reinforcement-skeleton" role="status" aria-label="正在核对补强任务"><span></span><span></span></div>
  <p v-if="blocked&&entry" class="sub">当前学习批次或资料操作尚未结束。完成后即可核对补强任务。</p>
  <p v-if="error" class="sub" role="alert">{{error}}</p>
  <div v-if="sprintTargets" class="reinforcement-switch" role="group" aria-label="补强学习视图"><button v-for="item in views" :key="item.id" type="button" :aria-pressed="view===item.id" @click="selectView(item.id)">{{item.label}}</button></div>
  <div v-show="!sprintTargets||view==='today'" class="reinforcement-today">
  <template v-if="data&&!loading">
   <StrategyDailyReminder v-if="sprintTargets&&view==='today'" @review="selectView('analysis')"/>
   <div v-if="sprintTargets&&snapshot" class="row saved-plan-entry"><span class="sub">已保存 {{snapshot.total}} 分钟联合计划</span><button type="button" class="quiet" @click="selectView('plans')">查看执行记录 →</button></div>
   <div v-if="budget&&data.reviewBudget" class="row"><label>每日建议复习量 <select :value="String(reviewGoal)" :disabled="blocked||loading||planBusy||progressBusy||resuming" @change="changeGoal"><option value="auto">自动（{{data.reviewBudget.goal}}词）</option><option v-for="goal in reviewGoals" :key="goal" :value="String(goal)">{{goal}}词/天</option></select></label></div>
   <p v-if="goalError" class="sub" role="alert">{{goalError}}</p>
   <p v-if="budget" class="sub">{{budget.date}} · 今日已复习 {{budget.processed}} / {{budget.goal}} 个不同词条 · 推荐剩余 {{budget.left}} 词。各入口实际 review 记录合计，重复作答按词去重。设置仅保存在本浏览器；已保存计划和新词预算保持原样。</p>
   <p v-if="data.reviewBudget?.policy" class="sub">近7个完整学习日：{{data.reviewBudget.policy.activeDays}} 个活跃日 · 首次回忆 {{data.reviewBudget.policy.tested}} 次<template v-if="data.reviewBudget.policy.rate!==null"> · 自评成功率 {{data.reviewBudget.policy.rate}}%</template>。{{data.reviewBudget.policy.mode==='baseline'?'至少3个活跃日且30次回忆后启用个人配额。':data.reviewBudget.policy.mode==='focus'?'降低单日复习负担，集中巩固。':data.reviewBudget.policy.mode==='balanced'?'按近期学习量稳步安排。':'按近期学习量安排，最多30词。'}}<template v-if="reviewGoal!=='auto'"> 当前使用手动配额；自动建议 {{data.reviewBudget.goal}} 词。</template> 新词预算保持独立。</p>
   <p v-if="budget&&!budget.left" class="sub">今日推荐复习量已完成，优先继续积累新词；仍可从练习中心手动复习。</p>
   <section v-if="joint" class="joint-plan">
    <strong>本次联合任务 · {{joint.total}} 分钟</strong>
    <p v-if="joint.allocation!=='baseline'||joint.focus" class="sub">{{joint.allocation==='sprint'?'将剩余时间用于更多速览目标，保留原可完成的复习词数。':joint.allocation==='review'?'较短速览时间已可满足原目标，余量用于复习或阅读。':joint.allocation==='inventory'?'当前时长暂无可执行速览目标，保留复习安排。':'保持新词预留时间。'}}<template v-if="joint.focus"> 近期自评回忆偏低，专项补强优先占约三分之二复习容量（不足时由普通词补齐）。</template></p>
    <p v-if="jointObservationCount" class="sub">含 {{jointObservationCount}} 个即将失去延迟回忆观察机会的到期词，优先填补开放窗口；与常规复习共享原有配额。</p>
    <p class="sub">新词速览预留 {{joint.sprintMinutes}} 分钟；复习可用 {{joint.reviewMinutes}} 分钟。补强 {{joint.reinforcement}} 词、常规到期 {{joint.regular}} 词，合计 {{joint.ids.length}} 个不同的已认识词，按{{joint.secondsPerWord}}秒/词{{pace.source==='server'?'（跨设备实测与缓冲）':pace.source==='local'?'（本机实测与缓冲）':'（初始试学估计）'}}约 {{joint.estimatedReviewMinutes.toFixed(1)}} 分钟。</p>
    <div class="row"><RouterLink v-if="joint.sprintMinutes&&!blocked" :to="{name:'sprint',query:{minutes:String(joint.sprintMinutes)},hash:'#breadth-time'}">进入预留速览 →</RouterLink><button v-if="joint.ids.length" type="button" :disabled="blocked||loading||planBusy||progressBusy||resuming" @click="startJoint">开始联合复习 {{joint.ids.length}} 词</button></div>
    <p v-if="joint.unusedReviewMinutes>0" class="sub">余下约 {{joint.unusedReviewMinutes.toFixed(1)}} 分钟可用于阅读。每次点击重新核对候选；这是本次建议分配，实际复习时间和新词数量以学习记录为准。</p>
    <p class="sub">近7天{{pace.source==='local'?'本机':data.reviewPace?'服务器':'本机'}} {{pace.samples}} 个不同词条有效计时样本，累计 {{pace.minutes}} 分钟。{{pace.measured?'使用较慢四分位耗时加20%缓冲。':'至少10个不同词且累计120秒后使用个人估计。'}}<template v-if="timingUnavailable&&pace.source!=='server'"> 本机样本暂不可读取。</template>计时仅覆盖词卡作答前台活动，实际总用时仍可能更长。</p>
    <p class="sub">常规复习覆盖全部个人词库的已认识词，优先开放且尚未观察的延迟回忆窗口；其余按到期顺序安排。风险词冷却期间暂缓进入本联合批次。独立速览、普通复习和补强仍可使用。</p>
    <button v-if="sprintTargets&&(joint.ids.length||(joint.sprintMinutes&&sprintTargets[joint.sprintMinutes]))" type="button" class="quiet" @click="selectView('plans')">保存或继续联合计划 →</button>
   </section>
   <p class="sub">最近 {{data.scope.scanned}} / {{data.scope.total}} 份归档 · {{data.scope.supported}} 份有完整证据 · {{data.scope.cohort}} 个不同词条。<template v-if="data.scope.legacy"> {{data.scope.legacy}} 份旧归档缺完整证据。</template></p>
   <template v-if="data.scope.supported">
    <div class="metrics"><div><span>可复习</span><b>{{data.reinforcement.eligible}}</b></div><div><span>间隔或冷却</span><b>{{data.reinforcement.waitingInterval+data.reinforcement.reviewedToday+data.reinforcement.reviewCooldown}}</b></div><div><span>复测成功</span><b>{{data.reinforcement.confirmed}}</b></div></div>
    <p v-if="data.reinforcement.needsMeaning||data.reinforcement.missing" class="sub">待补释义 {{data.reinforcement.needsMeaning}} · 已不存在 {{data.reinforcement.missing}}</p>
    <button v-if="recommendedBatch.length" type="button" :disabled="blocked||loading||planBusy||progressBusy||resuming" @click="start">开始补强 {{recommendedBatch.length}} 词</button>
    <p v-else-if="data.reinforcement.batch.length&&budget&&!budget.left" class="sub">剩余待补强词可在下一学习日继续。</p>
    <p v-else-if="data.reinforcement.nextBatchAt" class="sub">下一词可复习：{{new Date(data.reinforcement.nextBatchAt).toLocaleString('zh-CN')}}</p>
    <p v-else class="sub">当前范围暂无可直接补强的词。</p>
   </template>
   <p v-else class="sub">完成并归档含词汇证据的阅读计划后，此处可核对延迟回忆失败。</p>
   <p class="sub">仅核查最近 {{data.scope.limit}} 份归档；更新于 {{new Date(data.asOf).toLocaleString('zh-CN')}}。</p>
  </template>
  <div class="row"><button type="button" class="quiet" :disabled="blocked||loading" @click="load">刷新补强</button><RouterLink :to="{name:'reading-lab'}">查看阅读计划 →</RouterLink></div>
  </div>
   <section v-if="sprintTargets" v-show="view==='plans'" class="joint-plan" aria-label="计划与记录">
    <div class="row"><strong>本次计划执行记录</strong><button v-if="joint&&(joint.ids.length||(joint.sprintMinutes&&sprintTargets[joint.sprintMinutes]))" type="button" class="quiet" :disabled="blocked||loading||planBusy||progressBusy||resuming||!snapshotReadable||(serverRevision===null&&legacyAvailable)" @click="savePlan">{{snapshot?'替换为当前建议':'保存当前建议'}}</button></div>
    <p v-if="progressError" class="sub" role="alert">{{progressError}}</p>
    <p v-if="legacyError" class="sub" role="alert">{{legacyError}}</p>
    <div class="row"><button class="quiet" type="button" :disabled="planBusy||progressBusy||resuming" @click="syncPlan">刷新服务器计划</button><button v-if="snapshotReadable&&serverRevision===null&&legacyAvailable" type="button" :disabled="blocked||planBusy||loading||progressBusy||resuming" @click="importLegacy">导入本机旧计划</button></div>
    <p v-if="snapshotReadable&&legacyAvailable" class="sub">{{serverRevision===null?'检测到本机旧计划，请先导入。':'本机旧档案仍独立保留；服务器已有计划时不自动覆盖。'}}</p>
    <details v-if="legacyAvailable&&serverRevision!==null"><summary>本机旧档案（保留）</summary><p v-if="legacy?.current" class="sub">原当前计划：{{new Date(legacy.current.since).toLocaleString('zh-CN')}} · {{legacy.current.total}} 分钟</p><JointPlanHistory :history="legacy?.history??[]"/></details>
    <div v-if="progressBusy||planBusy" class="reinforcement-skeleton" role="status" aria-label="正在核对计划记录"><span></span><span></span></div>
    <template v-if="snapshot">
     <p class="sub">服务器计划 {{new Date(snapshot.since).toLocaleString('zh-CN')}} · {{snapshot.total}} 分钟；速览建议 {{snapshot.sprintTarget}} 词 / {{snapshot.sprintMinutes}} 分钟，定向复习 {{snapshot.ids.length}} 词。</p>
     <template v-if="observed&&progress">
      <p class="sub">计划开始后：速览处理 {{observed.sprintWords}} 词<template v-if="progress.truncated">（仅前2000条操作）</template> · 实际认识确认 {{observed.promoted}} 词；目标复习 {{observed.reviewed}} / {{snapshot.ids.length}}（首次成功 {{observed.correct}}，补强 {{observed.reinforced}}）。</p>
      <p class="sub">有效计时（服务器优先、本机补充）：速览 {{observed.sprintTime.milliseconds===null?'—':(observed.sprintTime.milliseconds/60000).toFixed(1)+' 分'}}（{{observed.sprintTime.timed}}/{{observed.sprintTime.records}} 条）；目标首次复习 {{observed.reviewTime.milliseconds===null?'—':(observed.reviewTime.milliseconds/60000).toFixed(1)+' 分'}}（{{observed.reviewTime.timed}}/{{observed.reviewTime.records}} 条）；合计 {{observed.totalMilliseconds===null?'—':(observed.totalMilliseconds/60000).toFixed(1)+' 分'}}。</p>
      <p v-if="progress.closed" class="sub">该计划已到北京时间学习日结束，观察截止于当日。</p>
      <div v-else class="row"><button v-if="snapshot.sprintMinutes&&observed.sprintWords<snapshot.sprintTarget" type="button" :disabled="blocked||loading||planBusy||progressBusy||resuming||!snapshotReadable" @click="resumeSprint">核验并继续速览 →</button><button v-if="observed.remaining.length" type="button" :disabled="blocked||loading||planBusy||progressBusy||resuming||!snapshotReadable" @click="resumeSaved">核验并继续剩余 {{observed.remaining.length}} 词</button><span v-else class="sub">目标复习已处理完成。</span></div>
     </template>
     <button class="quiet" type="button" :disabled="planBusy||progressBusy||resuming" @click="syncPlan">刷新执行记录</button>
     <p class="sub">服务器保留当前计划及长期档案，默认载入最近30份；保存时检查版本，续学前重新核对服务器计划、原目标顺序、当前资格与配额。新计时尝试同步至服务器，可手动重试本机最近31天样本。观察期截至北京时间当日结束。期间其他入口的同目标复习和全部速览操作也计入；计时仅汇总有匹配样本的作答，缺失保留未知。</p>
    </template>
    <p v-else class="sub">读取服务器计划后保存建议，开始记录实际学习表现。</p>
    <div class="row"><button class="quiet" type="button" :disabled="blocked||planBusy||progressBusy||resuming||timingSyncBusy" @click="syncTiming">{{timingSyncBusy?'同步中…':'同步本机学习计时'}}</button></div>
    <p v-if="timingSyncMessage" class="sub" role="status">{{timingSyncMessage}}</p>
    <JointPlanHistory :history="history" server/>
   </section>
  <section v-if="sprintTargets&&visitedAnalysis" v-show="view==='analysis'" class="reinforcement-analysis" aria-label="长期分析"><LearningTrend :entry="view==='analysis'"/></section>
 </details>
</template>
<style scoped>.global-reinforcement{padding:10px 0;border-top:1px solid #8883} .joint-plan{display:grid;gap:6px;padding:8px;background:#8881;border-radius:6px}.joint-plan p{margin:0}.global-reinforcement summary{cursor:pointer}.global-reinforcement summary .sub{margin-left:8px}.metrics{display:grid;grid-template-columns:repeat(3,minmax(0,1fr));gap:6px}.metrics>div{display:grid;gap:4px;padding:8px;background:#8881;border-radius:6px}.metrics span{font-size:12px}.metrics b{font-size:20px}.reinforcement-skeleton{display:grid;gap:8px}.reinforcement-skeleton span{height:14px;border-radius:4px;background:#8882}.reinforcement-skeleton span:last-child{width:65%}.reinforcement-switch{display:flex;gap:3px;flex-wrap:wrap;background:#8881;border:1px solid #8883;border-radius:8px;padding:3px;margin:10px 0}.reinforcement-switch button{flex:1 1 auto;background:transparent;border:0;border-radius:5px;padding:7px 10px;color:inherit;font-size:13px}.reinforcement-switch button[aria-pressed="true"]{background:#5268d81a;color:inherit;font-weight:600;box-shadow:inset 0 0 0 1px #5268d855}.reinforcement-switch button:focus-visible{outline:2px solid #5268d8;outline-offset:1px}.reinforcement-today,.reinforcement-analysis{display:grid;gap:8px}.saved-plan-entry{justify-content:space-between;flex-wrap:wrap}</style>
