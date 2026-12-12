<script setup lang="ts">
import {computed,ref,watch} from 'vue';
import {cardPlanProgress,missingCardBrief} from '../model/studio-card-progress';
import StudioTopicInsights from './StudioTopicInsights.vue';
import StudioLibraryCoverage from '../../catalog/components/StudioLibraryCoverage.vue';
import StudioProductionEfficiency from './StudioProductionEfficiency.vue';
import StudioNextPlan from './StudioNextPlan.vue';
import StudioRoadmap from '../../components/StudioRoadmap.vue';
import StudioCharacterReference from '../../media/components/StudioCharacterReference.vue';
import type {SeriesImageBatch} from '../../media/model/studio-series-image-apply';
import type {CreationAsset} from '../../catalog/model/studio-library';
import StudioSeriesCanonAudit from '../../reading/components/StudioSeriesCanonAudit.vue';
import {normalizeSeriesCanon,type SeriesCanon,type SeriesCharacter,type SeriesScene} from '../../reading/model/studio-series-canon-rules';
import {canStartSeriesChapter} from '../../reading/model/studio-series-rules';
import type {ReadingStrategy} from '../model/studio-batch-adaptive';
import type {ScheduledTarget,Coverage} from '../../reading/model/studio-reading-sequence';
import {buildBatchPlan,savedTopicMatching,levels,modes,canRunTask,canRecoverTask,type Level,type Mode,type TaskState} from '../model/studio-batch-rules';
import {batchAssetId,type BatchResult} from '../model/studio-batch-archive';
import {chatRequestId} from '../../../immersion/model/chat-compose';
type Task={id:string;ordinal:number;title:string;level:Level;prompt:string;status:TaskState;attempts:number;result:string|null;error:string|null;startedAt:string|null;completedAt:string|null;targets:ScheduledTarget[]|null;coverage:(Coverage&{valid:boolean;issues:string[];kind?:'cards';extra?:number;duplicates?:number;invalid?:number})|null};
type Plan={id:string;title:string;provider:'codex'|'api';mode:Mode;createdAt:string;readingStrategy?:Record<string,ReadingStrategy>|null;seriesPremise?:string|null;seriesCanon?:SeriesCanon|null;tasks:Task[]};
type Summary=Omit<Plan,'tasks'>&{tasks:{status:TaskState}[]};
const props=defineProps<{disabled:boolean;banks:{id:string;name:string}[];currentBankId:string|null;assetIds:string[];candidateAssets:CreationAsset[];archive:(result:BatchResult)=>boolean;applyImages:(batch:SeriesImageBatch)=>void}>();
const emit=defineEmits<{busy:[value:boolean];openAsset:[id:string];reuseCards:[result:BatchResult];repairCards:[brief:{prompt:string;level:Level;provider:'codex'|'api'}]}>();
const title=ref(''),provider=ref<'codex'|'api'>('codex'),mode=ref<Mode>('reading'),selectedLevels=ref<Level[]>(['A2','B1']),topics=ref(''),requirements=ref('优先真实生活场景，词汇与搭配自然复现。阅读篇幅充足，理解题侧重主旨和信息定位。');
const plan=ref<Plan|null>(null),plans=ref<Summary[]>([]),busy=ref(false),paused=ref(false),error=ref(''),notice=ref(''),opened=ref(false),createId=ref<string|null>(null),createFingerprint=ref('');
const names:Record<Mode,string>={cards:'词卡',reading:'阅读',exercise:'练习',story:'故事策划'};
const topicSources={headword:'词形',meaning:'释义',collocation:'同义项搭配',example:'例句'};
const statusNames:Record<TaskState,string>={pending:'待生成',running:'生成中',failed:'失败 / 中断',succeeded:'已生成'};
const seriesMode=ref(false),seriesPremise=ref(''),characters=ref<SeriesCharacter[]>([]),scenes=ref<SeriesScene[]>([]),seriesSetting=ref(''),seriesRules=ref(''),visualStyle=ref(''),visualPalette=ref(''),visualSetting=ref(''),visualReference=ref('');
const canonDraft=computed(()=>({characters:characters.value,...(scenes.value.length?{scenes:scenes.value}:{}),setting:seriesSetting.value,rules:seriesRules.value,...(visualStyle.value.trim()||visualPalette.value.trim()||visualSetting.value.trim()||visualReference.value?{visual:{style:visualStyle.value,palette:visualPalette.value,setting:visualSetting.value,referenceImage:visualReference.value}}:{})}));
const hasCanon=computed(()=>characters.value.length>0||scenes.value.length>0||!!seriesSetting.value.trim()||!!seriesRules.value.trim()||!!visualStyle.value.trim()||!!visualPalette.value.trim()||!!visualSetting.value.trim()||!!visualReference.value);
const matchTopics=ref(false),prioritizeGaps=ref(false),adaptiveReading=ref(false),reuseHistory=ref(true),useTargets=ref(false),targetBankId=ref(props.currentBankId||''),targetCount=ref(8);
watch(()=>props.banks,()=>{if(!props.banks.some(b=>b.id===targetBankId.value))targetBankId.value=props.banks.find(b=>b.id===props.currentBankId)?.id||props.banks[0]?.id||''},{immediate:true});
const input=computed(()=>({title:title.value,provider:provider.value,mode:mode.value,levels:selectedLevels.value,topics:topics.value.split(/\r?\n/u).map(t=>t.trim()).filter(Boolean),requirements:requirements.value,...(mode.value==='reading'&&seriesMode.value?{seriesPremise:seriesPremise.value,...(hasCanon.value?{seriesCanon:canonDraft.value}:{})}:{}),...((mode.value==='reading'||mode.value==='cards')&&useTargets.value?{targetBankId:targetBankId.value,targetCount:targetCount.value,...(mode.value==='reading'?{reuseHistory:reuseHistory.value,adaptiveReading:adaptiveReading.value,prioritizeGaps:prioritizeGaps.value,...(matchTopics.value?{matchTopics:true}:{})}:{})}:{})}));
const activeTask=ref<string|null>(null),executing=ref(false);
const count=computed(()=>input.value.levels.length*input.value.topics.length);
const done=computed(()=>plan.value?.tasks.filter(t=>t.status==='succeeded').length??0);
const pending=computed(()=>plan.value?.tasks.filter(t=>t.status==='pending').length??0);
const totalTargets=computed(()=>plan.value?.tasks.reduce((sum,t)=>sum+(t.targets?.length??0),0)??0);
const cardProgress=computed(()=>plan.value?.mode==='cards'?cardPlanProgress(plan.value.tasks):null);
const distinctTargets=computed(()=>new Set(plan.value?.tasks.flatMap(t=>(t.targets??[]).map(w=>w.id))??[]).size);
const crossPlanTargets=computed(()=>plan.value?.tasks.reduce((sum,t)=>sum+(t.targets?.filter(w=>w.role==='repeat'&&!!w.previousTaskId).length??0),0)??0);
const strategyRows=computed(()=>Object.values(plan.value?.readingStrategy??{}));
const strategyLabels={insufficient:'默认策略 · 证据不足',consolidate:'巩固',maintain:'保持',stretch:'拓展'};
const repeatTargets=computed(()=>plan.value?.tasks.reduce((sum,t)=>sum+(t.targets?.filter(w=>w.role==='repeat').length??0),0)??0);
const seriesReady=(task:Task)=>!plan.value?.seriesPremise||canStartSeriesChapter(plan.value.tasks,task.ordinal);
const batchReady=computed(()=>!!plan.value?.tasks.some(t=>t.status==='pending'&&seriesReady(t)));
const hasRunning=computed(()=>!!plan.value?.tasks.some(t=>t.status==='running'));
const topicBusy=ref(false),coverageBusy=ref(false),efficiencyBusy=ref(false),nextPlanBusy=ref(false),roadmapBusy=ref(false);
function roadmapStatus(value:boolean){roadmapBusy.value=value;emit('busy',value)}
function nextPlanStatus(value:boolean){nextPlanBusy.value=value;emit('busy',value)}
function efficiencyStatus(value:boolean){efficiencyBusy.value=value;emit('busy',value)}
function coverageStatus(value:boolean){coverageBusy.value=value;emit('busy',value)}
const locked=computed(()=>props.disabled||busy.value||topicBusy.value||coverageBusy.value||efficiencyBusy.value||nextPlanBusy.value||roadmapBusy.value);
function topicStatus(value:boolean){topicBusy.value=value;emit('busy',value)}
function applyNextPlan(draft:{bankId:string;level:Level;provider:'codex'|'api';cap:number;topics:string[]}){
 if(locked.value||mode.value!=='reading'||draft.bankId!==targetBankId.value||draft.provider!==provider.value||draft.cap!==targetCount.value||!selectedLevels.value.includes(draft.level)||!draft.topics.length)return;
 if(!window.confirm('填入单等级 '+draft.level+' 推荐草稿？将替换当前未保存的名称、等级和主题，保留共同创作要求及已保存计划。'))return;
 seriesMode.value=false;title.value=draft.level+' · 阅读补缺计划';selectedLevels.value=[draft.level];topics.value=draft.topics.join('\n');useTargets.value=true;prioritizeGaps.value=true;reuseHistory.value=true;adaptiveReading.value=true;matchTopics.value=true;notice.value='推荐草稿已填入；请检查主题与共同要求，再保存生产计划。';
}
async function api<T>(path:string,body?:unknown):Promise<T>{
 const r=await fetch('/api/cms/story'+path,{method:body===undefined?'GET':'POST',headers:{'Content-Type':'application/json','X-Lingo-Local-Studio':'1'},...(body===undefined?{}:{body:JSON.stringify(body)})});
 const data=await r.json().catch(()=>null);if(!r.ok)throw Error(Array.isArray(data?.message)?data.message.join('；'):data?.message||'生产任务请求失败');return data;
}
async function run(fn:()=>Promise<void>){if(locked.value)return;busy.value=true;emit('busy',true);error.value='';notice.value='';try{await fn()}catch(e){error.value=e instanceof Error?e.message:'操作失败'}finally{busy.value=false;emit('busy',false)}}
async function loadPlans(){plans.value=await api<Summary[]>('/batch-plans')}
function refresh(){void run(async()=>{await loadPlans();if(plan.value)plan.value=await api<Plan>('/batch-plans/'+encodeURIComponent(plan.value.id))})}
function show(){opened.value=!opened.value;if(opened.value&&!plans.value.length)refresh()}
function open(id:string){if(locked.value)return false;opened.value=true;void run(async()=>{plan.value=await api<Plan>('/batch-plans/'+encodeURIComponent(id))});return true}
defineExpose({openPlan:open});
function create(){
 if(locked.value)return;
 void run(async()=>{
  const fingerprint=JSON.stringify(input.value);
  if(createFingerprint.value!==fingerprint||!createId.value){createId.value=chatRequestId();createFingerprint.value=fingerprint}
  const raw={id:createId.value,...input.value};buildBatchPlan(raw);
  const saved=await api<Plan>('/batch-plans',raw);
  if('matchTopics' in raw&&raw.matchTopics===true&&!savedTopicMatching(saved.tasks)){
   plan.value=null;
   await loadPlans();
   throw Error('计划 '+saved.id+' 已保存，但当前 API 未返回题材匹配证据。请升级 API 后核对已有计划，避免重复创建或直接生成。');
  }
  if('seriesPremise' in raw&&raw.seriesPremise!==undefined&&saved.seriesPremise!==raw.seriesPremise.trim()){plan.value=null;await loadPlans();throw Error('计划已保存，但 API 未确认连续课程设定，请升级 API 并核对原计划，避免重复创建。')}
  if('seriesCanon' in raw&&raw.seriesCanon!==undefined){let confirmed=false;try{confirmed=JSON.stringify(normalizeSeriesCanon(saved.seriesCanon))===JSON.stringify(normalizeSeriesCanon(raw.seriesCanon))}catch{}if(!confirmed){plan.value=null;await loadPlans();throw Error('计划已保存，但 API 未确认人物档案，请升级 API 并核查原计划。')}}
  plan.value=saved;createId.value=null;createFingerprint.value='';notice.value='计划已保存，尚未调用模型。';await loadPlans()
 });
}
function update(task:Task){if(plan.value)plan.value={...plan.value,tasks:plan.value.tasks.map(t=>t.id===task.id?task:t)}}
function archive(task:Task){
 const p=plan.value;
 if(!p||task.status!=='succeeded'||!task.result||!task.completedAt)return false;
 return props.archive({id:task.id,title:task.title,prompt:task.prompt,result:task.result,mode:p.mode,level:task.level,provider:p.provider,completedAt:task.completedAt});
}
function reuseCards(task:Task){const p=plan.value;if(locked.value||p?.mode!=='cards'||task.status!=='succeeded'||!task.result||!task.completedAt)return;emit('reuseCards',{id:task.id,title:task.title,prompt:task.prompt,result:task.result,mode:p.mode,level:task.level,provider:p.provider,completedAt:task.completedAt})}
function repairMissing(task:Task){const brief=missingCardBrief(task);if(locked.value||!plan.value||!brief)return;emit('repairCards',{prompt:brief,level:task.level,provider:plan.value.provider})}
async function copyMissing(task:Task){if(locked.value)return;const brief=missingCardBrief(task);if(!brief)return;try{await navigator.clipboard.writeText('目标等级 '+task.level+'。\n'+brief);notice.value='遗漏义项补建指令已复制，可在创作助手中提交；尚未调用模型。'}catch{error.value='复制失败，请查看目标词及遗漏状态。'}}
function archiveOnly(task:Task){if(locked.value)return;error.value='';notice.value='';if(archive(task))notice.value='候选已归档（已有修订保留）。';else error.value='归档失败，原生成结果仍在数据库，可整理资料库后重试。'}
async function execute(task:Task){
 activeTask.value=task.id;
 const result=await api<Task>('/batch-tasks/'+encodeURIComponent(task.id)+'/run',{consent:true,expectedAttempts:task.attempts});
 update(result);
 if(result.status!=='succeeded'){error.value=result.error||'生成失败，队列暂停';return false}
 if(!archive(result)){error.value='已生成并保存数据库，候选归档失败；请先整理资料库并重试归档。';return false}
 return true;
}
function start(task?:Task){
 if(locked.value||!plan.value||hasRunning.value)return;
 const p=plan.value;
 const firstBlocked=p.seriesPremise?p.tasks.find(t=>t.status!=='succeeded'):undefined;
 const tasks=task?(seriesReady(task)?[task]:[]):p.seriesPremise&&firstBlocked?.status!=='pending'?[]:p.tasks.filter(t=>t.status==='pending');
 if(!tasks.length||tasks.some(t=>!canRunTask(t.status,t.attempts)))return;
 if(!window.confirm('确认调用 '+plan.value.provider+' 模型，最多 '+tasks.length+' 次？任务指令可能包含已预览的个人词汇与释义；连续课程还会发送上一章原始候选作为上下文。失败时暂停；已开始的一次调用可能消耗额度。'))return;
 paused.value=false;
 void run(async()=>{
  executing.value=true;
  try{for(const item of tasks){if(paused.value)break;if(!await execute(item))break}}
  finally{activeTask.value=null;executing.value=false;const id=plan.value?.id;if(id)try{plan.value=await api<Plan>('/batch-plans/'+encodeURIComponent(id));await loadPlans()}catch{if(!error.value)error.value='任务状态刷新失败，请重新读取，避免重复调用'}}
  if(!error.value)notice.value=paused.value?'已暂停，完成结果保留。':'本次运行已结束。';
 });
}
function recover(task:Task){
 if(locked.value||!canRecoverTask(task.status,task.startedAt,Date.now())||!window.confirm('标记中断任务为失败？原模型调用可能已经消耗额度。恢复不会自动重试。'))return;
 void run(async()=>{update(await api<Task>('/batch-tasks/'+encodeURIComponent(task.id)+'/recover',{confirmed:true,expectedAttempts:task.attempts}));notice.value='任务已标记为中断，可手动重试。'});
}
</script>
<template>
<section class="batch-production">
<div class="section-title"><div><strong>AI 批量生产计划</strong><p class="sub">按主题 × CEFR 等级拆分独立任务，生成后保存数据库并归档待审核候选。</p></div><button type="button" class="quiet" :disabled="locked" @click="show">{{opened?'收起':'打开生产计划'}}</button></div>
<template v-if="opened">
<StudioProductionEfficiency :disabled="disabled||busy||topicBusy||coverageBusy||nextPlanBusy||roadmapBusy" @busy="efficiencyStatus"/>
<div class="row"><button type="button" class="quiet" :disabled="locked" @click="refresh">刷新计划与任务状态</button><label>最近计划<select :disabled="locked" :value="plan?.id||''" @change="open(($event.target as HTMLSelectElement).value)"><option value="" disabled>选择计划</option><option v-for="p in plans" :key="p.id" :value="p.id">{{p.title}} · {{p.tasks.filter(t=>t.status==='succeeded').length}}/{{p.tasks.length}}</option></select></label></div>
<details><summary>新建分级生产计划</summary><div class="batch-fields"><label>计划名称<input v-model="title" maxlength="120" :disabled="locked"></label><label>内容类型<select v-model="mode" :disabled="locked"><option v-for="m in modes" :key="m" :value="m">{{names[m]}}</option></select></label><label>模型<select v-model="provider" :disabled="locked"><option value="codex">本机 Codex</option><option value="api">第三方 API</option></select></label></div>
<label v-if="mode==='reading'" class="batch-level"><input v-model="seriesMode" type="checkbox" :disabled="locked"> 连续阅读课程（共享人物与情节）</label><label v-if="mode==='reading'&&seriesMode">共同设定<textarea v-model="seriesPremise" :disabled="locked" maxlength="350" rows="3" placeholder="人物、地点、主要目标、贯穿全篇的冲突或知识线"></textarea></label><details v-if="mode==='reading'&&seriesMode"><summary>人物档案与连续性约束（可选）</summary><div v-for="(c,i) in characters" :key="i" class="batch-task"><div class="batch-fields"><label>人物英文名<input v-model="c.name" maxlength="60" :disabled="locked"></label><label>身份 / 关系<input v-model="c.role" maxlength="80" :disabled="locked"></label></div><label>性格、目标或既定事实<textarea v-model="c.facts" maxlength="160" rows="2" :disabled="locked"></textarea></label><label>固定外貌（可选）<input v-model="c.appearance" maxlength="120" :disabled="locked" placeholder="发型、体型、面部特征"></label><label>典型服饰（可选）<input v-model="c.wardrobe" maxlength="100" :disabled="locked"></label><StudioCharacterReference v-model="c.referenceImage" :disabled="locked"/><button type="button" class="quiet" :disabled="locked" @click="characters.splice(i,1)">移除人物</button></div><button type="button" class="quiet" :disabled="locked||characters.length>=6" @click="characters.push({name:'',role:'',facts:''})">添加人物（{{characters.length}}/6）</button><label>固定场景与世界设定<textarea v-model="seriesSetting" maxlength="200" rows="2" :disabled="locked"></textarea></label><label>时间线、关系与情节约束<textarea v-model="seriesRules" maxlength="300" rows="3" :disabled="locked" placeholder="例如：第一章尚未入职；第三章开始与 Mia 共事。"></textarea></label><p class="sub">档案随计划固定并进入每章创作指令，正文设定最多900 JSON字符，含视觉设定最多2400字符；保存计划不会调用模型。</p></details><details v-if="mode==='reading'&&seriesMode"><summary>故事视觉档案（可选）</summary><label>统一画风<input v-model="visualStyle" maxlength="120" :disabled="locked" placeholder="例如：写实插画"></label><label>色调与光影<input v-model="visualPalette" maxlength="100" :disabled="locked"></label><label>视觉场景<textarea v-model="visualSetting" maxlength="160" rows="2" :disabled="locked"></textarea></label><StudioCharacterReference v-model="visualReference" label="统一画风参考图" :disabled="locked"/><p class="sub">画风参考图只用于绘制风格、色调和光影；随课程保存并共享给每章生成指令；人物外貌及服饰在人物档案中填写。</p><div v-for="(scene,i) in scenes" :key="i" class="batch-task"><label>固定场景英文名称<input v-model="scene.name" maxlength="60" :disabled="locked" placeholder="例如 Central Station"></label><label>空间布局与视觉特征<textarea v-model="scene.description" maxlength="160" rows="2" :disabled="locked"></textarea></label><label>场景别名（最多4个，逗号分隔）<input :value="(scene.aliases??[]).join(', ')" :disabled="locked" maxlength="244" @change="scene.aliases=($event.target as HTMLInputElement).value.split(/[,，]/).map(s=>s.trim()).filter(Boolean)"></label><StudioCharacterReference v-model="scene.referenceImage" label="场景参考图" :disabled="locked"/><button type="button" class="quiet" :disabled="locked" @click="scenes.splice(i,1)">移除场景</button></div><button type="button" class="quiet" :disabled="locked||scenes.length>=4" @click="scenes.push({name:'',description:''})">添加固定场景（{{scenes.length}}/4）</button></details><p v-if="mode==='reading'&&seriesMode" class="sub">选一个等级，按顺序输入2–8个章节主题。后一章使用上一章有效原始候选，前置失败时暂停；逐章人工审核出版。</p><fieldset :disabled="locked"><legend>目标等级</legend><label v-for="l in levels" :key="l" class="batch-level"><input v-model="selectedLevels" type="checkbox" :value="l">{{l}}</label></fieldset>
<StudioTopicInsights v-if="mode==='reading'" :levels="selectedLevels" :topics="input.topics" :disabled="disabled||busy||coverageBusy||efficiencyBusy||nextPlanBusy||roadmapBusy" @busy="topicStatus"/><label>{{mode==='reading'&&seriesMode?'章节纲要（按顺序，每行一章）':'主题（每行一个）'}}<textarea v-model="topics" :disabled="locked" rows="4" maxlength="2000" placeholder="求职面试&#10;租房沟通&#10;旅行计划"></textarea></label><label>共同创作要求<textarea v-model="requirements" :disabled="locked" rows="3" maxlength="1800"></textarea></label><template v-if="mode==='reading'||mode==='cards'"><label class="batch-level"><input v-model="useTargets" type="checkbox" :disabled="locked"> 从个人词库分配目标词</label><div v-if="useTargets" class="batch-fields"><label>目标词库<select v-model="targetBankId" :disabled="locked"><option value="" disabled>选择词库</option><option v-for="b in banks" :key="b.id" :value="b.id">{{b.name}}</option></select></label><label>每项目标词上限<select v-model.number="targetCount" :disabled="locked"><option v-for="n in [4,6,8,10]" :key="n" :value="n">{{n}}</option></select></label></div><p v-if="mode==='cards'&&useTargets" class="sub">优先未掌握词汇；排除已有或归档的相同义项，以及近90天最近300个成功建卡任务中精确命中的单次候选。候选生成不代表已入库，可在历史计划核对。生成前可查看固定目标词。</p><template v-if="mode==='reading'"><StudioRoadmap v-if="useTargets&&targetBankId" :bank-id="targetBankId" :cap="targetCount" :disabled="disabled||busy||topicBusy||coverageBusy||efficiencyBusy||nextPlanBusy" @busy="roadmapStatus"/><StudioNextPlan v-if="useTargets&&targetBankId" :bank-id="targetBankId" :levels="selectedLevels" :provider="provider" :cap="targetCount" :disabled="disabled||busy||topicBusy||coverageBusy||efficiencyBusy||roadmapBusy" @busy="nextPlanStatus" @apply="applyNextPlan"/><StudioLibraryCoverage v-if="useTargets&&targetBankId" :bank-id="targetBankId" :levels="selectedLevels" :disabled="disabled||busy||topicBusy||efficiencyBusy||nextPlanBusy||roadmapBusy" @busy="coverageStatus"/><label v-if="useTargets" class="batch-level"><input v-model="matchTopics" type="checkbox" :disabled="locked"> 按题材线索优先安排相符目标词</label><p v-if="useTargets&&matchTopics" class="sub">中英关键词、释义与已有搭配/例句命中只作编辑线索；最多2000词补充上下文，其余用词形和释义。覆盖优先及复现配额保留，未命中词仍可安排并标记待核查。</p><label v-if="useTargets" class="batch-level"><input v-model="prioritizeGaps" type="checkbox" :disabled="locked"> 新安排目标词优先补足阅读覆盖缺口</label><p v-if="useTargets&&prioritizeGaps" class="sub">创建时重新扫描；同类新增/复习词优先正文未命中且候选未覆盖词，历史复现配额保留。扫描有限，结果随计划目标词固定。</p><label v-if="useTargets" class="batch-level"><input v-model="reuseHistory" type="checkbox" :disabled="locked"> 复用历史计划中已生成且覆盖有效的目标词</label><p v-if="useTargets&&reuseHistory" class="sub">每个等级最多扫描近90天120个成功任务，重新匹配当前词库；只采用正文出现且列入词汇表的历史目标词。历史生成不等于实际学习。</p><label v-if="useTargets" class="batch-level"><input v-model="adaptiveReading" type="checkbox" :disabled="locked"> 按实际阅读反馈自适应各等级目标词量</label><p v-if="useTargets&&adaptiveReading" class="sub">所选数量为上限，读取近期首答成绩；样本不足默认30%巩固，巩固策略减少词量并提高复现配额。保留当前等级，不自动发送原始成绩。</p><p v-if="useTargets" class="sub">保存后固定每篇选词；默认约30%为计划内跨篇复现，自适应时按各等级策略，优先间隔至少两篇。词库不足或指令过长时减少数量；生成前可以查看分配。只有显式确认运行时才将已保存目标词随指令发送给模型。</p></template></template><p class="sub">{{count}} / 12 个任务；创建计划不调用模型。</p><button type="button" :disabled="locked||!title.trim()||count<1||count>12||(mode==='reading'&&seriesMode&&(!seriesPremise.trim()||selectedLevels.length!==1||count<2||count>8))||((mode==='reading'||mode==='cards')&&useTargets&&!targetBankId)" @click="create">保存生产计划</button></details>
<p v-if="error" class="error" role="alert">{{error}}</p><p v-if="notice" class="sub" role="status">{{notice}}</p>
<template v-if="plan"><h3>{{plan.title}} · {{plan.seriesPremise?'连续课程':names[plan.mode]}}</h3><p v-if="plan.seriesPremise" class="sub">共同设定：{{plan.seriesPremise}} · 依次生成，逐篇审核出版。</p><StudioSeriesCanonAudit v-if="plan.seriesPremise" :key="plan.id" :plan-id="plan.id" :canon="plan.seriesCanon??null" :apply-images="applyImages" :candidate-assets="candidateAssets" :disabled="locked" :revision="JSON.stringify(plan.tasks.map(t=>[t.id,t.status,t.attempts,t.completedAt]))"/><p class="sub">{{done}} / {{plan.tasks.length}} 已生成 · {{pending}} 待生成</p><p v-if="totalTargets" class="sub">计划目标词 {{totalTargets}} 项次 · {{distinctTargets}} 个不同词条<span v-if="plan.mode==='reading'"> · 跨篇复现 {{repeatTargets}} 项次（跨计划 {{crossPlanTargets}}）</span></p><p v-if="cardProgress&&cardProgress.planned" class="sub">建卡检查 {{cardProgress.checked}}/{{cardProgress.planned}} · 单次精确命中 {{cardProgress.usable}} · 遗漏 {{cardProgress.missing}} · 重复歧义 {{cardProgress.ambiguous}} · 待检查 {{cardProgress.unchecked}} · 额外 {{cardProgress.extra}} · 格式无效 {{cardProgress.invalid}}。候选命中不代表入库或掌握。</p><details v-if="strategyRows.length" open><summary>已保存的分级自适应策略</summary><div v-for="r in strategyRows" :key="r.level" class="batch-task"><strong>{{r.level}} · {{strategyLabels[r.mode]}}</strong><p class="sub">每篇最多 {{r.count}} 项 · 巩固/复现目标配额 {{Math.round(r.reviewRatio*100)}}% · 样本 {{r.documents}} 篇 / {{r.total}} 题 · 正确率 {{r.accuracy===null?'—':r.accuracy+'%'}}<span v-if="r.limited"> · 历史扫描达到上限</span></p><p class="sub">{{r.instruction}}</p><p class="sub">实际首次安排 {{plan.tasks.filter(t=>t.level===r.level).reduce((n,t)=>n+(t.targets?.filter(w=>w.role==='new').length??0),0)}} 项次 · 巩固/复现 {{plan.tasks.filter(t=>t.level===r.level).reduce((n,t)=>n+(t.targets?.filter(w=>w.role!=='new').length??0),0)}} 项次</p></div><p class="sub">策略、指令和词表在创建时固定，历史成绩更新不会改变已有计划；实际配额受词库与指令长度限制。</p></details><progress :value="done" :max="plan.tasks.length" aria-label="生产进度"></progress><p v-if="hasRunning&&!executing" class="sub">计划中已有运行任务，请刷新查看结果；中断超过10分钟可恢复。</p><div class="row"><button type="button" :disabled="locked||!batchReady||hasRunning" @click="start()">串行运行待生成任务</button><button v-if="executing" type="button" class="quiet" :disabled="paused" @click="paused=true">{{paused?'等待当前任务结束':'暂停后续任务'}}</button></div>
<article v-for="task in plan.tasks" :key="task.id" class="batch-task"><div><strong><span v-if="plan.seriesPremise">第 {{task.ordinal+1}} 章 · </span>{{task.title}}</strong><p v-if="plan.seriesPremise&&!seriesReady(task)" class="sub">等待前置章节通过生成检查</p><p class="sub">{{activeTask===task.id?'生成请求进行中':statusNames[task.status]}} · 尝试 {{task.attempts}}/5<span v-if="assetIds.includes(batchAssetId(task.id))"> · 已归档</span></p><p v-if="task.error" class="sub">{{task.error}}</p></div><details v-if="task.targets?.length"><summary>目标词 {{task.targets.length}} 项<span v-if="task.coverage?.kind==='cards'"> · 目标义项命中 {{task.coverage.present}}/{{task.coverage.total}}</span><span v-else-if="task.coverage"> · 原始正文出现 {{task.coverage.present}}/{{task.coverage.total}} · 词汇表且正文 {{task.coverage.listed}}/{{task.coverage.total}}</span></summary><p v-for="w in task.targets" :key="w.id" class="sub">{{w.text}} · {{w.part}} · {{w.meaning}} · {{w.role==='repeat'?(w.previousTaskId?'跨计划复现 · '+(w.previousTaskTitle||w.previousTaskId):'计划复现（第 '+((w.previousOrdinal??0)+1)+' 项）'):w.role==='new'?'新增':'词库复习'}}<span v-if="w.topicHint!==undefined"> · {{w.topicHint?topicSources[w.topicHint.source]+'线索：'+w.topicHint.cue:'题材线索待核查'}}</span></p><template v-if="task.coverage"><p class="sub">{{task.coverage.valid?'候选结构有效':'候选结构需修订'}}；以下为原始模型回复的检查，后续人工修订需重新审核。</p><p v-for="row in task.coverage.rows" :key="row.id" class="sub">{{row.text}} · {{task.coverage.kind==='cards'?(row.listed?'已命中':'遗漏'):row.count+' 次 · '+(row.listed?'已列入词汇表':'词汇表缺失')}}</p><p v-if="task.coverage.kind==='cards'" class="sub">额外 {{task.coverage.extra}} · 重复 {{task.coverage.duplicates}} · 格式无效 {{task.coverage.invalid}}；仅检查结构及目标匹配，需人工核对例句。</p><p v-for="issue in task.coverage.issues" :key="issue" class="sub">{{issue}}</p></template></details><div class="row"><button v-if="plan.mode==='cards'&&task.status==='succeeded'&&task.result&&task.completedAt" type="button" :disabled="locked" @click="reuseCards(task)">审核并建卡</button><button v-if="plan.mode==='cards'&&missingCardBrief(task)" type="button" :disabled="locked" @click="repairMissing(task)">补建遗漏义项</button><button v-if="plan.mode==='cards'&&missingCardBrief(task)" type="button" class="quiet" :disabled="locked" @click="copyMissing(task)">复制遗漏义项补建指令</button><button v-if="canRunTask(task.status,task.attempts)" type="button" class="quiet" :disabled="locked||hasRunning||!seriesReady(task)" @click="start(task)">{{task.status==='failed'?'重试生成':'生成此项'}}</button><button v-if="task.status==='running'" type="button" class="quiet" :disabled="locked||!canRecoverTask(task.status,task.startedAt,Date.now())" @click="recover(task)">恢复中断任务</button><button v-if="task.status==='succeeded'&&!assetIds.includes(batchAssetId(task.id))" type="button" class="quiet" :disabled="locked" @click="archiveOnly(task)">归档候选</button><button v-if="assetIds.includes(batchAssetId(task.id))" type="button" class="quiet" :disabled="locked" @click="emit('openAsset',batchAssetId(task.id))">编辑候选</button></div><details v-if="task.result"><summary>原始生成结果</summary><pre>{{task.result}}</pre></details></article>
</template><p class="sub">最近30个计划；任务仅在本页面显式运行时提交。暂停在当前请求结束后生效。失败不自动重试，运行中超过10分钟可人工恢复；生成成果未自动发布。</p>
</template>
</section>
</template>
<style scoped>.batch-production{border:1px solid #9994;border-radius:9px;margin:12px 0;padding:12px}.batch-fields{display:grid;grid-template-columns:repeat(auto-fit,minmax(140px,1fr));gap:8px}.batch-production label{display:grid;gap:4px;margin:6px 0}.batch-production .batch-level{display:inline-flex;align-items:center;gap:4px;margin-right:12px}.batch-level input{width:auto!important}.batch-production fieldset{border:1px solid #9994;margin:8px 0}.batch-production textarea,.batch-production progress{width:100%;box-sizing:border-box}.batch-production .row{flex-wrap:wrap}.batch-task{border-top:1px solid #9994;padding:10px 0}.batch-task pre{white-space:pre-wrap;overflow-wrap:anywhere;max-height:300px;overflow:auto;font:inherit}.batch-task p{margin:4px 0}</style>
