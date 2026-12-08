<script setup lang="ts">
import { computed,ref,watch } from 'vue';
import { grammarFor } from './spiral-grammar';
const props=defineProps<{unitId:string}>();
const lesson=computed(()=>grammarFor(props.unitId));
const answers=ref<(number|null)[]>([]);
function reset(){answers.value=lesson.value?.questions.map(()=>null)??[]}
watch(()=>props.unitId,reset,{immediate:true});
const score=computed(()=>lesson.value?.questions.filter((q,i)=>answers.value[i]===q.correct).length??0);
const complete=computed(()=>answers.value.length>0&&answers.value.every(a=>a!==null));
</script>
<template>
<section v-if="lesson" class="grammar-panel">
 <small>GRAMMAR IN CONTEXT · {{lesson.level}}</small>
 <h3>{{lesson.title}}</h3>
 <blockquote lang="en">{{lesson.quote}}</blockquote>
 <p>{{lesson.note}}</p>
 <details><summary>语法迁移练习 · {{lesson.questions.length}} 题</summary>
  <article v-for="(q,i) in lesson.questions" :key="i" class="grammar-question">
   <strong lang="en">{{q.prompt}}</strong>
   <button v-for="(option,j) in q.options" :key="j" class="quiet grammar-option" :aria-pressed="answers[i]===j" :disabled="answers[i]!==null" @click="answers[i]=j">{{option}}</button>
   <div v-if="answers[i]!==null" role="status"><strong>{{answers[i]===q.correct?'答对':'需要复习'}}</strong><p>正确选项：{{q.options[q.correct]}}</p><p>{{q.explanation}}</p></div>
  </article>
  <p v-if="complete" role="status">本轮自测 {{score}} / {{lesson.questions.length}}</p><button class="quiet" @click="reset">重新自测</button>
 </details>
 <p class="sub">语法自测仅在当前页面生效，暂未纳入保存的阅读成绩与掌握度。</p>
</section>
</template>
<style scoped>
.grammar-panel{border:1px solid var(--line,#aebacf66);padding:14px;border-radius:12px;margin:14px 0}.grammar-panel blockquote{border-left:3px solid #8292bd;padding:8px 12px;margin:12px 0;line-height:1.7}.grammar-panel p{line-height:1.6}.grammar-question{border-top:1px solid var(--line,#aebacf66);padding:12px 0}.grammar-option{display:block;width:100%;margin:6px 0;text-align:left;white-space:normal}.grammar-option[aria-pressed=true]{outline:2px solid #6276c7;outline-offset:-2px}
</style>
