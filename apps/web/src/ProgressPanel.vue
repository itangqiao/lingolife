<script setup lang="ts">
import LoadingSkeleton from './LoadingSkeleton.vue';
import ProgressInfoHint from './ProgressInfoHint.vue';
import { computed, onMounted, ref, watch, defineAsyncComponent } from 'vue';
import {useVocabulary} from './vocabulary-state';
import {progressTabs as tabs,progressTabFor,growthSectionFor,embeddedGrowthView,type ProgressTab,type GrowthSection} from './progress-view';
import type {GrowthView} from './growth-view';
const VocabularyMilestones=defineAsyncComponent(()=>import('./VocabularyMilestones.vue'));
const vocabulary=useVocabulary();
import { useRoute, useRouter } from 'vue-router';
import PersonalSenseDiagnostics from './PersonalSenseDiagnostics.vue';
import VocabularyTransferPanel from './VocabularyTransferPanel.vue';
import { getRecurrence, encounterLabels, type RecurrenceSummary } from './recurrence';
const route=useRoute(),router=useRouter();
const activeTab=computed(()=>progressTabFor(route.query,route.hash));
const growthSection=computed(()=>growthSectionFor(route.query,route.hash));
const growthSections=[{id:'overview',label:'万词目标'},{id:'map',label:'词汇地图'},{id:'trend',label:'成长趋势'},{id:'recurrence',label:'词汇复现'}] as const;
const diagnosticsVisited=ref(false),growthVisited=ref(false),growthPane=ref<GrowthView>('overview');
const selectedGrowthView=computed(()=>embeddedGrowthView(activeTab.value,growthSection.value));
watch(activeTab,tab=>{if(tab==='diagnostics'||tab==='memory')diagnosticsVisited.value=true},{immediate:true});
watch(selectedGrowthView,view=>{if(view){growthPane.value=view;growthVisited.value=true}},{immediate:true});
function selectTab(tab:ProgressTab){
 if(tab===activeTab.value)return;
 void router.replace({name:'progress',query:{...route.query,tab:tab==='overview'?undefined:tab,section:undefined},hash:''}).catch(()=>{});
}
function selectGrowthSection(section:GrowthSection){
 if(section===growthSection.value)return;
 void router.replace({name:'progress',query:{...route.query,tab:'growth',section:section==='overview'?undefined:section},hash:''}).catch(()=>{});
}
function refreshGrowthWords(){void vocabulary.run(vocabulary.refresh)}
const recurrence=ref<RecurrenceSummary|null>(null),recurrenceError=ref(''),lifeStats=ref<{completed:number;correct:number}|null>(null);
async function refreshLife(){try{lifeStats.value=await get<{completed:number;correct:number}>('/life-events/stats')}catch{lifeStats.value=null}}
async function refreshRecurrence(){try{recurrence.value=await getRecurrence();recurrenceError.value=''}catch(e){recurrenceError.value=(e as Error).message}}
const props=defineProps<{banks:{id:string;name:string;words:{id:string}[]}[];current:string|null}>();
import type { PersonalTask } from './personal-daily';
import type { StoryLevel } from './story-dashboard';
const emit=defineEmits<{go:[page:'banks'|'practice'];task:[task:PersonalTask];story:[target:{chapterId:string;level:StoryLevel;destination:'reading'|'role';senseId?:string}]}>();
type Word={id:string;mastery:string;part:string;meaning:string};
type Stats={completed:number;correct:number;schedules:{reviews:number}[]};
type Day={date:string;practice:number;review:number};
type Activity={days:Day[];chats:number;legacyChats:number;historyRestored:boolean};
const words=ref<Word[]>([]),stats=ref<Stats>({completed:0,correct:0,schedules:[]}),activity=ref<Activity|null>(null),choices=ref(0),error=ref(''),busy=ref(false);
const groups=computed(()=>[{key:'NEW',label:'生词',stars:'0 星',color:'#aeb9c9'},{key:'PASSIVE',label:'认识',stars:'1 星',color:'#8397dc'},{key:'LEARNING',label:'正在运用',stars:'2 星',color:'#5268d8'},{key:'ACTIVE',label:'主动使用',stars:'3 星',color:'#28856e'}].map(g=>({...g,count:words.value.filter(w=>w.mastery===g.key).length})));
const wordsReady=ref(false);
const known=computed(()=>words.value.filter(w=>w.mastery!=='NEW').length);
const knownPercent=computed(()=>words.value.length?Math.round(100*known.value/words.value.length):0);
const days=computed(()=>activity.value?.days??[]);
const max=computed(()=>Math.max(1,...days.value.map(d=>d.practice+d.review)));
const weeklyTotal=computed(()=>days.value.reduce((n,d)=>n+d.practice+d.review,0));
function dayLabel(date:string){return date.slice(5).replace('-', '/')}
async function get<T>(path:string):Promise<T>{const r=await fetch('/api'+path);if(!r.ok)throw Error('服务暂不可用，请确认数据库已升级');return r.json()}
async function refresh(){
 if(busy.value)return;
 void refreshRecurrence();void refreshLife();busy.value=true;error.value='';
 try{
  const zone=Intl.DateTimeFormat().resolvedOptions().timeZone||'UTC';
  const [w,s,a,j]=await Promise.allSettled([get<Word[]>('/words'),get<Stats>('/practice'),get<Activity>('/activity?timeZone='+encodeURIComponent(zone)),get<{choices:number}>('/journey')]);
  if(w.status==='fulfilled'){wordsReady.value=true;words.value=w.value}
  if(s.status==='fulfilled')stats.value=s.value;
  if(a.status==='fulfilled')activity.value=a.value;
  if(j.status==='fulfilled')choices.value=j.value.choices;
  const failed=[w.status==='rejected'?'词汇':'',s.status==='rejected'?'练习统计':'',a.status==='rejected'?'学习活动':'',j.status==='rejected'?'剧情记录':''].filter(Boolean);
  if(failed.length)error.value=failed.join('、')+'暂时无法读取，可重试。';
 }finally{busy.value=false}
}
onMounted(refresh);
</script>
<template>
<main class="progress-page">
<header><div><h1>学习进度</h1></div><div class="progress-actions"><button class="quiet" type="button" @click="selectTab('backup')" :aria-pressed="activeTab==='backup'">数据备份</button><button class="quiet" :disabled="busy" @click="refresh">刷新</button></div></header>
<nav class="progress-tabs" aria-label="学习进度分类">
 <button v-for="tab in tabs" :key="tab.id" type="button" :class="{selected:activeTab===tab.id}" :aria-pressed="activeTab===tab.id" @click="selectTab(tab.id)">{{tab.label}}</button>
</nav>
<p v-if="error" class="notice error" role="alert">{{error}}</p>
<nav v-if="activeTab==='growth'" class="progress-subtabs" aria-label="词汇成长分类"><button v-for="section in growthSections" :key="section.id" type="button" :aria-pressed="growthSection===section.id" @click="selectGrowthSection(section.id)">{{section.label}}</button></nav>
<div v-show="activeTab==='overview'" class="progress-overview" aria-label="进度概览">
<section class="panel mastery-panel">
<div class="section-title mastery-heading"><div class="progress-title-hint"><h2>词汇掌握情况</h2><ProgressInfoHint v-if="words.length" label="各阶段掌握比例" :text="'按当前星级统计，1 星及以上计入已认识，不代表独立答对率。'+groups.map(g=>g.label+' · '+g.count+' 词 · '+Math.round(g.count/words.length*100)+'%').join('；')" /></div></div>
<LoadingSkeleton v-if="busy&&!wordsReady" layout="dashboard" label="正在读取词汇记录" />
<p v-else-if="!wordsReady" class="sub">词汇记录暂不可用，请刷新重试。</p>
<template v-else-if="words.length"><div class="mastery-summary"><strong>{{knownPercent}}<small>%</small></strong><span>已认识<br><b>{{known}} / {{words.length}} 词</b></span></div>
<div class="mastery-track" role="img" :aria-label="groups.map(g=>g.label+' '+g.count+' 词').join('，')"><div v-for="g in groups.filter(g=>g.count>0)" :key="g.key" :style="{flex:g.count,background:g.color}" :title="g.label+' · '+g.count+' 词'"></div></div>
<div class="mastery-grid"><div v-for="g in groups" :key="g.key" class="mastery-stat"><div class="mastery-label"><i :style="{background:g.color}"></i>{{g.label}}</div><strong>{{g.count}}<small> 词</small></strong></div></div></template>
<div v-else class="mastery-empty"><div class="empty-mark" aria-hidden="true"><svg viewBox="0 0 40 40" width="32" height="32" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="M20 11c-5-4-10-5-15-3v22c5-2 10-1 15 3 5-4 10-5 15-3V8c-5-2-10-1-15 3ZM20 11v22M10 15l5 2M10 21l5 2M25 17l5-2M25 23l5-2"/></svg></div><div><strong>从第一个单词开始</strong></div><button class="quiet" @click="emit('go','banks')">导入词汇</button></div>
</section>
<section class="panel"><div class="section-title"><div class="progress-title-hint"><h2>近七天词汇练习与复习</h2><ProgressInfoHint label="统计说明" :text="'按浏览器本地日期统计词汇练习和复习的提交次数。同一提交重试只计一次，重新作答另计。不含自制专项练习和阅读理解。次数不代表掌握程度。'+(activity?.historyRestored?'已包含原型备份的历史每日汇总（沿用原记录日期）。':'')" /></div><span v-if="activity">累计 {{weeklyTotal}} 次</span></div>
<LoadingSkeleton v-if="busy&&!activity" layout="chart" label="正在读取学习记录" />
<div v-else-if="activity" class="week">
<div v-for="day in days" :key="day.date" class="day">
  <span class="sub">{{day.practice+day.review}}</span>
  <div class="bar-space"><div class="stack" :class="{emptybar:!day.practice&&!day.review}" :style="{height:Math.max(3,((day.practice+day.review)/max)*100)+'%'}" :title="day.date+'：词汇练习 '+day.practice+' 次，词汇复习 '+day.review+' 次'" :aria-label="day.date+'：词汇练习 '+day.practice+' 次，词汇复习 '+day.review+' 次'" role="img"><i :style="{flex:day.practice}" class="practice"></i><i :style="{flex:day.review}" class="review"></i></div></div>
  <span class="sub">{{dayLabel(day.date)}}</span>
</div></div>
<p v-if="activity" class="sub legend"><span><i class="practice"></i>词汇练习</span><span><i class="review"></i>词汇复习</span></p>
<p v-if="!busy&&!activity" class="sub">学习活动暂不可用，请刷新重试。</p>

</section>
</div>
<div v-show="activeTab==='review'" class="progress-content" aria-label="学习记录">
<section class="panel"><h2>累计学习记录</h2><LoadingSkeleton v-if="busy&&!activity" layout="dashboard" label="正在读取学习记录" /><p v-else-if="!activity" class="sub">学习记录暂不可用，请刷新重试。</p><template v-else><div class="activity-grid"><div><span>词汇</span><strong>{{wordsReady?words.length:'—'}}</strong></div><div><span>练习</span><strong>{{stats.completed}}</strong></div><div><span>正确率 <ProgressInfoHint label="作答详情" :text="'答对 '+stats.correct+' / '+stats.completed+' 次'" /></span><strong>{{stats.completed?Math.round(stats.correct/stats.completed*100)+'%':'—'}}</strong></div><div><span>复习</span><strong>{{stats.schedules.reduce((n,s)=>n+s.reviews,0)}}</strong></div><div><span>真实对话</span><strong>{{activity.chats}}</strong></div><div><span>剧情选择</span><strong>{{choices}}</strong></div><div v-if="lifeStats"><span>人生事件</span><strong>{{lifeStats.completed}}</strong></div><div v-if="activity.legacyChats"><span>旧版模拟对话</span><strong>{{activity.legacyChats}}</strong></div></div></template></section>
</div>
<div v-show="activeTab==='growth'&&growthSection==='recurrence'" class="progress-content" aria-label="词汇复现">
<section class="panel"><div class="section-title"><div class="progress-title-hint"><h2>词汇跨场景复现</h2><ProgressInfoHint label="统计说明" text="阅读、故事理解及合书回忆为自评。回忆按章节、词条、日期保留最后一次结果。模型回复含词仅表示文本出现；学习者表达含词表示尝试使用。记录不改变星级及复习计划。" /></div><span v-if="recurrence" class="sub">{{recurrence.distinctWords}} 个词</span></div><p v-if="recurrenceError" class="notice error" role="alert">{{recurrenceError}}</p><template v-if="recurrence"><div class="recurrence-metrics"><div v-for="kind in (['reading_lookup','reading_understood','chat_seen','chat_used','life_used','story_used','story_lookup','story_understood','story_recall_known','story_recall_missed'] as const)" :key="kind"><span class="sub">{{encounterLabels[kind]}}</span><strong>{{recurrence.counts[kind]||0}}</strong></div></div><details class="progress-details"><summary>最近的复现记录（{{recurrence.recent.length}}）</summary><p v-if="!recurrence.recent.length" class="sub">暂无记录</p><div v-for="event in recurrence.recent" :key="event.id" class="recurrence-event"><strong>{{event.word.text}}</strong><span>{{encounterLabels[event.kind]}}</span><time class="sub">{{new Date(event.createdAt).toLocaleString('zh-CN')}}</time></div></details></template></section>
<VocabularyTransferPanel/>
</div>
<div v-if="growthVisited" v-show="selectedGrowthView!==null" class="progress-content progress-growth">
<VocabularyMilestones :embedded-view="growthPane" :banks="vocabulary.banks.value" :words="vocabulary.allWords.value" :words-ready="vocabulary.loaded.value" @refresh-words="refreshGrowthWords"/>
</div>
<div v-if="diagnosticsVisited" v-show="activeTab==='diagnostics'||activeTab==='memory'" class="progress-content progress-diagnostics" :aria-label="activeTab==='memory'?'记忆复习':'学习诊断'">
<PersonalSenseDiagnostics :view="activeTab==='memory'?'memory':'diagnostics'" :banks="props.banks" :current="props.current" @go="emit('go',$event)" @task="emit('task',$event)" @story="emit('story',$event)"/>
</div>
<div v-show="activeTab==='backup'" class="progress-content" aria-label="数据备份">
<section class="panel"><div class="section-title"><h2>数据备份</h2><a class="prototype-link" href="/api/backup/export" download>导出数据库 JSON</a></div><p>含个人学习数据，请妥善保管。<ProgressInfoHint label="备份范围与恢复说明" text="JSON 完整快照包括词库、阅读材料、练习记录、复习计划、剧情、个人造句、对话历史、词汇复现、章节存档、人生事件记录和原始备份。恢复功能尚未实现，请同时保留 PostgreSQL 备份。" /></p><p>恢复尚未开放，请保留 PostgreSQL 备份。</p><a class="sub" href="/prototype/lingolife_demo.html">查看旧版原型 ↗</a></section>
</div>
</main>
</template>
<style scoped>
.progress-actions{display:flex;align-items:center;gap:12px;flex-wrap:wrap}.progress-actions a{font-size:13px;white-space:nowrap}.progress-tabs{display:flex;align-items:center;gap:20px;border-bottom:1px solid #e3e7ee;margin-bottom:18px;overflow-x:auto}.progress-tabs button{background:transparent;color:#64748b;border:0;border-radius:0;border-bottom:2px solid transparent;padding:10px 4px;font-size:14px;white-space:nowrap;box-shadow:none}.progress-tabs button.selected{color:#5268d8;border-bottom-color:#5268d8;font-weight:600}.progress-tabs button:focus-visible{outline:2px solid #5268d8;outline-offset:-2px}.progress-content,.progress-overview{display:grid;gap:16px;min-width:0}.progress-overview{grid-template-columns:repeat(2,minmax(0,1fr));align-items:start}.progress-overview>.panel,.progress-content>.panel{margin:0;min-width:0}.progress-details{margin-top:14px;font-size:13px}.progress-details summary{cursor:pointer;color:#526174;font-weight:600}.progress-details[open] summary{margin-bottom:8px}.progress-overview .mastery-stat{padding-left:8px;padding-right:8px}.progress-overview .mastery-stat:first-child{padding-left:0}.progress-overview .mastery-stat:last-child{padding-right:0}@media(max-width:1100px){.progress-overview{grid-template-columns:1fr}}@media(max-width:550px){.progress-tabs{gap:12px}.progress-overview .mastery-stat:nth-child(3){padding-left:0}.progress-actions{gap:8px}}

.recurrence-metrics{display:grid;grid-template-columns:repeat(4,minmax(0,1fr));gap:12px}.recurrence-metrics>div{display:flex;flex-direction:column;gap:6px;padding:10px;background:#f4f6fa;border-radius:8px}.recurrence-metrics strong{font-size:24px}.recurrence-event{display:flex;align-items:center;gap:12px;flex-wrap:wrap;border-bottom:1px solid #e9edf3;padding:10px 0;font-size:13px}.recurrence-event time{margin-left:auto}.recurrence-event strong{overflow-wrap:anywhere}@media(max-width:550px){.recurrence-metrics{grid-template-columns:repeat(2,minmax(0,1fr))}}.progress-page{align-self:flex-start}.group{margin-top:18px}.group .row{justify-content:space-between}.group progress{width:100%;height:10px;accent-color:#5b6ee1}.metrics{flex-wrap:wrap;margin-bottom:18px}.week{display:grid;grid-template-columns:repeat(7,minmax(0,1fr));gap:8px}.day{min-width:0;display:flex;flex-direction:column;align-items:center;gap:4px}.bar-space{height:110px;width:100%;display:flex;align-items:flex-end;justify-content:center}.stack{display:flex;flex-direction:column-reverse;width:min(28px,75%);border-radius:5px;overflow:hidden}.stack i{min-height:0}.stack.emptybar{background:#e7e9ef}.practice{background:#6677d2}.review{background:#25866b}.legend{display:flex;gap:16px;flex-wrap:wrap;margin-top:14px}.legend span{display:inline-flex;align-items:center;gap:5px}.legend i{display:inline-block;width:10px;height:10px;border-radius:2px}
.mastery-heading{align-items:flex-start;margin-bottom:20px}.mastery-heading p{margin:5px 0 0}.mastery-summary{display:flex;align-items:center;gap:14px;margin:0 0 16px}.mastery-summary>strong{font-size:36px;letter-spacing:-1.5px;line-height:1;font-variant-numeric:tabular-nums}.mastery-summary>strong small{font-size:17px;letter-spacing:0}.mastery-summary>span{font-size:12px;color:#64748b;line-height:1.6}.mastery-summary b{font-weight:600;color:#334155}.mastery-track{display:flex;gap:3px;height:14px;overflow:hidden;border-radius:6px;background:#eef0f4}.mastery-track>div{min-width:0}.mastery-grid{display:grid;grid-template-columns:repeat(4,minmax(0,1fr));margin-top:18px}.mastery-stat{min-width:0;padding:0 12px;border-left:1px solid #e9edf3;display:flex;flex-direction:column;gap:5px}.mastery-stat:first-child{border-left:0;padding-left:0}.mastery-stat:last-child{padding-right:0}.mastery-label{display:flex;align-items:center;gap:6px;font-size:12px;color:#536174}.mastery-label i{width:8px;height:8px;border-radius:3px;flex:none}.mastery-stat>strong{font-size:23px;font-variant-numeric:tabular-nums;line-height:1.2}.mastery-stat>strong small{font-size:11px;color:#64748b;font-weight:400}.mastery-stat>.sub{font-size:11px;white-space:nowrap;margin:0}.mastery-empty{display:flex;align-items:center;gap:14px;padding:18px 0 6px}.empty-mark{width:52px;height:52px;border-radius:14px;display:grid;place-items:center;flex:none;background:#eef0ff;color:#687ed4}.mastery-empty>div:nth-child(2){flex:1;min-width:0}.mastery-empty .quiet{white-space:nowrap}.mastery-empty strong{font-size:14px}@media(max-width:550px){.mastery-grid{grid-template-columns:repeat(2,minmax(0,1fr));row-gap:16px}.mastery-stat:nth-child(3){border-left:0;padding-left:0}.mastery-empty{flex-wrap:wrap}}

/* Page-local typography and spacing: readable labels, restrained surfaces, fewer nested cards. */
.progress-page{font-size:15px;line-height:1.55;min-width:0;--progress-ink:#1d293b;--progress-muted:#526174;--progress-accent:#5268d8;--progress-line:#e3e7ee}
.shell>main.progress-page>header{margin-bottom:24px}
.shell>main.progress-page>header h1{font-size:28px;font-weight:700;letter-spacing:-.03em}
.progress-page h2{font-size:19px;line-height:1.4;font-weight:650}
.progress-page h3{font-size:17px;line-height:1.45}
.progress-page .sub,.progress-page .metrics,.progress-actions a,.progress-details,.recurrence-event{font-size:14px;color:var(--progress-muted);line-height:1.6}
.progress-actions{gap:16px}.progress-actions a{font-weight:600;color:var(--progress-accent);text-decoration:none}
.progress-actions a:hover{text-decoration:underline}
.progress-tabs{gap:6px;width:fit-content;max-width:100%;padding:4px;background:#e9edf3;border:0;border-radius:12px;margin-bottom:24px}
.progress-tabs button{min-height:40px;padding:8px 18px;border:0;border-radius:9px;font-size:15px;font-weight:500;color:var(--progress-muted)}
.progress-tabs button.selected{color:var(--progress-ink);background:white;box-shadow:0 1px 3px #15223c15;font-weight:650}
.progress-tabs button:not(.selected):hover{background:#ffffff80}
.progress-overview,.progress-content{gap:20px}
.progress-overview{grid-template-columns:repeat(auto-fit,minmax(min(100%,400px),1fr));align-items:stretch}
.progress-page :deep(.panel){padding:24px;border:1px solid var(--progress-line);border-radius:16px;box-shadow:none}
.progress-page .section-title{align-items:center;flex-wrap:wrap;gap:10px;margin-bottom:20px}
.mastery-summary{gap:16px;margin:4px 0 20px}
.mastery-summary>strong{font-size:44px;font-weight:700;letter-spacing:-.035em}
.mastery-summary>strong small{font-size:22px}
.mastery-summary>span{font-size:15px;color:var(--progress-muted)}
.mastery-track{height:10px;gap:2px}
.progress-overview .mastery-grid{grid-template-columns:repeat(2,minmax(0,1fr));gap:16px 24px;margin-top:22px}
.progress-overview .mastery-stat{padding:0;border:0;gap:4px}
.mastery-label,.mastery-stat>.sub,.mastery-stat>strong small{font-size:14px;color:var(--progress-muted);white-space:normal}
.mastery-stat>strong{font-size:25px}
.mastery-empty strong{font-size:16px}
.bar-space{height:164px}.stack{width:min(32px,72%);border-radius:6px 6px 0 0}
.legend{margin:16px 0;gap:18px}.progress-details{margin-top:16px}
.recurrence-metrics{grid-template-columns:repeat(auto-fit,minmax(150px,1fr));gap:0 20px}
.recurrence-metrics>div{padding:14px 0;background:none;border-radius:0;border-bottom:1px solid var(--progress-line)}
.recurrence-metrics strong{font-size:28px;color:var(--progress-ink);font-variant-numeric:tabular-nums}
.progress-page :deep(.sense-diagnostics .sub),.progress-page :deep(.transfer-evidence .sub){font-size:14px;line-height:1.65;color:var(--progress-muted)}
.progress-page :deep(.sense-grid){grid-template-columns:repeat(auto-fit,minmax(150px,1fr));gap:0 20px;margin:14px 0}
.progress-page :deep(.sense-grid>div){border:0;border-bottom:1px solid var(--progress-line);border-radius:0;padding:12px 0}
.progress-page :deep(.sense-grid strong){font-size:26px;font-weight:650}
.progress-page :deep(.sense-grid span),.progress-page :deep(.priority summary),.progress-page :deep(.transfer-grid>div),.progress-page :deep(.transfer-metrics button),.progress-page :deep(.transfer-scenes),.progress-page :deep(.transfer-actions),.progress-page :deep(.transfer-evidence details){font-size:14px}
.progress-page :deep(.sense-diagnostics h3){margin:28px 0 12px;font-weight:650}
.progress-page :deep(.priority),.progress-page :deep(.skill){padding:16px 0}
.progress-page :deep(.transfer-evidence){margin:0;padding:24px;background:white;border:1px solid var(--progress-line);border-radius:16px;gap:16px}
.progress-page :deep(.transfer-grid){gap:12px}
.progress-page :deep(.transfer-grid>div){padding:10px;background:#f5f7fa;border-radius:8px}
.progress-page :deep(.transfer-metrics){gap:10px}
.progress-page :deep(.transfer-row){padding:18px 0;gap:10px}
@media(max-width:800px){.shell>main.progress-page>header{display:flex;flex-wrap:wrap}.shell>main.progress-page>header h1{font-size:24px}.progress-tabs{margin-bottom:18px}.progress-tabs button{padding:8px 12px}.progress-page :deep(.panel),.progress-page :deep(.transfer-evidence){padding:20px}.progress-overview,.progress-content{gap:16px}}
@media(max-width:460px){.progress-tabs{gap:2px}.progress-tabs button{font-size:14px;padding:8px 10px}.progress-page :deep(.panel),.progress-page :deep(.transfer-evidence){padding:16px}.progress-page :deep(.sense-grid),.recurrence-metrics{grid-template-columns:repeat(2,minmax(0,1fr));gap:0 12px}.progress-actions{gap:10px}.mastery-summary>strong{font-size:38px}}

.progress-title-hint{display:flex;align-items:center;gap:4px}.mastery-label{font-size:15px}.progress-overview .mastery-grid{row-gap:12px}.progress-page :deep(.diagnostic-heading){display:flex;align-items:center;gap:4px;flex-wrap:wrap}.progress-page :deep(.diagnostic-heading h3){margin:0}.progress-page :deep(.diagnostic-heading){margin:24px 0 12px}.progress-page :deep(.diagnostic-row-info){display:flex;align-items:center;gap:8px;flex-wrap:wrap}.progress-page :deep(.diagnostic-queue){margin-top:20px;border-top:1px solid #e3e7ee;padding-top:16px}.progress-page :deep(.diagnostic-queue>summary){cursor:pointer;font-size:16px;font-weight:600}
/* Keep all primary views on the same navigation row and show numeric records directly. */
.progress-tabs{width:100%;box-sizing:border-box;gap:4px;overflow-x:auto;scrollbar-width:thin}
.progress-tabs button{flex:0 0 auto}
.activity-grid{display:grid;grid-template-columns:repeat(auto-fit,minmax(132px,1fr));gap:24px 20px;margin-top:22px}
.activity-grid>div{display:grid;gap:6px;padding-bottom:12px;border-bottom:1px solid var(--progress-line);min-width:0}
.activity-grid>div>span{font-size:15px;color:var(--progress-muted);display:flex;align-items:center;gap:4px}
.activity-grid strong{font-size:28px;line-height:1.2;font-variant-numeric:tabular-nums}
.progress-page :deep(.diagnostic-scope){display:flex;align-items:center;flex-wrap:wrap;gap:12px;margin-bottom:20px}
.progress-page :deep(.diagnostic-scope select){width:auto;max-width:100%;min-width:0}
.progress-page :deep(.diagnostic-group){margin-top:22px}
.progress-page :deep(.diagnostic-group:first-child){margin-top:0}
@media(max-width:550px){.activity-grid{grid-template-columns:repeat(2,minmax(0,1fr));gap:16px}.progress-tabs button{padding:8px 12px}}
/* Secondary views stay within vocabulary growth; all main functions share one top bar. */
.progress-subtabs{display:flex;gap:8px;overflow-x:auto;margin:-8px 0 20px;align-items:center}
.progress-subtabs button{white-space:nowrap;flex:none;background:transparent;border:0;color:var(--progress-muted);font-size:15px;padding:9px 14px;border-radius:8px;box-shadow:none}
.progress-subtabs button[aria-pressed="true"]{background:#e9edf3;color:var(--progress-ink);font-weight:650}
.progress-subtabs button:focus-visible{outline:2px solid var(--progress-accent)}
.progress-growth :deep(.milestone-panel){min-width:0;overflow-wrap:anywhere}
.progress-growth :deep(.growth-view){min-width:0}
.progress-growth :deep(.metrics-grid>div){border:0;border-bottom:1px solid var(--progress-line);border-radius:0;padding:12px 0}
.progress-growth :deep(.metrics-grid span){font-size:15px}
.progress-growth :deep(.metrics-grid strong){font-size:26px}
.progress-growth :deep(.growth-view>details){border-top:1px solid var(--progress-line);padding:12px 0;margin:12px 0}
.progress-growth :deep(.growth-view>details>summary){font-size:16px;font-weight:600;cursor:pointer}
.progress-growth :deep(.growth-view .sub){font-size:14px;line-height:1.6}
</style>
