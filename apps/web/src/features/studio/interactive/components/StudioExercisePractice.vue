<script setup lang="ts">
import {computed,onMounted,onBeforeUnmount,ref} from 'vue';
import {onBeforeRouteLeave} from 'vue-router';
import {usePracticeDraft} from '../composables/usePracticeDraft';
import { api } from '../../../../api/client';
import type { ExerciseRef } from '../../../training/model/exercise-resume';
const props = defineProps<{ resume?: ExerciseRef | null }>();
defineEmits<{back:[]}>();
type Entry={id:string;title:string;level:string;version:number;publishedAt:string};
type Detail={id:string;title:string;level:string;version:number;questions:{prompt:string;options:string[]}[]};
type Result={id:string;createdAt:string;correct:number;total:number;results:{correct:boolean;answer:number;explanation:string}[]};
const entries=ref<Entry[]>([]),detail=ref<Detail|null>(null),result=ref<Result|null>(null),level=ref(''),busy=ref(false),error=ref(''),loaded=ref(false);
type History={recent:{id:string;correct:number;total:number;createdAt:string}[];count:number;best:number|null};
const history=ref<History|null>(null),historyError=ref('');
function guard(){return !busy.value&&(!detail.value||!!result.value||!Object.keys(answers.value).length||saved.value||window.confirm('离开本轮未完成或待重试的答案？已入库的成绩会保留。'))}
onBeforeRouteLeave(guard);
function guardUnload(event:BeforeUnloadEvent){if(busy.value||detail.value&&!result.value&&!saved.value&&Object.keys(answers.value).length){event.preventDefault();event.returnValue=''}}
onMounted(()=>window.addEventListener('beforeunload',guardUnload));
onBeforeUnmount(()=>window.removeEventListener('beforeunload',guardUnload));
const visible=computed(()=>entries.value.filter(e=>!level.value||e.level===level.value));
const draft=usePracticeDraft();
const {answers,pending,note,saved}=draft;
const complete=computed(()=>!!detail.value&&detail.value.questions.every((_,i)=>answers.value[i]!==undefined));
async function run(fn:()=>Promise<void>){if(busy.value)return;busy.value=true;error.value='';try{await fn()}catch(e){error.value=e instanceof Error?e.message:'练习请求失败'}finally{busy.value=false}}
function load(){void run(async()=>{entries.value=await api<Entry[]>('/studio-exercises');loaded.value=true})}
onMounted(() => {
  if (props.resume) open(props.resume.id, props.resume.version);
  else load();
});
async function loadHistory(id:string){historyError.value='';try{history.value=await api<History>('/studio-exercises/'+encodeURIComponent(id)+'/attempts')}catch(e){historyError.value=e instanceof Error?e.message:'历史读取失败'}}
function open(id: string, expectedVersion?: number) {
  void run(async () => {
    const current = await api<Detail>('/studio-exercises/' + encodeURIComponent(id));
    if (current.id !== id || (expectedVersion !== undefined && current.version !== expectedVersion)) {
      throw Error('题组版本已变化，未载入原答案。请返回练习中心刷新。');
    }
    draft.restore({ kind: 'exercise', id, version: current.version, questions: current.questions });
    if (expectedVersion !== undefined && !saved.value) {
      draft.reset();
      throw Error('无法恢复本机草稿，请返回练习中心重新核对。');
    }
    detail.value = current;
    result.value = null;
    history.value = null;
    await loadHistory(id);
  });
}
function submit(){
 if(busy.value||!detail.value||!complete.value||result.value)return;
 const d=detail.value;
 void run(async()=>{
  const attempt=draft.prepare();if(!attempt)return;
  result.value=await api<Result>('/studio-exercises/'+encodeURIComponent(d.id)+'/attempts',{method:'POST',body:JSON.stringify(attempt)});
  draft.finish();
  await loadHistory(d.id);
 });
}
function discard(){
 if(!busy.value&&!result.value&&window.confirm('清除本轮未提交的本机答案？已保存的成绩不受影响。')&&draft.discard()){
  error.value='';
 }
}
function retry(){if(busy.value&&!detail.value)return;draft.reset();result.value=null}
function back(){if(!guard())return;detail.value=null;history.value=null;historyError.value='';retry();if(!loaded.value)load()}
</script>
<template>
<section class="panel studio-exercises">
 <div class="section-title"><div><h2>自制专项练习</h2><p class="sub">内容管理台人工确认发布的练习 · 每轮固定版本 · 答题成绩保存至数据库。</p></div><button type="button" class="quiet" :disabled="busy" @click="detail?back():$emit('back')">{{detail?'返回题库':'返回练习中心'}}</button></div>
 <p v-if="error" role="alert">{{error}}</p><p v-if="busy" class="sub" role="status">正在处理…</p>
 <p v-if="note" class="sub" role="status">{{note}} <button v-if="!busy&&!pending&&!result&&Object.keys(answers).length" type="button" class="quiet" @click="discard">清除本机草稿</button></p>
 <template v-if="!detail"><div class="row"><label>等级<select v-model="level"><option value="">全部等级</option><option v-for="l in ['A1','A2','B1','B2','C1','C2']" :key="l">{{l}}</option></select></label><button type="button" class="quiet" :disabled="busy" @click="load">刷新题库</button></div><p v-if="loaded&&!visible.length" class="sub">当前没有匹配的已发布练习。</p><button v-for="entry in visible" :key="entry.id" type="button" class="quiet exercise-entry" :disabled="busy" @click="open(entry.id)"><strong>{{entry.title}}</strong><span class="sub">{{entry.level}} · V{{entry.version}}</span></button></template>
 <template v-else><h3>{{detail.title}} · {{detail.level}} · V{{detail.version}}</h3><article v-for="(q,i) in detail.questions" :key="i"><h4>{{i+1}}. {{q.prompt}}</h4><label v-for="(option,j) in q.options" :key="j" class="answer-option"><input :checked="answers[i]===j" type="radio" :name="'studio-exercise-'+i" :value="j" @change="draft.choose(i,j)"  :disabled="busy||!!result||!!pending">{{option}}</label><p v-if="result" class="sub">{{result.results[i].correct?'正确':'答错'}} · 正确答案：{{q.options[result.results[i].answer]}} · {{result.results[i].explanation}}</p></article><button v-if="!result" type="button" :disabled="busy||!complete" @click="submit">{{pending?'重试保存答案':'提交答案'}}</button><template v-else><p role="status">答对 {{result.correct}} / {{result.total}}</p><button type="button" class="quiet"  :disabled="busy" @click="retry">重新练习</button></template><p v-if="pending&&!busy" class="sub">答案已锁定，重试将使用同一答题标识，防止重复记账。</p><details v-if="history"><summary>本版本练习记录 · {{history.count}} 次<span v-if="history.best!==null"> · 最高 {{history.best}} / {{detail.questions.length}}</span></summary><p v-for="item in history.recent" :key="item.id" class="sub">{{new Date(item.createdAt).toLocaleString('zh-CN')}} · {{item.correct}} / {{item.total}}</p></details><p v-if="historyError" class="sub">{{historyError}}</p></template>
</section>
</template>
<style scoped>
.studio-exercises .exercise-entry{display:grid;gap:5px;text-align:left;width:100%;padding:12px;margin:6px 0;white-space:normal}.studio-exercises article{border-top:1px solid #8884;padding:12px 0}.answer-option{display:flex;align-items:center;gap:8px;margin:8px 0}.answer-option input{width:auto;flex:none}
</style>
