<script setup lang="ts">
type Skill='vocabulary'|'reading'|'grammar';
export type Diagnostic={level:string;skills:{skill:Skill;total:number;assessed:number;correct:number;missed:number}[];tasks:{skill:Skill;unitId:string;title:string;zh:string;reason:'retry'|'transfer'|'new';detail:string}[];notice:string};
defineProps<{report:Diagnostic;disabled:boolean}>();
const emit=defineEmits<{open:[id:string]}>();
const labels:Record<Skill,string>={vocabulary:'词汇搭配',reading:'阅读理解',grammar:'语境语法'};
const reasons={retry:'错题回练',transfer:'新语境复现',new:'首次检验'};
</script>
<template>
<section class="diagnostic">
 <small>LEARNING EVIDENCE · {{report.level}}</small>
 <h3>联合学习诊断</h3>
 <div class="skill-grid"><article v-for="s in report.skills" :key="s.skill">
  <strong>{{labels[s.skill]}}</strong>
  <p>{{s.total?s.assessed+' / '+s.total+' 已检验':'暂无题目'}}</p>
  <progress v-if="s.total" :value="s.assessed" :max="s.total" :aria-label="labels[s.skill]+' 已检验题数'"/>
  <p>{{s.assessed?s.correct+' / '+s.assessed+' 最近答对':'待首次检验'}}</p>
  <small v-if="s.assessed">{{s.missed}} 题待回练</small>
 </article></div>
 <h4>下一步学习任务</h4>
 <p v-if="!report.tasks.length" class="sub">当前已收录题目最近均答对，可继续自主复习。</p>
 <article v-for="t in report.tasks" :key="t.skill" class="task">
  <div><small>{{labels[t.skill]}} · {{reasons[t.reason]}}</small><strong lang="en">{{t.title}}</strong><p>{{t.zh}}</p><p class="sub">{{t.detail}}</p></div>
  <button class="quiet" :disabled="disabled" @click="emit('open',t.unitId)">进入课程</button>
 </article>
 <p class="sub">{{report.notice}}</p>
</section>
</template>
<style scoped>
.diagnostic{border:1px solid var(--line,#aebacf66);border-radius:12px;padding:16px;margin:12px 0}.skill-grid{display:grid;grid-template-columns:repeat(auto-fit,minmax(140px,1fr));gap:10px;margin:12px 0}.skill-grid article,.task{border:1px solid var(--line,#aebacf66);border-radius:9px;padding:12px}.skill-grid p,.task p{margin:6px 0}.skill-grid progress{width:100%}.task{display:flex;flex-wrap:wrap;align-items:center;justify-content:space-between;gap:8px;margin:8px 0}.task div{flex:1;min-width:150px}.task strong{display:block;margin-top:5px}
</style>
