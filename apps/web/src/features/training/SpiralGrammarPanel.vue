<script setup lang="ts">
import LoadingSkeleton from '../../shared/components/LoadingSkeleton.vue';
import { computed,ref,watch,onUnmounted } from 'vue';
type Question={index:number;prompt:string;options:string[];attempts:number;latest:{correct:boolean;createdAt:string}|null};
type Lesson={unitId:string;level:string;title:string;quote:string;note:string;questions:Question[];summary:{total:number;assessed:number;missed:number;correct:number}};
type Result={id:string;question:number;selected:number;correct:boolean;correctIndex:number;explanation:string};
const props=defineProps<{unitId:string;level:string}>();
const available=computed(()=>/^(a1|a2|b1|b2|c1|c2):spiral-cafe:0[1-6]:v1$/.test(props.unitId));
const lesson=ref<Lesson|null>(null),feedback=ref<Result|null>(null),pending=ref<{id:string;question:number;selected:number}|null>(null),busy=ref(false),loading=ref(false),error=ref('');
const endpoint=computed(()=>'/api/story/topics/'+encodeURIComponent(props.unitId)+'/grammar?level='+encodeURIComponent(props.level));
let epoch=0;
async function load(){
 const e=++epoch;lesson.value=null;feedback.value=null;pending.value=null;error.value='';busy.value=false;loading.value=false;
 if(!available.value)return;
 loading.value=true;
 try{const r=await fetch(endpoint.value);if(!r.ok)throw Error('读取语法微课失败');const d=await r.json() as Lesson;if(e===epoch)lesson.value=d}
 catch(err){if(e===epoch)error.value=err instanceof Error?err.message:'读取失败'}
 finally{if(e===epoch)loading.value=false}
}
watch(()=>[props.unitId,props.level],()=>void load(),{immediate:true});onUnmounted(()=>epoch++);
const ordered=computed(()=>[...(lesson.value?.questions??[])].sort((a,b)=>rank(a)-rank(b)||a.index-b.index));
function rank(q:Question){return q.latest?.correct===false?0:!q.latest?1:2}
async function choose(question:number,selected:number){
 if(busy.value||!lesson.value||feedback.value)return;
 if(!pending.value)pending.value={id:crypto.randomUUID(),question,selected};
 if(pending.value.question!==question||pending.value.selected!==selected)return;
 const e=epoch,request=pending.value;
 busy.value=true;error.value='';
 try{
  const response=await fetch(endpoint.value,{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify(request)});
  if(!response.ok)throw Error('保存失败，请重试同一答案');
  const result=await response.json() as Result;
  if(e!==epoch)return;
  feedback.value=result;pending.value=null;
  const q=lesson.value?.questions.find(q=>q.index===result.question);
  if(q&&lesson.value){q.attempts++;q.latest={correct:result.correct,createdAt:new Date().toISOString()};const qs=lesson.value.questions;lesson.value.summary={total:qs.length,assessed:qs.filter(x=>x.latest).length,missed:qs.filter(x=>x.latest?.correct===false).length,correct:qs.filter(x=>x.latest?.correct===true).length}}
 }catch(err){if(e===epoch)error.value=err instanceof Error?err.message:'保存失败'}
 finally{if(e===epoch)busy.value=false}
}
function allowLeave(){return !busy.value&&(!pending.value||window.confirm('离开语法练习？未确认的提交可能已保存。'))}
defineExpose({allowLeave,hasUnsavedWork:()=>busy.value||!!pending.value});
</script>
<template>
<section v-if="available" class="grammar-panel">
 <small>GRAMMAR IN CONTEXT · {{level}}</small>
 <LoadingSkeleton v-if="loading&&!lesson" layout="lines" label="读取语法微课" /><p v-if="error" role="alert">{{error}}</p>
 <button v-if="!lesson&&!loading" class="quiet" @click="load">重新读取</button>
 <template v-if="lesson">
 <h3>{{lesson.title}}</h3><blockquote lang="en">{{lesson.quote}}</blockquote><p>{{lesson.note}}</p>
 <p class="sub">已检验 {{lesson.summary.assessed}} / {{lesson.summary.total}} · 最近正确 {{lesson.summary.correct}} · 待回练 {{lesson.summary.missed}}</p>
 <details><summary>语法迁移练习 · 错题优先</summary>
  <article v-for="q in ordered" :key="q.index" class="grammar-question">
   <small>{{q.latest?.correct===false?'待回练':q.latest?'最近答对':'首次检验'}} · {{q.attempts}} 次</small>
   <p><strong lang="en">{{q.prompt}}</strong></p>
   <button v-for="(option,j) in q.options" :key="j" class="quiet grammar-option" :aria-pressed="feedback?.question===q.index&&feedback.selected===j" :disabled="busy||!!feedback||(!!pending&&(pending.question!==q.index||pending.selected!==j))" @click="choose(q.index,j)">{{option}}</button>
   <div v-if="feedback?.question===q.index" role="status"><strong>{{feedback.correct?'答对，已保存':'需要复习，已保存'}}</strong><p>正确选项：{{q.options[feedback.correctIndex]}}</p><p>{{feedback.explanation}}</p><button class="quiet" @click="feedback=null">继续练习</button></div>
   <button v-if="pending?.question===q.index&&!busy" class="quiet" @click="choose(pending.question,pending.selected)">重试同一答案</button>
  </article>
 </details>
 <p class="sub">语法记录独立保存，最近正确表示本题答对；阅读成绩、词汇掌握度和 FSRS 保持独立。</p>
 </template>
</section>
</template>
<style scoped>
.grammar-panel{border:1px solid var(--line,#aebacf66);padding:14px;border-radius:12px;margin:14px 0}.grammar-panel blockquote{border-left:3px solid #8292bd;padding:8px 12px;margin:12px 0;line-height:1.7}.grammar-panel p{line-height:1.6}.grammar-question{border-top:1px solid var(--line,#aebacf66);padding:12px 0}.grammar-option{display:block;width:100%;margin:6px 0;text-align:left;white-space:normal}.grammar-option[aria-pressed=true]{outline:2px solid #6276c7;outline-offset:-2px}
</style>
