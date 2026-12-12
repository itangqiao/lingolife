<script setup lang="ts">
import {computed,ref,watch} from 'vue';
import {reviewStudioCandidate,type Candidate} from '../../model/studio-candidate';
import type {CreationLevel} from '../../catalog/model/studio-library';
import {blankExerciseQuestion,removeExerciseOption,moveExerciseQuestion} from '../model/studio-exercise-edit';
const props=defineProps<{raw:string;level:CreationLevel;disabled:boolean}>();
const emit=defineEmits<{updateRaw:[raw:string];dirty:[value:boolean]}>();
const source=computed(()=>reviewStudioCandidate(props.raw,'exercise',props.level).candidate);
const form=ref<Candidate|null>(null),active=ref(0);
const fingerprint=computed(()=>form.value?JSON.stringify(form.value):'');
const checked=computed(()=>reviewStudioCandidate(fingerprint.value,'exercise',props.level));
const dirty=computed(()=>!!form.value&&fingerprint.value!==JSON.stringify(source.value));
const question=computed(()=>form.value?.questions[active.value]);
function reset(){form.value=source.value?JSON.parse(JSON.stringify(source.value)):null;active.value=0}
watch(()=>[props.raw,props.level],reset,{immediate:true});
watch(dirty,value=>emit('dirty',value),{immediate:true,flush:'sync'});
function initialize(){if(props.disabled||!window.confirm('创建空白题组？原始模型回复保留。'))return;form.value={format:1,mode:'exercise',level:props.level,title:'',questions:[blankExerciseQuestion(),blankExerciseQuestion()]};active.value=0}
function add(){if(props.disabled||!form.value||form.value.questions.length>=30)return;form.value.questions.push(blankExerciseQuestion());active.value=form.value.questions.length-1}
function remove(){if(props.disabled||!form.value||form.value.questions.length<=2||!window.confirm('移除当前题目？尚未影响已发布版本。'))return;form.value.questions.splice(active.value,1);active.value=Math.min(active.value,form.value.questions.length-1)}
function move(delta:number){if(props.disabled||!form.value)return;const to=active.value+delta;if(to<0||to>=form.value.questions.length)return;form.value.questions=moveExerciseQuestion(form.value.questions,active.value,to);active.value=to}
function removeOption(index:number){if(props.disabled||!form.value||!question.value)return;form.value.questions[active.value]=removeExerciseOption(question.value,index)}
function apply(){if(props.disabled||!dirty.value||!checked.value.candidate)return;emit('updateRaw',JSON.stringify(checked.value.candidate))}
</script>
<template>
<section class="exercise-editor" aria-label="结构化训练题组编辑">
 <h3>结构化训练题组</h3><p class="sub">分题编辑，检查选项和答案；应用后保存候选修订，再建立数据库草稿并发布。</p>
 <template v-if="form">
  <label>题组名称<input v-model="form.title" maxlength="120" :disabled="disabled"></label>
  <div class="editor-layout">
   <div class="question-list"><button v-for="(q,i) in form.questions" :key="i" type="button" class="quiet" :class="{active:i===active}" :aria-current="i===active?'true':undefined" @click="active=i"><span>{{i+1}}.</span> {{q.prompt||'待编辑题目'}}</button><button type="button" class="quiet" :disabled="disabled||form.questions.length>=30" @click="add">+ 新增题目</button></div>
   <div v-if="question" class="question-edit"><div class="row"><strong>第 {{active+1}} / {{form.questions.length}} 题</strong><button class="quiet" type="button" :disabled="disabled||active===0" @click="move(-1)">上移</button><button class="quiet" type="button" :disabled="disabled||active===form.questions.length-1" @click="move(1)">下移</button><button class="quiet" type="button" :disabled="disabled||form.questions.length<=2" @click="remove">移除</button></div>
   <label>题干<textarea v-model="question.prompt" rows="3" maxlength="1000" :disabled="disabled"></textarea></label>
   <div v-for="(_,i) in question.options" :key="i" class="option-row"><input type="radio" name="studio-exercise-editor-answer" :aria-label="'设为正确答案 '+(i+1)" :value="i" v-model.number="question.answer" :disabled="disabled"><input v-model="question.options[i]" :aria-label="'选项 '+(i+1)" maxlength="500" :disabled="disabled"><button class="quiet" type="button" :disabled="disabled||question.options.length<=2" @click="removeOption(i)">移除</button></div>
   <p v-if="question.answer<0" class="sub">请选择正确答案。</p><button class="quiet" type="button" :disabled="disabled||question.options.length>=5" @click="question.options.push('')">添加选项</button>
   <label>答案解析<textarea v-model="question.explanation" rows="3" maxlength="2000" :disabled="disabled"></textarea></label></div>
  </div>
  <p class="sub">{{form.questions.length}} 题 · {{level}} · {{fingerprint.length}} / 12000 字符</p>
  <p v-for="issue in checked.issues" :key="issue" class="sub">{{issue}}</p>
  <div class="row"><button type="button" :disabled="disabled||!dirty||!checked.candidate" @click="apply">应用字段到候选正文</button><button v-if="dirty" type="button" class="quiet" :disabled="disabled" @click="reset">放弃字段修改</button></div>
 </template>
 <template v-else><p class="sub">当前候选未通过 JSON 结构检查，可修订原文或建立空白题组。</p><button type="button" class="quiet" :disabled="disabled" @click="initialize">创建空白题组</button></template>
</section>
</template>
<style scoped>
.exercise-editor{border:1px solid #8884;padding:12px;border-radius:8px;margin:12px 0}.editor-layout{display:grid;grid-template-columns:minmax(130px,1fr) minmax(0,3fr);gap:12px}.question-list{max-height:420px;overflow:auto;display:flex;flex-direction:column;gap:4px}.question-list button{text-align:left;white-space:normal;overflow-wrap:anywhere}.question-list .active{border:1px solid #5268d8}.question-edit{min-width:0}.option-row{display:flex;align-items:center;gap:8px;margin:8px 0}.option-row input[type=radio]{width:auto!important;flex:none}.option-row input:not([type=radio]){flex:1;min-width:0}.exercise-editor .row{flex-wrap:wrap}.exercise-editor textarea{width:100%;box-sizing:border-box}@media(max-width:680px){.editor-layout{grid-template-columns:1fr}.question-list{max-height:170px}}
</style>
