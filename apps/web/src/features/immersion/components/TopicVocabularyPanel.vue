<script setup lang="ts">
import LoadingSkeleton from '../../../components/LoadingSkeleton.vue';
import { computed,onMounted,onUnmounted,ref,watch } from 'vue';
import TrainingModuleHeader from '../../../components/TrainingModuleHeader.vue';
import CoreVocabularyGrowth from '../../core/components/CoreVocabularyGrowth.vue';
import TopicSpiralPaths from './TopicSpiralPaths.vue';
import SpiralGrammarPanel from '../../training/components/SpiralGrammarPanel.vue';
import LearningDiagnostics from '../../learning/components/LearningDiagnostics.vue';
import CoreCoverageDashboard from '../../core/components/CoreCoverageDashboard.vue';
import CoreTransferLab from '../../core/components/CoreTransferLab.vue';
import CoreRelationMap from '../../core/components/CoreRelationMap.vue';
import CoreReadingPlan from '../../reading/components/CoreReadingPlan.vue';
import CoreReadingCapture from '../../reading/components/CoreReadingCapture.vue';
import ReadingRecurrence from '../../reading/components/ReadingRecurrence.vue';
import type { StoryLevel,TopicLevel } from '../../story/model/story-dashboard';
type CoreSense={headword:string;pos:string;contrast:string;sources:string[]};
type Series={title:string;episode:number};
type Item={id:string;phrase:string;meaning:string;example:string;translation:string;question:string;options:string[];core?:CoreSense;tags?:string[]};
type ArgumentQuestion={id:string;focus:'detail'|'sequence'|'purpose'|'main-idea'|'cause'|'thesis'|'evidence'|'concession'|'counterargument'|'inference'|'implication';quote:string;prompt:string;options:string[]};
type Unit={id:string;title:string;zh:string;series?:Series&{reading:{en:string;zh:string}[]};items:Item[];argument?:{title:string;intro:string;questions:ArgumentQuestion[]};prompt:string};
type ArgumentMiss={id:string;focus:ArgumentQuestion['focus']};
type ArgumentStage={unitId:string;title:string;zh:string;attempts:number;latest:{correct:number;total:number;createdAt:string}|null;reason:'transfer'|'retry'|'new'|'review';focuses:ArgumentQuestion['focus'][];missed:ArgumentMiss[]};
type ArgumentRoute={skills:{focus:ArgumentQuestion['focus'];total:number;assessed:number;correct:number;missed:number}[];assessedUnits:number;totalUnits:number;recommended:ArgumentStage;alternatives:ArgumentStage[];notice:string};
type Catalog={argumentRoute:ArgumentRoute|null;units:{id:string;title:string;zh:string;size:number;sourceCounts:{ielts:number;graduate:number;overlap:number;extension:number};series?:Series;attempts:number;latest:{correct:number;total:number;selfAssessment:string;createdAt:string;argument:{correct:number;total:number}|null}|null;argumentMissed:ArgumentMiss[];missed:{id:string;phrase:string;meaning:string}[]}[];completed:number;total:number;attempts:number;correct:number;questions:number;argumentCorrect:number;argumentQuestions:number;notice:string};
type Result={id:string;correct:number;total:number;expression:string;selfAssessment:string;reference:string;items:(Item&{correct:number;selected:number;explanation:string})[];argument?:{title:string;correct:number;total:number;questions:(ArgumentQuestion&{correct:number;selected:number;explanation:string})[]}};
const props=defineProps<{level:StoryLevel}>();
const topicLevel=ref<TopicLevel>(props.level);
const topicLevels:TopicLevel[]=['A1','A2','B1','B2','C1','C2'];
const legacyLevel=computed<StoryLevel|null>(()=>topicLevel.value==='A2'||topicLevel.value==='B1'||topicLevel.value==='B2'?topicLevel.value:null);
function selectLevel(next:TopicLevel){if(next===topicLevel.value||!allowLeave())return;topicLevel.value=next;reset();catalog.value=null;showMissed.value=false;void load()}
function openPath(next:TopicLevel,id:string){void open(id,next)}
const emit=defineEmits<{saved:[]}>();
const grammarPanel=ref<InstanceType<typeof SpiralGrammarPanel>|null>(null);
const capturePanel=ref<InstanceType<typeof CoreReadingCapture>|null>(null);
const recurrencePanel=ref<InstanceType<typeof ReadingRecurrence>|null>(null);
function onRecurrenceSaved(){emit('saved');void readingPlan.value?.refresh();void coveragePanel.value?.refresh()}
const transferLab=ref<InstanceType<typeof CoreTransferLab>|null>(null),growthMap=ref<InstanceType<typeof CoreVocabularyGrowth>|null>(null),relationLab=ref<InstanceType<typeof CoreTransferLab>|null>(null);
const readingPlan=ref<InstanceType<typeof CoreReadingPlan>|null>(null);
const coveragePanel=ref<InstanceType<typeof CoreCoverageDashboard>|null>(null);
function refreshGrowth(){void growthMap.value?.refresh();void readingPlan.value?.refresh();void coveragePanel.value?.refresh()}
const catalog=ref<Catalog|null>(null),unit=ref<Unit|null>(null),result=ref<Result|null>(null),stage=ref<'learn'|'practice'|'result'>('learn'),answers=ref<(number|null)[]>([]),analysisAnswers=ref<(number|null)[]>([]),expression=ref(''),assessment=ref(''),busy=ref(false),pending=ref(false),error=ref(''),requestId=ref(''),showMissed=ref(false);
const ready=computed(()=>answers.value.every(a=>a!==null)&&analysisAnswers.value.every(a=>a!==null)&&!!expression.value.trim()&&!!assessment.value);
const routeReasons:Record<ArgumentStage['reason'],string>={transfer:'换一篇文章复现薄弱技能',retry:'回练最近答错的阅读题',new:'首次阅读与技能检验',review:'复盘已有阅读记录'};
const focusLabels:Record<ArgumentQuestion['focus'],string>={detail:'细节定位',sequence:'事件顺序',purpose:'目的理解','main-idea':'主旨理解',cause:'原因理解',thesis:'核心主张',evidence:'证据辨析',concession:'让步与限定',counterargument:'反方论证',inference:'隐含推论',implication:'结论与影响'};
const showTranslation=ref(false),activeReadingId=ref<string|null>(null),activeContext=ref('');
type ReadingSignal={itemId:string;contextId:string;kind:string};
const readingSignals=ref<ReadingSignal[]>([]),readingBusy=ref(false),readingError=ref('');
const activeUnderstood=computed(()=>readingSignals.value.some(s=>s.itemId===activeReadingId.value&&s.contextId===activeContext.value&&s.kind==='understood'));
const activeLookedUp=computed(()=>readingSignals.value.some(s=>s.itemId===activeReadingId.value&&s.contextId===activeContext.value&&s.kind==='lookup'));
async function recordReading(kind:'lookup'|'understood'){
 const u=unit.value,itemId=activeReadingId.value,contextId=activeContext.value,e=epoch;
 if(!u?.series||!itemId||!contextId||readingBusy.value)return;
 if(readingSignals.value.some(s=>s.itemId===itemId&&s.contextId===contextId&&s.kind===kind))return;
 readingBusy.value=true;readingError.value='';
 try{await request('/'+encodeURIComponent(u.id)+'/reading',{id:crypto.randomUUID(),itemId,contextId,kind});if(e===epoch)readingSignals.value.push({itemId,contextId,kind})}catch(err){if(e===epoch)readingError.value=err instanceof Error?err.message:'保存阅读记录失败'}finally{if(e===epoch)readingBusy.value=false}
}
function selectReading(item:Item,paragraph:number){if(readingBusy.value)return;activeReadingId.value=item.id;activeContext.value='p'+(paragraph+1);void recordReading('lookup')}
const activeReadingItem=computed(()=>unit.value?.items.find(i=>i.id===activeReadingId.value));
const sourceLabels:Record<string,string>={'liu-2025':'刘晓艳《你还在背考研英语单词吗》2025','tang-2025':'唐迟《词汇的逻辑》2025','red-2025':'考研红宝书 2025','ielts-core':'7天搞定雅思高频核心词','ielts-reading':'剑桥雅思阅读考点词真经','ielts-duck':'鸭圈雅思核心词 2.0'};
function readingPieces(text:string){
 const terms=(unit.value?.items||[]).slice().sort((a,b)=>b.phrase.length-a.phrase.length);
 const lower=text.toLowerCase(),pieces:{text:string;item?:Item}[]=[];let cursor=0;
 while(cursor<text.length){
  let best:{at:number;item:Item}|undefined;
  for(const item of terms){
   let at=lower.indexOf(item.phrase.toLowerCase(),cursor);
   while(at>=0&&(/[A-Za-z]/.test(text[at-1]||'')||/[A-Za-z]/.test(text[at+item.phrase.length]||'')))at=lower.indexOf(item.phrase.toLowerCase(),at+1);
   if(at>=0&&(!best||at<best.at))best={at,item};
  }
  if(!best){pieces.push({text:text.slice(cursor)});break}
  if(best.at>cursor)pieces.push({text:text.slice(cursor,best.at)});
  pieces.push({text:text.slice(best.at,best.at+best.item.phrase.length),item:best.item});
  cursor=best.at+best.item.phrase.length;
 }
 return pieces;
}
let epoch=0;
async function request<T>(path='',body?:unknown):Promise<T>{const r=await fetch('/api/story/topics'+path+'?level='+topicLevel.value,body===undefined?{}:{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify(body)});const d=await r.json();if(!r.ok)throw Error(Array.isArray(d.message)?d.message.join('；'):d.message||'请求失败');return d}
function reset(){showTranslation.value=false;activeReadingId.value=null;activeContext.value='';readingSignals.value=[];readingBusy.value=false;readingError.value='';unit.value=null;result.value=null;stage.value='learn';answers.value=[];analysisAnswers.value=[];expression.value='';assessment.value='';pending.value=false;requestId.value=''}
async function load(){const e=++epoch;busy.value=true;error.value='';try{const c=await request<Catalog>();if(e===epoch)catalog.value=c}catch(err){if(e===epoch)error.value=err instanceof Error?err.message:'读取失败'}finally{if(e===epoch)busy.value=false}}
async function open(id:string,next:TopicLevel=topicLevel.value){if(!allowLeave())return;if(next!==topicLevel.value){topicLevel.value=next;catalog.value=null;showMissed.value=false}const e=++epoch;busy.value=true;error.value='';reset();try{const u=await request<Unit>('/'+encodeURIComponent(id));const signals=u.series?await request<ReadingSignal[]>('/'+encodeURIComponent(id)+'/reading'):[];if(e===epoch){unit.value=u;readingSignals.value=signals;answers.value=u.items.map(()=>null);analysisAnswers.value=u.argument?.questions.map(()=>null)||[];requestId.value=crypto.randomUUID()}}catch(err){if(e===epoch)error.value=err instanceof Error?err.message:'读取失败'}finally{if(e===epoch)busy.value=false}}
function allowLeave(){if(busy.value||readingBusy.value||(grammarPanel.value&&!grammarPanel.value.allowLeave())||(recurrencePanel.value&&!recurrencePanel.value.allowLeave())||(capturePanel.value&&!capturePanel.value.allowLeave())||(transferLab.value&&!transferLab.value.allowLeave())||(relationLab.value&&!relationLab.value.allowLeave()))return false;return !unit.value||stage.value!=='practice'||(!pending.value&&!answers.value.some(a=>a!==null)&&!analysisAnswers.value.some(a=>a!==null)&&!expression.value.trim())||window.confirm('离开练习？未提交内容将丢失，已保存成绩会保留。')}
async function back(){if(!allowLeave())return;reset();await load()}
async function submit(){if(busy.value||!unit.value||!ready.value||result.value)return;const e=epoch;busy.value=true;pending.value=true;error.value='';try{const r=await request<Result>('/'+encodeURIComponent(unit.value.id),{id:requestId.value,answers:answers.value,...(unit.value.argument?{analysisAnswers:analysisAnswers.value}:{}),expression:expression.value,selfAssessment:assessment.value});if(e===epoch){result.value=r;stage.value='result';pending.value=false}}catch(err){if(e===epoch)error.value=(err instanceof Error?err.message:'保存失败')+'。请重试同一答案。'}finally{if(e===epoch)busy.value=false}}
watch(()=>props.level,next=>{topicLevel.value=next;reset();catalog.value=null;showMissed.value=false;void load()});onMounted(()=>void load());onUnmounted(()=>{epoch++});function hasUnsavedWork(){return busy.value||readingBusy.value||[grammarPanel.value,recurrencePanel.value,capturePanel.value,transferLab.value,relationLab.value].some(panel=>panel?.hasUnsavedWork())||!!(unit.value&&stage.value==='practice'&&(pending.value||answers.value.some(a=>a!==null)||analysisAnswers.value.some(a=>a!==null)||expression.value.trim()))}
defineExpose({allowLeave,hasUnsavedWork});
</script>
<template>
<section class="panel topic-vocabulary training-module">
<TrainingModuleHeader eyebrow="COLLOCATIONS & CONTEXT" title="主题词汇课程" description="学习自然搭配，辨析易混表达，再完成跨情境输出；A1–C2 按等级训练阅读理解与论证。" :level="topicLevel" :stage="3">
 <template #actions><button class="quiet" :disabled="busy" @click="unit?back():load()">{{unit?'返回目录':'刷新'}}</button></template>
</TrainingModuleHeader>
<div class="topic-levels" role="group" aria-label="主题课程等级"><button v-for="l in topicLevels" :key="l" class="quiet" :class="{selected:l===topicLevel}" :aria-pressed="l===topicLevel" :disabled="busy||readingBusy" @click="selectLevel(l)">{{l}}</button></div><p class="sub">主题等级独立切换；主线故事仍使用 {{level}}。新等级提供原创阅读、词卡、语境收藏与练习，A2–B2 另有核心词专属训练模块。</p>
<details class="tag-guide"><summary>词汇标签说明：如何判断词汇来源</summary><ul><li><strong>雅思词表收录：</strong>词头出现在至少一份雅思词表。</li><li><strong>考研词表收录：</strong>词头出现在至少一份考研词表。</li><li><strong>雅思×考研交集：</strong>同一词头同时出现在两类词表；两类标签会同时显示。</li><li><strong>n/6 份词表：</strong>显示精确收录该词头的来源数量，旁边列出具体书目。</li><li><strong>主题扩展／考试词表待核验：</strong>原创场景表达，当前没有经过六份词表的词头匹配。</li></ul><p class="sub">来源标签只证明单词词头出现在相应词表，不代表整条搭配或当前义项直接摘自该书。词义和搭配仍按语境独立学习。</p></details><p v-if="error" role="alert" class="sub">{{error}}</p>
<template v-if="!unit&&catalog">
<div class="topic-grid training-metrics"><article class="training-metric"><small>已练单元</small><h3>{{catalog.completed}} / {{catalog.total}}</h3></article><article class="training-metric"><small>真实练习次数</small><h3>{{catalog.attempts}}</h3></article><article class="training-metric"><small>累计搭配正确 / 总题</small><h3>{{catalog.correct}} / {{catalog.questions}}</h3></article><article v-if="catalog.argumentQuestions" class="training-metric"><small>阅读理解正确 / 总题</small><h3>{{catalog.argumentCorrect}} / {{catalog.argumentQuestions}}</h3></article></div>
<p class="sub">{{catalog.notice}}</p>
<LearningDiagnostics :level="topicLevel" :disabled="busy||readingBusy" @open="open"/>
<section v-if="catalog.argumentRoute" class="argument-route training-content-card">
 <div class="topic-head"><div><small>ADAPTIVE CLOSE READING · {{topicLevel}}</small><h3>自适应精读路线</h3><p class="sub">已检验 {{catalog.argumentRoute.assessedUnits}} / {{catalog.argumentRoute.totalUnits}} 篇精读课程</p></div></div>
 <div class="argument-next training-practice-card"><small>{{routeReasons[catalog.argumentRoute.recommended.reason]}}</small><h3 lang="en">{{catalog.argumentRoute.recommended.title}}</h3><p>{{catalog.argumentRoute.recommended.zh}}</p><p class="sub">本次重点：{{catalog.argumentRoute.recommended.focuses.map(f=>focusLabels[f]).join('、')}}</p><button :disabled="busy" @click="open(catalog.argumentRoute.recommended.unitId)">开始推荐阅读</button></div>
 <div class="argument-skills"><article v-for="skill in catalog.argumentRoute.skills" :key="skill.focus"><strong>{{focusLabels[skill.focus]}}</strong><p>{{skill.assessed?skill.correct+' / '+skill.assessed+' 最近答对':'待首次检验'}}</p><progress :value="skill.assessed" :max="skill.total" :aria-label="focusLabels[skill.focus]+' 已检验题数'"/><small>{{skill.assessed}} / {{skill.total}} 已检验 · {{skill.missed}} 待回练</small></article></div>
 <details v-if="catalog.argumentRoute.alternatives.length"><summary>其他同等级精读课程</summary><article v-for="a in catalog.argumentRoute.alternatives" :key="a.unitId" class="topic-head"><div><p lang="en">{{a.title}}</p><small>{{routeReasons[a.reason]}} · {{a.latest?a.latest.correct+' / '+a.latest.total:'待首次检验'}}</small></div><button class="quiet" :disabled="busy" @click="open(a.unitId)">进入课程</button></article></details>
 <p class="sub">{{catalog.argumentRoute.notice}}</p>
</section><TopicSpiralPaths :level="topicLevel" :disabled="busy||readingBusy" @open="openPath"/><ReadingRecurrence ref="recurrencePanel" :level="topicLevel" @open="open" @saved="onRecurrenceSaved"/><template v-if="legacyLevel"><CoreReadingPlan ref="readingPlan" :level="legacyLevel" @open="open"/><CoreTransferLab ref="transferLab" :level="legacyLevel" @saved="refreshGrowth"/><CoreVocabularyGrowth ref="growthMap" :level="legacyLevel" @open="open"/><CoreCoverageDashboard ref="coveragePanel" :level="legacyLevel" @open="open"/><CoreRelationMap :level="legacyLevel"/><CoreTransferLab ref="relationLab" mode="relations" :level="legacyLevel" @saved="refreshGrowth"/></template><label><input type="checkbox" v-model="showMissed"> 仅显示最近有错题的单元</label>
<div class="topic-grid"><article v-for="u in catalog.units.filter(u=>!showMissed||u.missed.length||u.argumentMissed.length)" :key="u.id"><h3 lang="en">{{u.title}}</h3><p>{{u.zh}} · {{u.size}} 项搭配</p><div class="core-tags" aria-label="词表来源统计"><span v-if="u.sourceCounts.ielts">雅思 {{u.sourceCounts.ielts}}</span><span v-if="u.sourceCounts.graduate">考研 {{u.sourceCounts.graduate}}</span><span v-if="u.sourceCounts.overlap">双考重合 {{u.sourceCounts.overlap}}</span><span v-if="u.sourceCounts.extension">主题扩展 {{u.sourceCounts.extension}}</span></div><p v-if="u.series" class="sub">{{u.series.title}} · 第 {{u.series.episode}} 幕</p><p class="sub">{{u.latest?'最近搭配 '+u.latest.correct+' / '+u.latest.total:'尚未练习'}}</p><p v-if="u.latest?.argument" class="sub">最近有效阅读理解 {{u.latest.argument.correct}} / {{u.latest.argument.total}}</p><p v-if="u.argumentMissed.length" class="sub">阅读待回练：{{u.argumentMissed.map(m=>focusLabels[m.focus]).join("、")}}</p><details v-if="u.missed.length"><summary>最近错题 {{u.missed.length}} 项</summary><p v-for="m in u.missed" :key="m.id">{{m.phrase}} · {{m.meaning}}</p></details><button :disabled="busy" @click="open(u.id)">{{u.latest?'再次练习':'开始学习'}}</button></article></div>
<p v-if="showMissed&&!catalog.units.some(u=>u.missed.length||u.argumentMissed.length)" class="sub">最近没有错题。</p>
</template>
<template v-else-if="unit">
<h3 lang="en">{{unit.title}}</h3><p>{{unit.zh}} · {{stage==='learn'?'1 学习':stage==='practice'?'2 练习与表达':'3 复盘'}}</p>
<div v-if="stage==='learn'">
<section v-if="unit.series" class="core-reading training-practice-card">
 <div class="section-title"><div><small>{{unit.series.title}} · 第 {{unit.series.episode}} 幕</small><h3>先读故事，遇见核心词</h3></div><label><input v-model="showTranslation" type="checkbox"> 显示中文</label></div>
 <p class="sub">点击标记的表达，查看本处义项与搭配。来源标签对应词头收录，等级为编辑目标。</p>
 <div class="core-reading-grid"><article>
  <div v-for="(paragraph,n) in unit.series.reading" :key="n" class="core-paragraph">
   <p lang="en"><template v-for="(piece,k) in readingPieces(paragraph.en)" :key="k"><button v-if="piece.item" type="button" class="core-token" :aria-pressed="activeReadingId===piece.item.id&&activeContext==='p'+(n+1)" @click="selectReading(piece.item,n)" :disabled="readingBusy">{{piece.text}}</button><template v-else>{{piece.text}}</template></template></p>
   <p v-if="showTranslation" class="sub">{{paragraph.zh}}</p>
  </div>
 </article><aside class="core-gloss"><strong>语境词卡</strong><template v-if="activeReadingItem"><h3 lang="en">{{activeReadingItem.phrase}}</h3><p v-if="activeReadingItem.core"><strong>词头：</strong>{{activeReadingItem.core.headword}} · {{activeReadingItem.core.pos}}</p><p><strong>本处义项：</strong>{{activeReadingItem.meaning}}</p><p v-if="activeReadingItem.core" class="sub">{{activeReadingItem.core.contrast}}</p><div class="core-tags"><span v-for="tag in activeReadingItem.tags||[]" :key="tag">{{tag}}</span><span v-for="source in activeReadingItem.core?.sources||[]" :key="source">{{sourceLabels[source]||source}}</span></div><p v-if="activeReadingItem.core" class="sub">来源收录针对词头，搭配和当前义项仍按语境独立学习。</p><p v-else class="sub">主题拓展表达；考试词表收录状态待核验。</p><p class="sub">{{activeLookedUp?'本段查词已记录':'本段查词待保存'}}</p><button v-if="!activeLookedUp" class="quiet" :disabled="readingBusy" @click="recordReading('lookup')">保存查词</button><button v-else class="quiet" :disabled="readingBusy||activeUnderstood" @click="recordReading('understood')">{{activeUnderstood?'已记录理解自评':'我理解本处含义'}}</button><p v-if="readingError" role="alert" class="sub">{{readingError}}</p></template><p v-else class="sub">点选正文中的重点词。</p></aside></div>
</section><SpiralGrammarPanel ref="grammarPanel" :unit-id="unit.id" :level="topicLevel"/><CoreReadingCapture v-if="unit.series" ref="capturePanel" :unit="unit" :level="topicLevel" @saved="emit('saved')"/><article v-for="i in unit.items" :key="i.id" class="topic-card"><h3 lang="en">{{i.phrase}}</h3><p v-if="i.core"><strong>词头：</strong>{{i.core.headword}} · {{i.core.pos}}</p><p><strong>本处义项：</strong>{{i.meaning}}</p><div class="core-tags"><span v-for="tag in i.tags||[]" :key="tag">{{tag}}</span><span v-for="source in i.core?.sources||[]" :key="source">{{sourceLabels[source]||source}}</span></div><p v-if="i.core" class="sub">义项辨析：{{i.core.contrast}}</p><p v-else class="sub">主题拓展表达；考试词表收录状态待核验。</p><p lang="en">{{i.example}}</p><p class="sub">{{i.translation}}</p></article><button :disabled="readingBusy" @click="(!grammarPanel||grammarPanel.allowLeave())&&(!capturePanel||capturePanel.allowLeave())&&(stage='practice')">合上词卡，开始练习</button></div>
<div v-else-if="stage==='practice'">
<article v-for="(i,n) in unit.items" :key="i.id" class="topic-card"><h3 lang="en">{{n+1}}. {{i.question}}</h3><button v-for="(o,j) in i.options" :key="j" class="quiet topic-option" :class="{selected:answers[n]===j}" :aria-pressed="answers[n]===j" :disabled="pending||busy" @click="answers[n]=j" lang="en">{{o}}</button></article>
<section v-if="unit.argument" class="argument-lab training-practice-card"><header><small>CLOSE READING · {{topicLevel}}</small><h3>{{unit.argument.title}}</h3><p class="sub">{{unit.argument.intro}}</p></header><article v-for="(q,n) in unit.argument.questions" :key="q.id" class="argument-question"><small>{{focusLabels[q.focus]}} · {{n+1}} / {{unit.argument.questions.length}}</small><h4>{{q.prompt}}</h4><details v-if="topicLevel==='A1'||topicLevel==='A2'||topicLevel==='B1'"><summary>查看原文线索</summary><blockquote lang="en">{{q.quote}}</blockquote></details><blockquote v-else lang="en">{{q.quote}}</blockquote><button v-for="(option,j) in q.options" :key="j" class="quiet topic-option" :class="{selected:analysisAnswers[n]===j}" :aria-pressed="analysisAnswers[n]===j" :disabled="pending||busy" @click="analysisAnswers[n]=j">{{option}}</button></article></section><article class="topic-card"><h3>跨情境表达</h3><p lang="en">{{unit.prompt}}</p><textarea v-model="expression" rows="4" maxlength="2000" :disabled="pending||busy" placeholder="Write your own answer in English…"/><label>本次表达自评 <select v-model="assessment" :disabled="pending||busy"><option value="">请选择</option><option value="independent">独立完成</option><option value="assisted">参考提示后完成</option><option value="uncertain">不确定，需要复习</option></select></label></article><button :disabled="busy||!ready" @click="submit">{{pending?'重试同一答案':'提交练习'}}</button>
</div>
<div v-else-if="result"><h3>本次搭配答对 {{result.correct}} / {{result.total}}</h3><section v-if="result.argument" class="argument-result training-practice-card"><h3>{{result.argument.title}} · {{result.argument.correct}} / {{result.argument.total}}</h3><article v-for="q in result.argument.questions" :key="q.id" class="topic-card"><small>{{focusLabels[q.focus]}}</small><blockquote lang="en">{{q.quote}}</blockquote><strong>{{q.selected===q.correct?'判断正确':'需要复习'}}</strong><p>正确理解：{{q.options[q.correct]}}</p><p v-if="q.selected!==q.correct">你的选择：{{q.options[q.selected]}}</p><p>{{q.explanation}}</p></article></section><article v-for="i in result.items" :key="i.id" class="topic-card"><strong>{{i.selected===i.correct?'答对':'待复习'}} · {{i.phrase}}</strong><p>正确选项：{{i.options[i.correct]}}</p><p v-if="i.selected!==i.correct">你的答案：{{i.options[i.selected]}}</p><p>{{i.explanation}}</p><p v-if="i.core" class="sub">义项辨析：{{i.core.contrast}}</p><p lang="en">{{i.example}}</p><p class="sub">{{i.translation}}</p></article><article class="topic-card"><h3>表达参考</h3><p class="sub">你的回答（已保存）</p><p lang="en">{{result.expression}}</p><p class="sub">参考表达 · 可采用其他合理答案</p><p lang="en">{{result.reference}}</p><p class="sub">表达采用自评；此处没有自动语法或能力评分。</p></article><button @click="open(unit.id)">重新练习</button> <button class="quiet" @click="back">返回目录</button></div>
</template>
<LoadingSkeleton v-else-if="busy" layout="cards" label="读取主题课程" />
</section>
</template>
<style scoped>
.tag-guide{margin:10px 0;padding:10px;border:1px solid var(--line,#aebacf66);border-radius:9px}.tag-guide ul{padding-left:20px;line-height:1.65}.topic-levels{display:flex;gap:8px;flex-wrap:wrap;margin:12px 0}.topic-head{display:flex;justify-content:space-between;align-items:center;flex-wrap:wrap;gap:10px}.topic-grid{display:grid;grid-template-columns:repeat(auto-fit,minmax(180px,1fr));gap:12px;margin:12px 0}.topic-grid article,.topic-card{border:1px solid #99999940;border-radius:10px;padding:14px;margin:8px 0}.topic-card p{line-height:1.7}.topic-option{display:block;width:100%;text-align:left;margin:7px 0;white-space:normal}.argument-lab,.argument-result{border:1px solid #aebacf66;border-radius:12px;padding:14px;margin:14px 0}.argument-question{border-top:1px solid #aebacf66;padding:12px 0}.argument-question blockquote,.argument-result blockquote{margin:8px 0;padding:10px 12px;border-left:3px solid #8292bd;background:#f4f6fb;line-height:1.7}.argument-question h4{line-height:1.55}.argument-route{border:1px solid var(--line,#aebacf66);border-radius:12px;padding:16px;margin:12px 0}.argument-next,.argument-skills article{border:1px solid var(--line,#aebacf66);border-radius:10px;padding:12px}.argument-next{margin:12px 0;background:var(--surface,#fff)}.argument-skills{display:grid;grid-template-columns:repeat(auto-fit,minmax(150px,1fr));gap:8px;margin:12px 0}.argument-skills progress{width:100%;height:8px}.argument-skills p{margin:6px 0}.argument-skills small{display:block;margin-top:4px}.selected{outline:2px solid #6276c7;outline-offset:-2px}.topic-card textarea{width:100%;box-sizing:border-box;margin:8px 0}.topic-card label{display:block;margin:8px 0}
.core-reading{border:1px solid #aebacf66;border-radius:12px;padding:16px;margin:12px 0}.core-reading-grid{display:grid;grid-template-columns:minmax(0,1fr) minmax(180px,245px);gap:16px;align-items:start}.core-paragraph p{line-height:1.9}.core-token{display:inline;padding:0 1px;border:0;border-radius:3px;background:#f9eac3;color:#473719;font:inherit;text-align:left}.core-token[aria-pressed=true]{outline:2px solid #8e783a}.core-gloss{position:sticky;top:12px;padding:12px;border:1px solid #aebacf66;border-radius:8px;overflow-wrap:anywhere}.core-tags{display:flex;flex-wrap:wrap;gap:4px;margin:6px 0}.core-tags span{font-size:11px;border:1px solid #aebacf88;border-radius:4px;padding:2px 5px}.core-tags span:nth-child(-n+2){font-weight:600;background:#e9efff;color:#334b99}@media(max-width:750px){.core-reading-grid{grid-template-columns:1fr}.core-gloss{position:static}}</style>
