<script setup lang="ts">
import { computed, ref, watch } from 'vue';
import RouteBreadcrumbs from './RouteBreadcrumbs.vue';
import {caseLevels as levels,caseFiles as cases,type CaseLevel as Level} from './case-content';
const emit=defineEmits<{back:[]}>();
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
