<script setup lang="ts">
import {computed,ref,watch} from 'vue';
import {reviewStudioCandidate,type CandidateMode} from '../model/studio-candidate';
import type {CreationLevel} from '../catalog/model/studio-library';
const props=defineProps<{raw:string;mode:CandidateMode;level:CreationLevel;saved:boolean;disabled:boolean}>();
const result=computed(()=>reviewStudioCandidate(props.raw,props.mode,props.level));
const confirmed=ref(false);
watch(()=>[props.raw,props.mode,props.level],()=>confirmed.value=false);
function exportCandidate(){
 if(props.disabled||!props.saved||!confirmed.value||!result.value.candidate)return;
 const data={format:'lingolife-reviewed-candidate-v1',review:'manual-confirmation',candidate:result.value.candidate};
 const url=URL.createObjectURL(new Blob([JSON.stringify(data,null,2)],{type:'application/json'}));
 const link=document.createElement('a');link.href=url;link.download='lingolife-'+props.mode+'-candidate.json';document.body.appendChild(link);
 try{link.click()}finally{link.remove();window.setTimeout(()=>URL.revokeObjectURL(url),1000)}
}
</script>
<template>
 <section class="candidate-review" aria-label="候选结构审核">
  <h3>结构化候选审核</h3>
  <p class="sub">解析当前候选正文。结构检查通过后，可核对语言质量、等级、答案及原文依据，并导出待交接内容。原始创作回复保持不变。</p>
  <template v-if="result.candidate">
   <div class="row"><strong>{{result.candidate.title}}</strong><span class="sub">{{level}} · {{result.candidate.questions.length}} 题</span></div>
   <div v-if="result.candidate.paragraphs" class="candidate-passage"><h4>阅读正文</h4><p v-for="(p,i) in result.candidate.paragraphs" :key="i" lang="en">{{p}}</p><h4>主旨</h4><p>{{result.candidate.mainIdea}}</p><h4>目标词汇</h4><p v-for="(v,i) in result.candidate.vocabulary" :key="i"><strong>{{v.text}}</strong> · {{v.meaning}}</p></div>
   <article v-for="(q,i) in result.candidate.questions" :key="i" class="candidate-question">
    <strong>{{i+1}}. {{q.prompt}}</strong><div v-for="(option,j) in q.options" :key="j" :class="{correct:j===q.answer}">{{j+1}}. {{option}} <span v-if="j===q.answer"> · 正确答案</span></div><p class="sub">{{q.explanation}}</p>
   </article>
   <label class="review-check"><input v-model="confirmed" type="checkbox" :disabled="disabled"> 我已核对内容、难度、正确答案和解析，同意导出为待交接候选。</label>
   <button type="button" :disabled="disabled||!saved||!confirmed" @click="exportCandidate">导出已核对候选 JSON</button>
   <p v-if="!saved" class="sub">请先保存候选修订，再导出。</p>
   <p class="sub">本操作只导出候选文件；未建立正式题库或发布学习内容。人工确认仅用于本次导出。</p>
  </template>
  <template v-else><p class="sub" role="status">结构检查未通过，请在上方候选正文中修订。</p><ul><li v-for="issue in result.issues" :key="issue">{{issue}}</li></ul></template>
 </section>
</template>
<style scoped>
.candidate-review{border:1px solid #8884;border-radius:8px;padding:12px;margin-top:12px;overflow-wrap:anywhere}.candidate-review h3{margin-top:0}.candidate-question{border-top:1px solid #8884;padding:10px 0;display:grid;gap:6px}.candidate-question .correct{font-weight:600;color:#218262}.candidate-passage p{line-height:1.7}.review-check{display:flex!important;align-items:center;gap:8px}.review-check input{width:auto!important;flex:none}.candidate-review .row{flex-wrap:wrap}
</style>
