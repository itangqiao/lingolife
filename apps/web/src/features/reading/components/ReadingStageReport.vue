<script setup lang="ts">
import {computed,ref} from 'vue';
import {stageAssessmentRoute} from '../../learning/model/assessment-route';
import {readingStage,type StageAssessment,type StageScan} from '../model/reading-stage';
import {readingAutomaticity} from '../model/reading-automaticity';
const props=defineProps<{assessments:StageAssessment[];scans:StageScan[];headwords:number|null}>();
const level=ref('B1'),report=computed(()=>readingStage(props.assessments,props.scans,level.value));
const automaticity=computed(()=>readingAutomaticity(props.assessments,level.value));
const automaticityLabels={collect:'积累可比较测评',comprehension:'优先巩固理解',tradeoff:'理解下降，暂缓提速',improved:'观察到速度与理解协同改善',slower:'观察到阅读速度下降',steady:'继续观察速度与理解'};
const signed=(n:number|null,unit:string)=>n===null?'—':(n>0?'+':'')+n+unit;
const labels:Record<string,string>={full:'全文理解',gist:'略读主旨',reason:'论证推理（全文）',locate:'扫读定位'};
const actions:Record<string,string>={full:'完成同等级独立全文测评',gist:'完成同等级独立略读测评，聚焦主旨与作者观点',reason:'练习因果、推断与证据题，再完成独立全文测评',locate:'完成同等级独立逐题计时扫读'};
const statuses:Record<string,string>={collect:'积累样本',focus:'优先加强',practice:'继续练习',ready:'达到本阶段参考线'};
const task=computed(()=>report.value.nextStatus==='ready'?(level.value==='C2'?'各维度达到当前参考线；保持 C2 阅读练习，继续积累真实阅读样本。':'各维度达到当前参考线；尝试相邻更高等级的独立测评，并保留当前等级练习。'):actions[report.value.next]);
const nextRoute=computed(()=>stageAssessmentRoute(level.value,report.value.next,report.value.nextStatus));
</script>
<template><section class="stage-report"><div class="stage-head"><h4>阅读能力阶段评估</h4><label>当前训练等级 <select v-model="level"><option v-for="l in ['A1','A2','B1','B2','C1','C2']" :key="l">{{l}}</option></select></label></div><p class="sub">当前归并词头估计 {{headwords===null?'待测':headwords.toLocaleString()}} · 长期积累目标 10,000；词汇规模与阅读表现独立观察。</p><div class="stage-grid"><article v-for="d in report.dimensions" :key="d.key"><strong>{{labels[d.key]}}</strong><span>{{d.accuracy===null?'待测':d.accuracy+'%'}} · {{statuses[d.status]}}</span><progress v-if="d.total" :value="d.correct" :max="d.total"></progress><p class="sub">{{d.samples}} 篇 · {{d.correct}}/{{d.total}} 题 · 参考至少3篇、{{d.required}}题</p></article></div><div class="stage-baseline"><span>全文速度中位数 {{report.medianWpm===null?'待测':report.medianWpm+' WPM'}}（{{report.speedSamples}}篇）</span><span>全文精确覆盖平均 {{report.meanCoverage===null?'待测':report.meanCoverage+'%'}}（{{report.coverageSamples}}篇）</span><span>定位平均 {{report.locationSeconds===null?'待测':report.locationSeconds+'秒/题'}}（{{report.locationQuestions}}题）</span></div><details class="automaticity"><summary>阅读自动化 · {{automaticityLabels[automaticity.status]}}</summary>
 <p class="sub">同等级独立首次全文测评，最近最多10篇，按开始时间分为相邻等量的前后两组。</p>
 <p v-if="!automaticity.before||!automaticity.after" class="sub">已有 {{automaticity.available}} 篇有效全文测评；至少6篇后建立两组对照。</p>
 <template v-else>
  <table><thead><tr><th>指标</th><th>较早 {{automaticity.before.samples}} 篇</th><th>最近 {{automaticity.after.samples}} 篇</th><th>变化</th></tr></thead><tbody>
   <tr><td>阅读速度中位数</td><td>{{automaticity.before.medianWpm??'—'}}</td><td>{{automaticity.after.medianWpm??'—'}}</td><td>{{signed(automaticity.speedChange,'%')}}</td></tr>
   <tr><td>理解正确率</td><td>{{automaticity.before.accuracy}}%（{{automaticity.before.correct}}/{{automaticity.before.total}}）</td><td>{{automaticity.after.accuracy}}%（{{automaticity.after.correct}}/{{automaticity.after.total}}）</td><td>{{signed(automaticity.accuracyChange,' pp')}}</td></tr>
   <tr><td>篇均精确覆盖</td><td>{{automaticity.before.coverage??'—'}}<template v-if="automaticity.before.coverage!==null">%</template></td><td>{{automaticity.after.coverage??'—'}}<template v-if="automaticity.after.coverage!==null">%</template></td><td>{{signed(automaticity.coverageChange,' pp')}}</td></tr>
  </tbody></table>
  <p class="sub">有效速度记录 {{automaticity.before.timed}}/{{automaticity.before.samples}}、{{automaticity.after.timed}}/{{automaticity.after.samples}} 篇。{{automaticity.status==='collect'?'需每组至少10题且全部有有效阅读计时。':''}}</p>
 </template>
 <p class="sub">初始参考线：两组理解均至少80%、下降不超过5个百分点且速度提升至少10%，才提示协同改善。低准确率的快速读完仍计入理解统计；篇均覆盖是词汇状态估计，同等级文章难度仍有差异，不能据此认定真实自动化水平。</p>
 <RouterLink :to="{name:'reading',query:{assessment:'1',level,strategy:'full'},hash:'#reading-lab'}">继续同等级独立全文测评</RouterLink>
</details><div class="stage-task"><strong>下一项任务</strong><p>{{task}}</p><p class="sub">优先处理有足够证据的薄弱项，其次补测缺失样本，再巩固未达80%的维度。进入推荐测评目录后，选择尚未开启的材料并手动开始。</p><RouterLink v-if="nextRoute" class="stage-link" :to="{name:'reading',query:nextRoute,hash:'#reading-lab'}">前往 {{nextRoute.level}} {{nextRoute.strategy==='scan'?'扫读定位':nextRoute.strategy==='skim'?'略读主旨':'全文阅读'}}独立测评</RouterLink></div><p class="sub">最近200条完成训练范围内，每维度最多5篇有效独立测评；80%为阶段参考线，低于50%优先加强。速度与覆盖只建立观察基线，无固定合格阈值；本报告不认证 CEFR 等级，不自动修改词汇或任务。</p></section></template>
<style scoped>.stage-report{display:grid;gap:10px}.stage-report h4,.stage-report p{margin:0}.stage-head,.stage-baseline{display:flex;align-items:center;gap:8px 16px;flex-wrap:wrap}.stage-head{justify-content:space-between}.stage-grid{display:grid;grid-template-columns:repeat(auto-fit,minmax(min(100%,210px),1fr));gap:8px}.stage-grid article,.stage-task{border:1px solid #8883;border-radius:8px;padding:10px;display:grid;gap:6px}.stage-grid progress{width:100%}.stage-baseline{font-size:.85rem}.stage-link{justify-self:start;font-weight:600;text-decoration:underline;text-underline-offset:3px}.automaticity{border-top:1px solid #8883;padding:8px 0;overflow-x:auto}.automaticity summary{cursor:pointer;font-weight:600}.automaticity p{margin:8px 0}.automaticity table{width:100%;font-size:.85rem;text-align:left;border-collapse:collapse}.automaticity th,.automaticity td{padding:6px 4px;border-bottom:1px solid #8883}.automaticity a{display:inline-block;margin-top:6px}</style>
