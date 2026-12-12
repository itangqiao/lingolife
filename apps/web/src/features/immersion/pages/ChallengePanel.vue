<script setup lang="ts">
import { computed, onMounted, onUnmounted, ref } from 'vue';
import { ProgressIndicator, ProgressRoot } from 'reka-ui';
import JourneyPanel from './JourneyPanel.vue';
import CasePanel from '../components/CasePanel.vue';
import RouteBreadcrumbs from '../../../layouts/RouteBreadcrumbs.vue';
import { challenges, type Challenge } from '../model/challenge-data';
const active=ref<Challenge|null>(null),spatial=ref(false),investigation=ref(false),index=ref(0),selected=ref<number|null>(null),score=ref(0),finished=ref(false),filter=ref('全部'),best=ref<Record<string,number>>({}),speechError=ref('');
type LeavePanel={allowLeave:()=>boolean;hasUnsavedWork:()=>boolean};
const casePanel=ref<LeavePanel|null>(null),spatialPanel=ref<LeavePanel|null>(null);
function hasUnsavedWork(){return !!(active.value&&!finished.value)||!!casePanel.value?.hasUnsavedWork()||!!spatialPanel.value?.hasUnsavedWork()}
function allowLeave(){
 if(active.value&&!finished.value&&!window.confirm('离开未完成的闯关？本轮进度不会记录。'))return false;
 if(!(casePanel.value?.allowLeave()??true))return false;
 return spatialPanel.value?.allowLeave()??true;
}
defineExpose({allowLeave,hasUnsavedWork});
const categories=['全部',...new Set(challenges.map(c=>c.category))];
const visible=computed(()=>challenges.filter(c=>filter.value==='全部'||filter.value===c.category));
const question=computed(()=>active.value?.questions[index.value]);
const completed=computed(()=>challenges.filter(c=>Object.hasOwn(best.value,c.id)).length);
onMounted(()=>{try{const raw=JSON.parse(localStorage.getItem('lingolife-challenge-best-v1')||'{}');if(raw&&typeof raw==='object'&&!Array.isArray(raw))best.value=Object.fromEntries(Object.entries(raw).filter(([,v])=>typeof v==='number'&&Number.isFinite(v)&&v>=0&&v<=3)) as Record<string,number>}catch{}});
function stop(){if('speechSynthesis' in window)window.speechSynthesis.cancel()}
onUnmounted(stop);
function play(c:Challenge){stop();active.value=c;index.value=0;selected.value=null;score.value=0;finished.value=false;speechError.value=''}
function back(){if(!allowLeave())return;stop();active.value=null;spatial.value=false;investigation.value=false;finished.value=false}
function choose(i:number){if(selected.value!==null||!question.value)return;selected.value=i;if(i===question.value.answer)score.value++}
function next(){if(selected.value===null||!active.value)return;stop();if(index.value+1===active.value.questions.length){finished.value=true;best.value={...best.value,[active.value.id]:Math.max(score.value,best.value[active.value.id]??0)};try{localStorage.setItem('lingolife-challenge-best-v1',JSON.stringify(best.value))}catch{}return}index.value++;selected.value=null;speechError.value=''}
function speak(){if(!question.value?.audio)return;if(!('speechSynthesis' in window)){speechError.value='此浏览器暂不支持语音播放';return}stop();const utterance=new SpeechSynthesisUtterance(question.value.audio);utterance.lang='en-US';utterance.rate=.85;utterance.onerror=()=>{speechError.value='音频播放失败，请重试'};speechSynthesis.speak(utterance)}
</script>
<template>
<CasePanel v-if="investigation" ref="casePanel" @back="back"/>
<JourneyPanel v-else-if="spatial" ref="spatialPanel" page="spatial" @back="back"/>
<main v-else class="challenge-page">
<header><div><p class="eyebrow">CHALLENGE LAB</p><h1>闯关挑战</h1><p>在具体场景与抽象概念中训练英语思维。</p><RouteBreadcrumbs/></div><button v-if="active" class="quiet" @click="back">返回挑战中心</button></header>
<template v-if="!active">
<section class="challenge-intro panel"><div><h2>选择你的下一项挑战</h2><p class="sub">11 个常规挑战 + 2 个专项体验 · 从词汇、语法到理解与表达</p></div><div class="challenge-total"><strong>{{completed}} / {{challenges.length}}</strong><span class="sub">常规挑战已尝试</span></div></section>
<div class="row challenge-filters" role="group" aria-label="挑战分类"><button v-for="c in categories" :key="c" :class="{chosen:filter===c}" class="quiet" :aria-pressed="filter===c" @click="filter=c">{{c}}</button></div>
<div class="challenge-grid">
<button v-if="filter==='全部'||filter==='思维'" class="challenge-card" @click="investigation=true"><span class="challenge-meta">思维 · A2–C1</span><strong>英语调查局</strong><span>阅读邮件与证词，推理并撰写英文调查报告</span><span class="challenge-footer">4 个案件 <b>开始 →</b></span></button>
<button v-if="filter==='全部'||filter==='思维'" class="challenge-card" @click="spatial=true"><span class="challenge-meta">空间思维 · A2–B1</span><strong>方位闯关</strong><span>静态位置、动态方向和看图描述</span><span class="challenge-footer">6 关 <b>开始 →</b></span></button>
<button v-for="c in visible" :key="c.id" class="challenge-card" @click="play(c)"><span class="challenge-meta">{{c.category}} · {{c.level}}</span><strong>{{c.title}}</strong><span>{{c.description}}</span><span class="challenge-footer">{{Object.hasOwn(best,c.id)?'最高 '+best[c.id]+'/'+c.questions.length:c.questions.length+' 题'}} <b>开始 →</b></span></button>
</div></template>
<section v-else class="panel challenge-play">
<template v-if="finished"><p class="eyebrow">CHALLENGE COMPLETE</p><h2>{{active.title}} · 本轮完成</h2><div class="result-score">{{score}}<small> / {{active.questions.length}}</small></div><p>最高记录 {{best[active.id]}} / {{active.questions.length}}；可以继续复练。</p><div class="row"><button @click="play(active)">再挑战一次</button><button class="quiet" @click="back">其他挑战</button></div></template>
<template v-else-if="question"><div class="section-title"><h2>{{active.title}}</h2><span>{{index+1}} / {{active.questions.length}}</span></div><ProgressRoot class="bar" :model-value="index" :max="active.questions.length"><ProgressIndicator as="i" :style="{width:(index/active.questions.length*100)+'%'}"/></ProgressRoot><h3 class="challenge-question">{{question.prompt}}</h3><button v-if="question.audio" class="quiet" @click="speak">播放音频</button><p v-if="speechError" class="sub">{{speechError}}</p><div class="challenge-options"><button v-for="(option,i) in question.options" :key="i" :disabled="selected!==null" :class="{correct:selected!==null&&i===question.answer,wrong:selected===i&&i!==question.answer}" @click="choose(i)">{{option}}</button></div><div v-if="selected!==null" class="challenge-feedback" role="status"><strong>{{selected===question.answer?'回答正确':'参考答案：'+question.options[question.answer]}}</strong><p>{{question.explain}}</p><p v-if="question.audio" class="sub">{{question.audio}}</p><button @click="next">{{index+1===active.questions.length?'查看成绩':'下一关'}}</button></div></template>
</section></main>
</template>
<style scoped>
.challenge-page{align-self:flex-start;min-width:0}.challenge-intro{display:flex;justify-content:space-between;align-items:center;gap:16px}.challenge-total{display:flex;flex-direction:column;align-items:flex-end;white-space:nowrap}.challenge-total strong{font-size:25px}.challenge-grid{display:grid;grid-template-columns:repeat(auto-fit,minmax(210px,1fr));gap:12px}.challenge-filters{margin-bottom:16px}.challenge-filters button.chosen{background:#5268d8;color:#fff}.challenge-card{display:flex;flex-direction:column;align-items:flex-start;gap:9px;padding:18px;text-align:left;background:#fff;border:1px solid #e3e7ee;color:#25334a;font-weight:400;min-height:150px;transition:border-color .15s,transform .15s}.challenge-card:hover{border-color:#8593ef;transform:translateY(-2px)}.challenge-card strong{font-size:18px}.challenge-card>span{font-size:13px;color:#59677a;line-height:1.5}.challenge-card .challenge-meta{font-size:11px;color:#5268d8;font-weight:650}.challenge-footer{display:flex;justify-content:space-between;width:100%;margin-top:auto}.challenge-footer b{color:#5268d8}.challenge-play{max-width:800px}.challenge-question{font-size:22px;line-height:1.5;margin:25px 0 16px}.challenge-options{display:grid;gap:10px;margin:14px 0}.challenge-options button{background:#fff;border:1px solid #dce1ea;color:#27344a;text-align:left;font-weight:500;padding:14px}.challenge-options button:disabled{opacity:1;cursor:default}.challenge-options button.correct{border-color:#28856e;background:#e7f6ef;color:#17664d}.challenge-options button.wrong{border-color:#c45a4f;background:#fff0ee;color:#a12d28}.challenge-feedback{border-top:1px solid #e9edf3;padding-top:16px}.result-score{font-size:48px;font-weight:700;margin:20px 0}.result-score small{font-size:24px;color:#59677a}@media(max-width:500px){.challenge-grid{grid-template-columns:1fr}.challenge-intro{align-items:flex-start;flex-direction:column}.challenge-total{align-items:flex-start}}
</style>
