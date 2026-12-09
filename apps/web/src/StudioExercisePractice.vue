<script setup lang="ts">
import {computed,onMounted,ref} from 'vue';
import {api} from './vocabulary-state';
defineEmits<{back:[]}>();
type Entry={id:string;title:string;level:string;version:number;publishedAt:string};
type Detail={id:string;title:string;level:string;version:number;questions:{prompt:string;options:string[]}[]};
type Result={correct:number;total:number;results:{correct:boolean;answer:number;explanation:string}[]};
const entries=ref<Entry[]>([]),detail=ref<Detail|null>(null),result=ref<Result|null>(null),answers=ref<Record<number,number>>({}),level=ref(''),busy=ref(false),error=ref(''),loaded=ref(false);
const visible=computed(()=>entries.value.filter(e=>!level.value||e.level===level.value));
const complete=computed(()=>!!detail.value&&detail.value.questions.every((_,i)=>answers.value[i]!==undefined));
async function run(fn:()=>Promise<void>){if(busy.value)return;busy.value=true;error.value='';try{await fn()}catch(e){error.value=e instanceof Error?e.message:'练习请求失败'}finally{busy.value=false}}
function load(){void run(async()=>{entries.value=await api<Entry[]>('/studio-exercises');loaded.value=true})}
onMounted(load);
function open(id:string){void run(async()=>{detail.value=await api<Detail>('/studio-exercises/'+encodeURIComponent(id));answers.value={};result.value=null})}
function submit(){if(!detail.value||!complete.value||result.value)return;const d=detail.value;void run(async()=>{result.value=await api<Result>('/studio-exercises/'+encodeURIComponent(d.id)+'/grade',{method:'POST',body:JSON.stringify({answers:d.questions.map((_,i)=>answers.value[i])})})})}
function retry(){answers.value={};result.value=null}
function back(){if(busy.value)return;if(!result.value&&Object.keys(answers.value).length&&!window.confirm('放弃本轮未提交答案？'))return;detail.value=null;retry()}
</script>
<template>
<section class="panel studio-exercises">
 <div class="section-title"><div><h2>自制专项练习</h2><p class="sub">内容管理台人工确认发布的练习 · 每轮固定版本 · 成绩仅用于本轮反馈。</p></div><button type="button" class="quiet" :disabled="busy" @click="detail?back():$emit('back')">{{detail?'返回题库':'返回练习中心'}}</button></div>
 <p v-if="error" role="alert">{{error}}</p><p v-if="busy" class="sub" role="status">正在处理…</p>
 <template v-if="!detail"><div class="row"><label>等级<select v-model="level"><option value="">全部等级</option><option v-for="l in ['A1','A2','B1','B2','C1','C2']" :key="l">{{l}}</option></select></label><button type="button" class="quiet" :disabled="busy" @click="load">刷新题库</button></div><p v-if="loaded&&!visible.length" class="sub">当前没有匹配的已发布练习。</p><button v-for="entry in visible" :key="entry.id" type="button" class="quiet exercise-entry" :disabled="busy" @click="open(entry.id)"><strong>{{entry.title}}</strong><span class="sub">{{entry.level}} · V{{entry.version}}</span></button></template>
 <template v-else><h3>{{detail.title}} · {{detail.level}} · V{{detail.version}}</h3><article v-for="(q,i) in detail.questions" :key="i"><h4>{{i+1}}. {{q.prompt}}</h4><label v-for="(option,j) in q.options" :key="j" class="answer-option"><input v-model="answers[i]" type="radio" :name="'studio-exercise-'+i" :value="j" :disabled="busy||!!result">{{option}}</label><p v-if="result" class="sub">{{result.results[i].correct?'正确':'答错'}} · 正确答案：{{q.options[result.results[i].answer]}} · {{result.results[i].explanation}}</p></article><button v-if="!result" type="button" :disabled="busy||!complete" @click="submit">提交答案</button><template v-else><p role="status">答对 {{result.correct}} / {{result.total}}</p><button type="button" class="quiet" @click="retry">重新练习</button></template></template>
</section>
</template>
<style scoped>
.studio-exercises .exercise-entry{display:grid;gap:5px;text-align:left;width:100%;padding:12px;margin:6px 0;white-space:normal}.studio-exercises article{border-top:1px solid #8884;padding:12px 0}.answer-option{display:flex;align-items:center;gap:8px;margin:8px 0}.answer-option input{width:auto;flex:none}
</style>
