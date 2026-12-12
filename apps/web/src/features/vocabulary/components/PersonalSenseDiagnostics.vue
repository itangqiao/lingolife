<script setup lang="ts">
import LoadingSkeleton from '../../../components/LoadingSkeleton.vue';
import ProgressInfoHint from '../../progress/components/ProgressInfoHint.vue';
import { computed, onMounted, ref } from 'vue';
import { bankLabel } from '../model/vocabulary-tags';
import {senseReinforcementReading} from '../model/sense-reinforcement-reading';
const props=defineProps<{banks:{id:string;name:string}[];current:string|null;view?:'diagnostics'|'memory'}>();
import type { PersonalTask } from '../../learning/model/personal-daily';
import type { StoryLevel } from '../../story/model/story-dashboard';
const emit=defineEmits<{go:[page:'banks'|'practice'];task:[task:PersonalTask];story:[target:{chapterId:string;level:StoryLevel;destination:'reading'|'role';senseId?:string}]}>();
type ReadingRecognition={summary:{eligible:number;observed:number;multiBody:number;multiFirstRecognized:number;needsReinforcement:number;senseBodyPairs:number;accepted:number;scanned:number;limited:boolean};items:{senseId:string;text:string;part:string;meaning:string;bodies:number;records:number;firstRecognized:number;latestReinforce:number;lastAt:string;contexts:{passageId:string;paragraph:number;context:string;first:string;latest:string;records:number;lastAt:string}[]}[]};
type Report={readingRecognition:ReadingRecognition;words:number;wordsWithoutSenses:number;senses:number;mastery:Record<string,number>;memory:{reviewed:number;new:number;targetRetention:number;belowTarget:number;critical:number;atTarget:number;meanRetrievability:number|null;medianStabilityDays:number|null;meanDifficulty:number|null;totalLapses:number;overdue:number;riskItems:{id:string;text:string;part:string;meaning:string;stability:number;difficulty:number;retrievability:number;elapsedDays:number;scheduledDays:number;reps:number;lapses:number;lastReviewedAt:string;dueAt:string;risk:string;overdueDays:number}[]};recurrence:{summary:{senses:number;mappedToStory:number;unmapped:number;ambiguous:number;multiChannel:number;singleChannel:number;noEvidence:number;storyOpportunities:number;storyTouched:number;readingCaptures:number;dialogueTurns:number;quizAttempts:number;roleSessionsScanned:number;roleHistoryLimited:boolean};items:{senseId:string;wordId:string;text:string;part:string;meaning:string;channels:string[];channelCount:number;storyOpportunities:number;storyTouched:number;storyLookups:number;storyUnderstood:number;storyUsageAttempts:number;storyChoiceCorrect:number;storyExpressions:number;independentExpressions:number;readingCaptures:number;dialogueSessions:number;dialogueTurns:number;quizAttempts:number;quizCorrect:number;lastEncounterAt:string|null;nextSuggested:string[];contexts:{source:'story'|'reading'|'dialogue'|'practice';label:string;detail:string;surface:string;date:string|null;chapterId?:string;level?:string;status:'recorded'|'available';evidence:string|null}[];ambiguous:boolean;mappedToStory:boolean}[];notice:string};skills:{kind:string;attempts:number;correct:number;accuracy:number|null;recentAssessed:number;recentWrong:number}[];review:{due:number;fresh:number;upcoming:number;missingExample:number;reviewed:number;forgotten:number;events:number};priorityCount:number;priorities:{id:string;wordId:string;text:string;part:string;meaning:string;reasons:string[];lastRating:number|null;reviewDueAt:string|null}[];recentLimit:number};
const scope=ref(props.current??''),report=ref<Report|null>(null),busy=ref(false),error=ref('');
const levels=[{key:'NEW',label:'½ 星 · 生词'},{key:'PASSIVE',label:'1 星 · 能理解'},{key:'LEARNING',label:'2 星 · 正在运用'},{key:'ACTIVE',label:'3 星 · 主动使用'}];
const reasons:Record<string,string>={'due':'复习到期','meaning-wrong':'最近辨析错误','blank-wrong':'最近填空错误','forgotten':'上次回忆忘记','missing-example':'待补例句'};
const riskLabels:Record<string,string>={'critical':'偏低 · 低于 70%','below-target':'低于 90% 目标','at-target':'达到 90% 目标'};
const reinforcementReading=computed(()=>senseReinforcementReading(report.value?.readingRecognition.items??[]));
const individualReading=computed(()=>new Map((report.value?.readingRecognition.items??[]).flatMap(item=>{const {location}=senseReinforcementReading([item]);return location?[[item.senseId,location] as const]:[]})));
const coverage=computed(()=>report.value?.words?Math.round(100*(report.value.words-report.value.wordsWithoutSenses)/report.value.words):null);
async function refresh(){
 if(busy.value)return;busy.value=true;error.value='';report.value=null;
 try{
   const r=await fetch('/api/practice/personal-sense-diagnostics'+(scope.value?'?bankId='+encodeURIComponent(scope.value):''));
   const data=await r.json().catch(()=>null);
   if(!r.ok)throw Error(Array.isArray(data?.message)?data.message.join('；'):data?.message||'诊断服务暂不可用');
   report.value=data;
 }catch(e){error.value=e instanceof Error?e.message:'读取失败'}finally{busy.value=false}
}
function openStoryContext(chapterId:string,level:string,destination:'reading'|'role'='reading',senseId?:string){if(['A2','B1','B2'].includes(level))emit('story',{chapterId,level:level as StoryLevel,destination,senseId})}
onMounted(()=>void refresh());
</script>
<template>
<section class="panel sense-diagnostics" aria-label="个人义项学习诊断">
 <div class="section-title"><h2>{{view==='memory'?'记忆与复习':'义项学习诊断'}}</h2><button class="quiet" :disabled="busy" @click="refresh">刷新</button></div>
 <label class="scope diagnostic-scope">词库 <select v-model="scope" :disabled="busy" @change="refresh"><option value="">全部词库及个人词汇</option><option v-for="bank in banks" :key="bank.id" :value="bank.id">{{bankLabel(bank.name)}}</option></select></label>
 <LoadingSkeleton v-if="busy&&!report" layout="dashboard" label="正在读取数据库记录" /><p v-if="error" role="alert">{{error}}</p>
 <template v-if="report">
  <div v-show="view!=='memory'" class="diagnostic-group">
  <div class="diagnostic-heading"><h3>资料覆盖</h3><ProgressInfoHint label="统计说明" :text="'至少有一个有效个人义项的词条比例（'+(report.words-report.wordsWithoutSenses)+' / '+report.words+'）。与实际掌握程度分开。'" /></div>
  <div class="sense-grid"><div><strong>{{report.senses}}</strong><span>有效义项</span></div><div><strong>{{coverage===null?'—':coverage+'%'}}</strong><span>义项覆盖率</span></div><div><strong>{{report.wordsWithoutSenses}}</strong><span>待建义项</span></div><div><strong>{{report.review.missingExample}}</strong><span>待补例句</span></div></div>
  
  <h3>义项星级 <ProgressInfoHint label="星级说明" text="个人义项星级为学习者自评，与客观题正确率独立。" /></h3>
  <div class="sense-grid"><div v-for="level in levels" :key="level.key"><strong>{{report.mastery[level.key]??0}}</strong><span>{{level.label}}</span></div></div>
  <div class="diagnostic-heading"><h3>客观题表现</h3><ProgressInfoHint label="统计说明" :text="'正确率依据当前有效义项全部已答题目；近期错误按最近 '+report.recentLimit+' 条记录中各义项、题型最后一次结果统计。未作答不计入。'" /></div>
  <div v-for="skill in report.skills" :key="skill.kind" class="skill">
   <div class="section-title"><strong>{{skill.kind==='meaning'?'同词多义辨析':'语境原形填空'}}</strong><span>{{skill.accuracy===null?'未评估':Math.round(skill.accuracy*100)+'%'}} <ProgressInfoHint label="作答详情" :text="skill.correct+' / '+skill.attempts+' 次答对 · 近期作答义项 '+skill.recentAssessed+' · 最近错误 '+skill.recentWrong+' 个'" /></span></div>
   <progress v-if="skill.accuracy!==null" :value="skill.correct" :max="skill.attempts" :aria-label="'答对 '+skill.correct+' / '+skill.attempts"/>
   
  </div>
  
  </div>
  <div v-show="view!=='diagnostics'" class="diagnostic-group">
  <div class="diagnostic-heading"><h3>FSRS 回忆与日程</h3><ProgressInfoHint label="统计说明" :text="'累计 '+report.review.events+' 次真实回忆自评，涉及 '+report.review.reviewed+' 个有效义项。与客观正确率独立；无记录时不估算能力。'" /></div>
  <div class="sense-grid"><div><strong>{{report.review.due}}</strong><span>已到期</span></div><div><strong>{{report.review.fresh}}</strong><span>待学习</span></div><div><strong>{{report.review.upcoming}}</strong><span>未来复习</span></div><div><strong>{{report.review.forgotten}}</strong><span>上次自评忘记</span></div></div>
  
  <div class="diagnostic-heading"><h3>遗忘风险</h3><ProgressInfoHint label="统计说明" text="预计回忆率由 FSRS 算法、卡片稳定性和上次真实复习时间计算，属于模型估计。新卡没有复习历史，单列为未评估。" /></div>
  <div class="sense-grid"><div><strong>{{report.memory.meanRetrievability===null?'—':Math.round(report.memory.meanRetrievability*100)+'%'}}</strong><span>平均预计回忆率</span></div><div><strong>{{report.memory.belowTarget}}</strong><span>低于 90% 目标</span></div><div><strong>{{report.memory.critical}}</strong><span>高风险（低于70%）</span></div><div><strong>{{report.memory.new}}</strong><span>新卡 · 未评估</span></div></div>
  <div class="diagnostic-row-info"><span>当前已逾期 {{report.memory.overdue}} 张</span><ProgressInfoHint label="记忆模型详情" :text="'目标保持率 '+Math.round(report.memory.targetRetention*100)+'% · 已学习 '+report.memory.reviewed+' 张 · 中位稳定性 '+(report.memory.medianStabilityDays===null?'—':report.memory.medianStabilityDays.toFixed(1)+' 天')+' · 平均难度 '+(report.memory.meanDifficulty===null?'—':report.memory.meanDifficulty.toFixed(1)+' / 10')+' · 累计遗忘 '+report.memory.totalLapses+' 次'" /></div>
  
  <details class="diagnostic-queue"><summary>遗忘风险队列 · {{report.memory.riskItems.length}} 项</summary>
  <p v-if="!report.memory.riskItems.length" class="sub">当前没有可计算回忆率的已学习卡片。完成义项复习后会逐步形成记忆稳定性数据。</p>
  <article v-for="item in report.memory.riskItems" :key="item.id" class="priority">
   <div class="section-title"><strong>{{item.text}} · {{item.part}} {{item.meaning}}</strong><span :class="item.risk==='critical'?'risk-critical':item.risk==='below-target'?'risk-watch':'risk-ok'">{{riskLabels[item.risk]||item.risk}}</span></div>
   <div class="diagnostic-row-info"><span>预计回忆率 {{Math.round(item.retrievability*1000)/10}}%</span><ProgressInfoHint label="卡片详情" :text="'稳定性 '+item.stability.toFixed(1)+' 天 · 难度 '+item.difficulty.toFixed(1)+' / 10 · 遗忘 '+item.lapses+' 次 · 上次复习 '+new Date(item.lastReviewedAt).toLocaleDateString()" /></div>
   <p v-if="item.overdueDays" class="risk-watch">{{item.overdueDays<1?'已逾期不足 1 天':'已逾期 '+item.overdueDays.toFixed(1)+' 天'}}</p><div class="row"><button v-if="new Date(item.dueAt).getTime()<=Date.now()" class="quiet" @click="emit('task',{kind:'review',limit:1,senseId:item.id,bankId:scope||null})">复习此义项</button><button v-else class="quiet" @click="emit('task',{kind:'quiz',limit:1,mode:'mixed',senseId:item.id,bankId:scope||null})">语境实战</button></div>
  </article></details>

  </div>
  <div v-show="view!=='memory'" class="diagnostic-group">
  <details class="recognition-report">
   <summary>阅读义项识别 · {{report.readingRecognition.summary.observed}} 个有自评记录</summary>
   <div class="sense-grid">
    <div><strong>{{report.readingRecognition.summary.observed}} / {{report.readingRecognition.summary.eligible}}</strong><span>已学义项 · 有样本 / 总数</span></div>
    <div><strong>{{report.readingRecognition.summary.multiBody}}</strong><span>至少两篇不同正文</span></div>
    <div><strong>{{report.readingRecognition.summary.multiFirstRecognized}}</strong><span>至少两篇首次样本能辨认</span></div>
    <div><strong>{{report.readingRecognition.summary.needsReinforcement}}</strong><span>存在最近自评待巩固的正文</span></div>
   </div>
   <ProgressInfoHint label="阅读识别统计说明" :text="'仅统计当前范围一星及以上、匹配当前词形及义项版本的记录。按义项—正文组合去重，保留采样内首次与最近自评。扫描 '+report.readingRecognition.summary.scanned+' 条，匹配 '+report.readingRecognition.summary.accepted+' 条，共 '+report.readingRecognition.summary.senseBodyPairs+' 个组合。'+(report.readingRecognition.summary.limited?'仅覆盖最近1000条，首次样本可能晚于实际首次记录。':'')+'自评仅代表识别反馈，首次样本可能来自重读；缺少样本保持未评估。'" />
   <div v-if="reinforcementReading.location" class="reinforcement-reading">
    <strong>待巩固义项 · 新语境阅读</strong>
    <p lang="en">{{reinforcementReading.terms.join(' · ')}}</p>
    <ProgressInfoHint label="定向阅读说明" text="从待巩固义项选取最多8个有效词形，寻找尚未开启的文章。请重新核对具体词义；可替代一次普通阅读，不增加学习配额。" />
    <RouterLink :to="reinforcementReading.location">寻找新语境 →</RouterLink>
   </div>
   <p v-else-if="report.readingRecognition.summary.needsReinforcement" class="sub">当前展示的待巩固义项暂无符合定向阅读规则的单词词形。</p>
   <p v-if="!report.readingRecognition.items.length" class="sub">暂无符合当前范围和版本的自评记录。</p>
   <article v-for="item in report.readingRecognition.items" :key="item.senseId" class="priority">
    <div class="section-title"><strong>{{item.text}} · {{item.part}} {{item.meaning}}</strong><span>{{item.bodies}} 篇不同正文</span></div>
    <p class="sub">首次样本能辨认 {{item.firstRecognized}} 篇 · 最近样本待巩固 {{item.latestReinforce}} 篇 · {{item.records}} 次自评</p>
    <RouterLink v-if="individualReading.has(item.senseId)" :to="individualReading.get(item.senseId)!">为此词寻找新语境 →</RouterLink>
    <details><summary>核对最近3篇正文的自评记录</summary><div v-for="context in item.contexts" :key="context.passageId+':'+context.paragraph+':'+context.lastAt" class="recurrence-context"><p class="sub">{{context.passageId}} · 第 {{context.paragraph}} 段 · {{new Date(context.lastAt).toLocaleString()}}</p><p lang="en">{{context.context}}</p><p class="sub">首次样本：{{context.first==='recognized'?'能辨认':'待巩固'}} · 最近样本：{{context.latest==='recognized'?'能辨认':'待巩固'}} · {{context.records}} 次</p></div></details>
   </article>
   <p v-if="report.readingRecognition.summary.observed>report.readingRecognition.items.length" class="sub">显示前15个有记录的义项，优先呈现待巩固项。</p>
  </details>
  <details class="diagnostic-queue"><summary>跨场景义项复现</summary>
  <div class="diagnostic-heading"><h3>跨场景词汇复现</h3><ProgressInfoHint label="统计说明" text="故事机会来自已发布章节，触达来自查词、理解、回忆与练习。阅读来自主动收藏原文，对话统计学习者消息精确词形命中。词形命中不证明具体词义正确，多词性同释义暂不自动关联。" /></div>
  <div class="sense-grid">
   <div><strong>{{report.recurrence.summary.multiChannel}}</strong><span>已跨多个场景</span></div>
   <div><strong>{{report.recurrence.summary.storyTouched}} / {{report.recurrence.summary.storyOpportunities}}</strong><span>故事已触达 / 可复现</span></div>
   <div><strong>{{report.recurrence.summary.readingCaptures}}</strong><span>阅读语境收藏</span></div>
   <div><strong>{{report.recurrence.summary.dialogueTurns}}</strong><span>对话主动提及</span></div>
  </div>
  <div class="diagnostic-row-info"><span>覆盖 {{report.recurrence.summary.senses}} 个有效义项</span><ProgressInfoHint label="覆盖详情" :text="'故事唯一对应 '+report.recurrence.summary.mappedToStory+' 个 · 待关联 '+report.recurrence.summary.unmapped+' 个 · 对应歧义 '+report.recurrence.summary.ambiguous+' 个 · 义项练习 '+report.recurrence.summary.quizAttempts+' 次'" /></div>
  
  <details class="diagnostic-queue"><summary>跨场景复现缺口 · {{report.recurrence.items.length}} 个义项</summary>
  <p v-if="!report.recurrence.items.length" class="sub">当前没有可分析的个人义项。</p>
  <article v-for="item in report.recurrence.items" :key="item.senseId" class="priority">
   <div class="section-title"><strong>{{item.text}} · {{item.part}} {{item.meaning}}</strong><span>{{item.channelCount}} / 4 场景</span></div>
   <p class="sub">已触达：{{item.channels.join(' · ')||'尚无场景证据'}} · 故事 {{item.storyTouched}} / {{item.storyOpportunities}} · 阅读 {{item.readingCaptures}} · 对话 {{item.dialogueTurns}} 轮 · 义项练习 {{item.quizAttempts}} 次</p>
   <p v-if="item.nextSuggested.length" class="sub">下一步建议：{{item.nextSuggested.join(' → ')}}</p><button type="button" class="quiet" @click="emit('task',{kind:'quiz',limit:1,mode:'mixed',senseId:item.senseId,bankId:scope||null})">练习此义项</button>
   <details v-if="item.contexts.length">
    <summary>查看语境记录与可复现机会 · {{item.contexts.length}}</summary>
    <div v-for="(context,i) in item.contexts" :key="context.source+context.label+context.surface+i" class="recurrence-context">
     <div class="section-title"><strong>{{context.label}}</strong><span>{{context.status==='recorded'?'已记录':'可复现'}}</span></div>
     <p class="sub">{{context.detail}} · {{context.surface}}<span v-if="context.date"> · {{new Date(context.date).toLocaleDateString()}}</span></p>
     <p v-if="context.evidence" class="sub">{{context.evidence}}</p><div v-if="context.source==='story'&&context.chapterId&&context.level" class="row"><button type="button" class="quiet" @click="openStoryContext(context.chapterId,context.level)">打开故事章节</button><button type="button" class="quiet" @click="openStoryContext(context.chapterId,context.level,'role',item.senseId)">用此义项进入角色对话</button></div>
    </div>
   </details>
  </article>
  <div class="diagnostic-row-info"><ProgressInfoHint label="复现统计说明" :text="report.recurrence.notice" /><span v-if="report.recurrence.summary.roleHistoryLimited">对话统计已达到最近 500 个会话的扫描上限。</span></div></details>
  </details>
  <details class="diagnostic-queue"><summary>优先处理 · {{report.priorityCount}} 个义项</summary>
  <p v-if="!report.priorities.length" class="sub">当前没有到期、近期错题、忘记或缺例句的义项。新卡仍可在练习中心学习。</p>
  <article v-for="item in report.priorities" :key="item.id" class="priority"><strong>{{item.text}} · {{item.part}} {{item.meaning}}</strong><p class="sub">{{item.reasons.map(reason=>reasons[reason]||reason).join(' · ')}}</p><div class="row"><button v-if="item.reasons.includes('due')" class="quiet" @click="emit('task',{kind:'review',limit:1,senseId:item.id,bankId:scope||null})">复习此义项</button><button v-if="item.reasons.includes('meaning-wrong')" class="quiet" @click="emit('task',{kind:'quiz',mode:'meaning',limit:1,senseId:item.id,bankId:scope||null})">辨析回练</button><button v-if="item.reasons.includes('blank-wrong')" class="quiet" @click="emit('task',{kind:'quiz',mode:'blank',limit:1,senseId:item.id,bankId:scope||null})">填空回练</button></div></article>
  <p v-if="report.priorityCount>report.priorities.length" class="sub">显示前 {{report.priorities.length}} 个高优先级义项，练习中心可继续分轮训练。</p>
  </details>
  </div><div class="row"><button type="button" @click="emit('go','practice')">进入练习中心</button><button v-if="view!=='memory'" type="button" class="quiet" @click="emit('go','banks')">管理词汇资料</button></div>
  
 </template>
</section>
</template>
<style scoped>
.reinforcement-reading{display:grid;gap:6px;border-top:1px solid #8884;padding:10px 0;overflow-wrap:anywhere}.reinforcement-reading p{margin:0}.reinforcement-reading a{justify-self:start}.scope{display:grid;gap:6px;margin:12px 0}.scope select{width:100%;max-width:480px;padding:8px;color:inherit;background:var(--surface,#fff);border:1px solid #8886;border-radius:8px}.sense-grid{display:grid;grid-template-columns:repeat(4,minmax(0,1fr));gap:8px;margin:12px 0}.sense-grid>div{display:grid;gap:5px;border:1px solid #8884;padding:10px;border-radius:8px}.sense-grid strong{font-size:1.3rem;font-variant-numeric:tabular-nums}.sense-grid span{font-size:.8rem}.skill,.priority{border-bottom:1px solid #8884;padding:12px 0}.recurrence-context{padding:8px 10px;margin:8px 0;border-left:2px solid #8886}.recurrence-context p{margin:5px 0}.priority details{margin-top:8px}.priority summary{cursor:pointer;font-size:.85rem}.skill progress{width:100%}.priority strong{overflow-wrap:anywhere}.risk-critical{color:#dc2626}.risk-watch{color:#d97706}.risk-ok{color:#16a34a}.row{flex-wrap:wrap}@media(max-width:600px){.sense-grid{grid-template-columns:repeat(2,minmax(0,1fr))}}
.recognition-report{padding:10px 0;border-top:1px solid #8884}.recognition-report>summary{cursor:pointer;font-weight:600}.recognition-report>p{margin:8px 0}</style>
