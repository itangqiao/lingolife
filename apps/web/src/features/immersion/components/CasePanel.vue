<script setup lang="ts">
import { computed, ref, watch } from 'vue';
import RouteBreadcrumbs from '../../../layouts/RouteBreadcrumbs.vue';
type Level = 'A2' | 'B1' | 'B2' | 'C1';
type Case = { title:string; briefing:string; evidence:{title:string;text:string}[]; question:string; options:string[]; answer:number; explanation:string; hint:string; prompt:string; model:string };
const cases:Record<Level,Case> = {
 A2:{title:'The missing bag · 消失的背包',briefing:'Mia cannot find her blue bag. Read three messages and find out where it is.',evidence:[
 {title:'01 · Mia’s message',text:'I left the café at nine. I had my blue bag with me.'},
 {title:'02 · Bus driver',text:'I found a blue bag on the bus. There was a book called English Today inside.'},
 {title:'03 · Mia’s friend',text:'Mia bought a book called English Today yesterday. She took bus 12 this morning.'}],
 question:'Where should Mia look first?',options:['At the café','On bus 12 / at its lost property office','At the bookshop'],answer:1,explanation:'Mia 离开咖啡馆时带着包；司机发现的蓝色包内有她昨天买的书。两条线索共同指向公交车失物招领处。',hint:'left ... with me 带着……离开；inside 在里面；lost property 失物招领。',prompt:'Tell Mia where to look, and give one reason.',model:'You should ask the bus driver. He found a blue bag with your book inside.'},
 B1:{title:'The changed booking · 被改动的预约',briefing:'A hotel guest arrives on Friday, but the front desk expects her on Saturday. Find out what happened.',evidence:[
 {title:'01 · Original confirmation',text:'Your room is booked for Friday, 18 December. Check-in begins at 3 p.m.'},
 {title:'02 · Guest’s email',text:'Could I check in later on Friday? My flight has been delayed, so I expect to arrive after 10 p.m.'},
 {title:'03 · Reception log',text:'I changed the arrival date to Saturday after reading the guest’s email. I assumed that arriving after 10 p.m. meant she would arrive the next day.'}],
 question:'What caused the booking problem?',options:['The guest asked to cancel the booking.','The hotel had no rooms available.','Reception confused a late arrival with a change of date.'],answer:2,explanation:'客人要求周五晚些入住；前台自行推断她会次日到达并修改日期。邮件没有提出改期要求。',hint:'check in 办理入住；be delayed 被延误；assume 推断、假定。',prompt:'Write a polite message to reception explaining the misunderstanding.',model:'The guest asked to check in later on Friday, so the arrival date should remain Friday. Could you restore the original booking, please?'},
 B2:{title:'The broken handover · 交接谜案',briefing:'A team missed its delivery deadline. Review the written evidence and identify the process failure.',evidence:[
 {title:'01 · Project manager',text:'The deadline was Thursday at noon. I asked the design team to notify engineering once the final files were ready.'},
 {title:'02 · Design team',text:'We uploaded the final files on Wednesday evening, but the notification was sent to the archived project channel.'},
 {title:'03 · Engineering team',text:'We checked the active channel until Thursday morning. Since no confirmation appeared, we kept working on the previous version.'}],
 question:'Which explanation is best supported by the evidence?',options:['The final files were uploaded too late.','A notification sent to the wrong channel prevented a timely handover.','Engineering deliberately ignored a confirmed handover.'],answer:1,explanation:'设计文件按时上传，但通知发往已归档频道；工程团队在当前频道等候确认。证据支持沟通交接失效。',hint:'handover 交接；archived 已归档的；confirmation 确认；previous version 上一版本。',prompt:'Explain the root cause and propose one practical prevention measure.',model:'The handover failed because the notification went to an archived channel. The team should agree on a single active channel and require acknowledgement of each delivery.'},
 C1:{title:'The misleading metric · 指标背后的真相',briefing:'A subscription product reports impressive retention. Decide whether the conclusion is justified by the available evidence.',evidence:[
 {title:'01 · Management memo',text:'Our headline retention rate rose from 65% to 82%. Management attributes the improvement to the redesigned onboarding experience.'},
 {title:'02 · Analyst’s note',text:'This quarter, accounts that cancelled during their free trial were excluded from the retention calculation. They had been included in the previous quarter.'},
 {title:'03 · Experiment summary',text:'Among users eligible under both definitions, retention remained broadly unchanged. The onboarding redesign was rolled out alongside several pricing changes.'}],
 question:'What can reasonably be concluded?',options:['The redesign caused a 17-point improvement.','The pricing changes definitely reduced retention.','The headline comparison is affected by a definition change; the redesign’s causal effect remains uncertain.'],answer:2,explanation:'两个季度的指标口径不同；可比用户的留存率基本不变，价格变动也会影响因果归因。因此当前证据不足以确认改版的独立效果。',hint:'attribute A to B 将 A 归因于 B；eligible 符合条件的；causal effect 因果效应；broadly unchanged 大致不变。',prompt:'Write a concise assessment and recommend a more reliable evaluation method.',model:'The reported increase is confounded by a change in the retention definition. A comparison using consistent cohorts, ideally within a controlled experiment, would provide stronger evidence of the redesign’s impact.'}
};
const emit=defineEmits<{back:[]}>();
const levels:Level[]=['A2','B1','B2','C1'];
const level=ref<Level>('A2'), opened=ref<number[]>([]), choice=ref<number|null>(null), hint=ref(false), draft=ref(''), reveal=ref(false), storageError=ref('');
const recordKey='lingolife-case-files-v1';
function load():Partial<Record<Level,{solved:boolean;draft:string}>>{try{const raw:unknown=JSON.parse(localStorage.getItem(recordKey)||'{}');if(!raw||typeof raw!=='object')return {};const result:Partial<Record<Level,{solved:boolean;draft:string}>>={};for(const l of levels){const v=(raw as Record<string,unknown>)[l];if(v&&typeof v==='object'){const r=v as Record<string,unknown>;if(typeof r.solved==='boolean'&&typeof r.draft==='string')result[l]={solved:r.solved,draft:r.draft.slice(0,2000)}}}return result}catch{return {}}}
const history=ref(load()), current=computed(()=>cases[level.value]), solvedCount=computed(()=>levels.filter(l=>history.value[l]?.solved).length);
function hasUnsavedWork(){return opened.value.length>0||choice.value!==null}
function allowLeave(){return !hasUnsavedWork()||window.confirm('离开当前调查？英文报告草稿会保留；证据查看和本轮选择进度将重置。')}
defineExpose({allowLeave,hasUnsavedWork});
function reset(l:Level){if(l!==level.value&&!allowLeave())return;level.value=l;opened.value=[];choice.value=null;hint.value=false;reveal.value=false;draft.value=history.value[l]?.draft||''}
reset(level.value);
function selectEvidence(i:number){if(!opened.value.includes(i))opened.value=[...opened.value,i]}
function persist(){try{localStorage.setItem(recordKey,JSON.stringify(history.value));storageError.value=''}catch{storageError.value='浏览器存储不可用，本次记录可能无法在刷新后恢复。'}}
function answer(i:number){if(choice.value!==null||opened.value.length!==current.value.evidence.length)return;choice.value=i;history.value={...history.value,[level.value]:{solved:!!history.value[level.value]?.solved||i===current.value.answer,draft:draft.value}};persist()}
watch(draft,(value)=>{if(value=== (history.value[level.value]?.draft||''))return;history.value={...history.value,[level.value]:{solved:!!history.value[level.value]?.solved,draft:value.slice(0,2000)}};persist()});
</script>
<template>
<main class="case-page">
<header><div><p class="eyebrow">ENGLISH CASE FILES</p><h1>英语调查局</h1><p>阅读证据、发现矛盾、用英语说明你的判断。</p><RouteBreadcrumbs include-current/></div><button class="quiet" @click="emit('back')">返回挑战中心</button></header>
<section class="panel case-overview"><div><h2>选择调查难度</h2><p class="sub">四个独立案件 · 本机已正确解决 {{solvedCount}} / 4</p></div><div class="row" role="group" aria-label="调查难度"><button v-for="l in levels" :key="l" class="quiet level" :class="{chosen:level===l}" :aria-pressed="level===l" @click="reset(l)">{{l}}{{history[l]?.solved?' ✓':''}}</button></div></section>
<p v-if="storageError" class="notice error" role="alert">{{storageError}}</p>
<section class="panel case-brief"><p class="eyebrow">CASE / {{level}}</p><h2>{{current.title}}</h2><p lang="en">{{current.briefing}}</p><p class="sub">查看全部三份证据后，提交你的判断。可以随时查看词汇提示。</p></section>
<section class="panel"><div class="section-title"><h2>证据档案</h2><span>{{opened.length}} / {{current.evidence.length}} 已查看</span></div>
<div class="evidence-grid"><article v-for="(e,i) in current.evidence" :key="level+i" class="evidence"><button class="quiet evidence-toggle" :aria-expanded="opened.includes(i)" @click="selectEvidence(i)">{{e.title}} <span>{{opened.includes(i)?'已查看':'打开 →'}}</span></button><p v-if="opened.includes(i)" lang="en">{{e.text}}</p></article></div>
<button class="quiet" :aria-expanded="hint" @click="hint=!hint">{{hint?'收起':'查看'}}词汇提示</button><p v-if="hint" class="sub">{{current.hint}}</p></section>
<section class="panel"><h2>提交调查结论</h2><h3 lang="en">{{current.question}}</h3><p v-if="opened.length!==current.evidence.length" class="sub">请先查看所有证据。</p><div class="options"><button v-for="(opt,i) in current.options" :key="i" :disabled="opened.length!==current.evidence.length||choice!==null" :class="{correct:choice!==null&&i===current.answer,wrong:choice===i&&choice!==current.answer}" @click="answer(i)" lang="en">{{opt}}</button></div>
<div v-if="choice!==null" role="status" class="feedback"><strong>{{choice===current.answer?'结论成立':'参考结论已标出'}}</strong><p>{{current.explanation}}</p></div></section>
<section v-if="choice!==null" class="panel"><h2>写一份英文调查报告</h2><p lang="en">{{current.prompt}}</p><textarea v-model="draft" rows="4" maxlength="2000" aria-label="英文调查报告" placeholder="Write your explanation here…"></textarea><p class="sub">{{draft.length}} / 2000 · 草稿保存在当前浏览器。表达质量由你对照范例自评。</p><div class="row"><button :disabled="!draft.trim()" @click="reveal=!reveal">{{reveal?'收起范例':'对照参考表达'}}</button><button class="quiet" @click="reset(level)">重新调查</button></div><div v-if="reveal" class="feedback"><p lang="en">{{current.model}}</p><p class="sub">自查：我是否说明了结论、引用了证据，并用自己的话进行了表达？</p></div></section>
</main>
</template>
<style scoped>
.case-page{align-self:flex-start;min-width:0}.case-overview{display:flex;align-items:center;justify-content:space-between;flex-wrap:wrap;gap:16px}.case-overview .row{flex-wrap:wrap}.level.chosen{background:#5268d8;color:#fff}.case-brief{border-left:4px solid #5268d8}.case-page [lang=en]{line-height:1.75;overflow-wrap:anywhere}.evidence-grid{display:grid;gap:10px;margin:14px 0}.evidence{border:1px solid #e1e5ed;border-radius:10px;padding:12px;background:#fafbfe}.evidence-toggle{display:flex;justify-content:space-between;align-items:center;gap:12px;width:100%;text-align:left}.evidence-toggle span{font-size:12px;white-space:nowrap}.evidence p{margin:12px 4px 2px}.options{display:grid;gap:10px;margin-top:14px}.options button{text-align:left;white-space:normal;background:#fff;color:#27344a;border:1px solid #dce1ea}.options button.correct{border-color:#28856e;background:#e7f6ef;color:#17664d;opacity:1}.options button.wrong{border-color:#c45a4f;background:#fff0ee;color:#a12d28;opacity:1}.feedback{border-top:1px solid #e1e5ed;margin-top:16px;padding-top:14px}.case-page textarea{width:100%;resize:vertical}.case-page header{flex-wrap:wrap;gap:12px}@media(max-width:500px){.case-overview{align-items:flex-start;flex-direction:column}}
</style>
