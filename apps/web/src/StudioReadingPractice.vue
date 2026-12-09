<script setup lang="ts">
import {computed,ref} from 'vue';
import {reviewStudioCandidate} from './studio-candidate';
import type {CreationLevel} from './studio-library';
const props=defineProps<{level:CreationLevel;candidate:unknown}>();
const report=computed(()=>reviewStudioCandidate(JSON.stringify(props.candidate),'reading',props.level));
const answers=ref<Record<number,number>>({}),submitted=ref(false);
const complete=computed(()=>!!report.value.candidate&&report.value.candidate.questions.every((_,i)=>answers.value[i]!==undefined));
const score=computed(()=>report.value.candidate?.questions.filter((q,i)=>answers.value[i]===q.answer).length||0);
function retry(){answers.value={};submitted.value=false}
</script>
<template>
<section v-if="report.candidate" class="panel studio-reading-practice">
 <h2>阅读理解 · {{level}}</h2><p class="sub">人工审核发布的 AI 原创阅读候选 · 本次作答仅保留于当前页面。</p>
 <details><summary>目标词汇</summary><p v-for="v in report.candidate.vocabulary" :key="v.text"><strong>{{v.text}}</strong> · {{v.meaning}}</p></details>
 <article v-for="(q,i) in report.candidate.questions" :key="i"><h3>{{i+1}}. {{q.prompt}}</h3><label v-for="(option,j) in q.options" :key="j" class="answer-option"><input v-model="answers[i]" type="radio" :name="'studio-q-'+i" :value="j" :disabled="submitted">{{option}}</label><p v-if="submitted" class="sub">正确答案：{{q.options[q.answer]}} · {{q.explanation}}</p></article>
 <button v-if="!submitted" type="button" :disabled="!complete" @click="submitted=true">提交答案</button><template v-else><p role="status">正确 {{score}} / {{report.candidate.questions.length}} · 主旨：{{report.candidate.mainIdea}}</p><button type="button" class="quiet" @click="retry">重新练习</button></template>
</section>
</template>
<style scoped>
.studio-reading-practice article{border-top:1px solid #9994;padding:12px 0}.answer-option{display:flex;gap:8px;align-items:center;margin:8px 0}.answer-option input{width:auto;flex:none}
</style>
