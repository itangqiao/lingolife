<script setup lang="ts">
import {computed} from 'vue';
import type {QualityReport,FitReport,LearnerCounts,QualityTarget} from '../model/studio-reading-quality-rules';
type ReviewWord={text:string;count:number;kind:string;lemma:string|null};
export type ReadingAudit={words:number;targets:number;questions:number;quality:QualityReport;fit:FitReport;learner:LearnerCounts&{review:ReviewWord[];notice:string};profile:{available:boolean;total:number;atOrBelow:number;above:number;ambiguous:number;unlisted:number;exact:number;inferred:number;top:{text:string;count:number;status:string;levels:string[];lemma:string|null}[];sources:{id:string;title:string;version:string}[]};targetsReport:QualityTarget[];issues:string[];auditedAt:string;notice:string};
const props=defineProps<{audit:ReadingAudit}>();
const statusLabels={'no-evidence':'缺少正文证据',insufficient:'掌握记录不足',preview:'建议预习后阅读','try-reading':'可以尝试阅读'};
const personalRows=computed(()=>[
 {label:'明确认识',count:props.audit.learner.recognized,style:'known'},
 {label:'明确生词',count:props.audit.learner.newTokens,style:'new'},
 {label:'推断认识',count:props.audit.learner.inferredRecognized,style:'inferred'},
 {label:'推断生词',count:props.audit.learner.inferredNew,style:'inferred-new'},
 {label:'未评估',count:props.audit.learner.unassessed,style:'unknown'},
 {label:'未收录',count:props.audit.learner.unrecorded,style:'unrecorded'},
 {label:'记录冲突',count:props.audit.learner.conflicting,style:'conflict'}
]);
const reviewLabels:Record<string,string>={new:'明确生词','inferred-new':'推断生词',unassessed:'未评估',unrecorded:'未收录',conflicting:'记录冲突'};
const profileLabels:Record<string,string>={above:'超出目标等级',ambiguous:'跨级',unlisted:'未收录'};
function percent(count:number,total:number){return total?Math.round(count/total*1000)/10:0}
</script>
<template>
<section class="reading-audit">
 <div class="section-title"><div><h4>阅读质量与个人难度</h4><p class="sub">扫描于 {{new Date(audit.auditedAt).toLocaleString('zh-CN')}} · 当前保存版本及当时词库记录</p></div><div class="quality-number"><strong>{{audit.quality.score}}<small> / 100</small></strong><span class="sub">编辑结构分</span></div></div>
 <div class="audit-metrics"><div v-for="m in audit.quality.metrics" :key="m.key"><div class="row"><strong>{{m.label}}</strong><span>{{m.earned}} / {{m.max}}</span></div><progress :value="m.earned" :max="m.max" :aria-label="m.label"></progress><p class="sub">{{m.detail}}</p></div></div>
 <p class="sub">{{audit.quality.wordCount}} 词次 · {{audit.quality.sentenceCount}} 个估算句段 · 平均 {{audit.quality.averageSentenceWords??'—'}} 词/句段</p><p v-for="w in audit.quality.warnings" :key="w" class="sub">{{w}}</p><p v-for="issue in audit.issues" :key="issue" class="error">{{issue}}</p>
 <h4>个人词级难度 · {{statusLabels[audit.fit.status]}}</h4>
 <p class="sub">精确认识 {{audit.fit.exactKnownPercent??'—'}}% · 明确生词 {{audit.fit.exactNewPercent??'—'}}% · 不确定证据 {{audit.fit.uncertainPercent??'—'}}%</p>
 <div v-if="audit.learner.total" class="coverage-bar" aria-label="个人词次构成"><span v-for="r in personalRows.filter(x=>x.count)" :key="r.style" :class="r.style" :style="{flex:r.count}" :title="r.label+' '+r.count+' 词次'"></span></div>
 <div class="audit-legend"><div v-for="r in personalRows" :key="r.style"><i :class="r.style"></i><span>{{r.label}}</span><strong>{{r.count}} · {{percent(r.count,audit.learner.total)}}%</strong></div></div>
 <p v-for="r in audit.fit.recommendations" :key="r" class="sub">{{r}}</p>
 <details v-if="audit.learner.review.length"><summary>优先核查词汇（最多20项）</summary><div v-for="w in audit.learner.review" :key="JSON.stringify([w.text,w.kind,w.lemma])" class="audit-line"><strong>{{w.text}}</strong><span class="sub">{{reviewLabels[w.kind]||w.kind}} · {{w.count}} 次<span v-if="w.lemma"> · 推断 {{w.lemma}}</span></span></div></details>
 <h4>CEFR 词表覆盖</h4><template v-if="audit.profile.available"><p class="sub">范围内 {{audit.profile.atOrBelow}} · 明确偏高 {{audit.profile.above}} · 跨级 {{audit.profile.ambiguous}} · 未收录 {{audit.profile.unlisted}}</p><p class="sub">精确词形 {{audit.profile.exact}} · 词形推断 {{audit.profile.inferred}} · 共 {{audit.profile.total}} 词次</p><p class="sub">来源：{{audit.profile.sources.map(s=>s.title+' '+s.version).join('；')}}</p><details v-if="audit.profile.top.length"><summary>等级核查词汇（最多24项）</summary><div v-for="w in audit.profile.top" :key="JSON.stringify([w.text,w.status,w.levels,w.lemma])" class="audit-line"><strong>{{w.text}}</strong><span class="sub">{{profileLabels[w.status]||w.status}} · {{w.levels.join('/')||'未知'}} · {{w.count}} 次</span></div></details></template><p v-else class="sub">尚未导入 CEFR 词表，等级覆盖暂不可判断。</p>
 <details><summary>目标词正文核对</summary><div v-for="(w,i) in audit.targetsReport" :key="i" class="audit-line"><strong>{{w.text}}</strong><span :class="w.count?'sub':'error'">{{w.count}} 次</span></div></details>
 <p class="sub">{{audit.notice}}</p>
</section>
</template>
<style scoped>
.reading-audit{margin:12px 0;padding:12px;border:1px solid #9994;border-radius:8px}.reading-audit h4{margin:12px 0 6px}.reading-audit .section-title{flex-wrap:wrap;align-items:center}.quality-number{display:grid;text-align:right;gap:3px}.quality-number strong{font-size:27px}.quality-number small{font-size:13px;font-weight:400}.audit-metrics{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:12px}.audit-metrics .row{justify-content:space-between;font-size:13px}.audit-metrics progress{width:100%;height:8px}.audit-metrics p{margin:4px 0}.coverage-bar{display:flex;height:12px;border-radius:5px;overflow:hidden}.coverage-bar span{min-width:0}.known{background:#488d73}.new{background:#b76f47}.inferred{background:#6c91ab}.inferred-new{background:#ba9b5a}.unknown{background:#a0a3b0}.unrecorded{background:#667085}.conflict{background:#9a648b}.audit-legend{display:grid;grid-template-columns:repeat(auto-fit,minmax(180px,1fr));gap:6px;margin:10px 0}.audit-legend div{display:flex;align-items:center;gap:6px;font-size:12px}.audit-legend i{display:inline-block;width:9px;height:9px;border-radius:2px;flex:none}.audit-legend strong{margin-left:auto;font-size:12px}.audit-line{display:flex;align-items:center;justify-content:space-between;gap:8px;overflow-wrap:anywhere;border-bottom:1px solid #9993;padding:6px 0}@media(max-width:550px){.audit-metrics{grid-template-columns:1fr}}
</style>
