<script setup lang="ts">
import {computed,ref,onMounted} from 'vue';
import {reviewStudioCandidate} from './studio-candidate';
import type {CreationLevel} from './studio-library';
import {chatRequestId} from './chat-compose';
import {api} from './vocabulary-state';
import type {ReadingAttemptInput} from './studio-reading-attempt-rules';
const props=defineProps<{documentId:string;level:CreationLevel;candidate:unknown;readingStats:()=>Pick<ReadingAttemptInput,'activeSeconds'|'lookupClicks'>}>();
const emit=defineEmits<{busy:[value:boolean];resetTimer:[];beginQuiz:[]}>();
const report=computed(()=>reviewStudioCandidate(JSON.stringify(props.candidate),'reading',props.level));
type Result={id:string;createdAt:string;correct:number;total:number;mainIdea:string;activeSeconds:number|null;lookupClicks:number|null;wordCount:number;wpm:number|null;results:{correct:boolean;answer:number;explanation:string}[]};
type History={count:number;best:number|null;correct:number;total:number;activeSeconds:number|null;lookupClicks:number|null;recent:Omit<Result,'results'|'mainIdea'>[]};
const answers=ref<Record<number,number>>({}),result=ref<Result|null>(null),pending=ref<ReadingAttemptInput|null>(null),busy=ref(false),error=ref(''),history=ref<History|null>(null),historyError=ref('');
const complete=computed(()=>!!report.value.candidate&&report.value.candidate.questions.every((_,i)=>answers.value[i]!==undefined));
function allowLeave(){return !busy.value&&(!!result.value||!Object.keys(answers.value).length||window.confirm('放弃未提交或待重试的答案？已保存成绩仍会保留。'))}
function hasUnsaved(){return busy.value||!result.value&&Object.keys(answers.value).length>0}
function hasResult(){return !!result.value}
defineExpose({allowLeave,hasUnsaved,hasResult});
const path=()=>'/reading/'+encodeURIComponent(props.documentId)+'/studio-attempts';
async function loadHistory(){historyError.value='';try{history.value=await api<History>(path())}catch(e){historyError.value=e instanceof Error?e.message:'历史读取失败'}}
onMounted(()=>void loadHistory());
async function submit(){
 const candidate=report.value.candidate;if(busy.value||!candidate||!complete.value||result.value)return;
 if(!pending.value)pending.value={id:chatRequestId(),answers:candidate.questions.map((_,i)=>answers.value[i]),...props.readingStats()};
 busy.value=true;emit('busy',true);error.value='';
 try{result.value=await api<Result>(path(),{method:'POST',body:JSON.stringify(pending.value)});pending.value=null;await loadHistory()}
 catch(e){error.value=e instanceof Error?e.message:'提交失败，请重试保存'}finally{busy.value=false;emit('busy',false)}
}
function retry(){if(busy.value)return;answers.value={};result.value=null;pending.value=null;error.value='';emit('resetTimer')}
function time(seconds:number|null){return seconds===null?'未计时':Math.floor(seconds/60)+'分'+seconds%60+'秒'}
</script>
<template>
<section v-if="report.candidate" class="panel studio-reading-practice">
 <h2>阅读理解 · {{level}}</h2><p class="sub">文章版本绑定 · 服务端判分 · 成绩保存至数据库。建议阅读前使用正文上方的计时工具，进入答题前结束计时。</p>
 <details><summary>目标词汇</summary><p v-for="v in report.candidate.vocabulary" :key="v.text"><strong>{{v.text}}</strong> · {{v.meaning}}</p></details>
 <article v-for="(q,i) in report.candidate.questions" :key="i"><h3>{{i+1}}. {{q.prompt}}</h3><label v-for="(option,j) in q.options" :key="j" class="answer-option"><input v-model="answers[i]" type="radio" :name="'studio-q-'+i" :value="j" :disabled="busy||!!pending||!!result" @change="emit('beginQuiz')">{{option}}</label><p v-if="result" class="sub">{{result.results[i].correct?'正确':'答错'}} · 正确答案：{{q.options[result.results[i].answer]}} · {{result.results[i].explanation}}</p></article>
 <button v-if="!result" type="button" :disabled="busy||!complete" @click="submit">{{pending?'重试保存答案':'提交答案'}}</button>
 <p v-if="error" class="error" role="alert">{{error}}</p><p v-if="pending&&!busy" class="sub">答案和计时快照已锁定，重试使用同一标识。</p>
 <template v-if="result"><p role="status">正确 {{result.correct}} / {{result.total}} · {{Math.round(100*result.correct/result.total)}}%</p><p class="sub">计时 {{time(result.activeSeconds)}} · 全文估算速度 {{result.wpm??'—'}} 词/分钟 · 查词点击 {{result.lookupClicks??'—'}}</p><p>主旨：{{result.mainIdea}}</p><button type="button" class="quiet" :disabled="busy" @click="retry">重新练习</button></template>
 <details v-if="history"><summary>本篇历史 · {{history.count}} 次<span v-if="history.best!==null"> · 最高 {{history.best}} / {{report.candidate.questions.length}}</span></summary><p class="sub">累计理解题正确率 {{history.total?Math.round(100*history.correct/history.total):'—'}}% · 计时累计 {{time(history.activeSeconds)}} · 查词点击 {{history.lookupClicks??'—'}}</p><p v-for="r in history.recent" :key="r.id" class="sub">{{new Date(r.createdAt).toLocaleString('zh-CN')}} · {{r.correct}}/{{r.total}} · {{time(r.activeSeconds)}} · {{r.wpm??'—'}} 词/分钟 · 查词 {{r.lookupClicks??'—'}}</p></details><p v-if="historyError" class="sub">{{historyError}} <button type="button" class="quiet" :disabled="busy" @click="loadHistory">重新读取</button></p>
 <p class="sub">计时与查词点击来自本轮页面操作，全文词数/计时仅为估算速度；未计时的答题不会产生速度或查词数据。</p>
</section>
</template>
<style scoped>.studio-reading-practice article{border-top:1px solid #9994;padding:12px 0}.answer-option{display:flex;gap:8px;align-items:center;margin:8px 0}.answer-option input{width:auto;flex:none}</style>
