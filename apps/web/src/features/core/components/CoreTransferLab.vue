<script setup lang="ts">
import { computed,onMounted,onUnmounted,ref,watch } from 'vue';
import type { StoryLevel } from '../../story/model/story-dashboard';
type Question={id:string;domain:string;sentence:string;options:string[]};
type Catalog={questions:Question[];summary:{total:number;attempted:number;correct:number;missed:number;attempts:number};notice:string};
type Result={id:string;questionId:string;selected:number;correct:boolean;answer:string;phrase:string;meaning:string;headword:string;sources:string[];translation:string;why:string;relation?:{related:string;meaning:string;example:string;translation:string}};
const props=withDefaults(defineProps<{level:StoryLevel;mode?:'transfer'|'relations'}>(),{mode:'transfer'});
const emit=defineEmits<{saved:[]}>();
const catalog=ref<Catalog|null>(null),queue=ref<Question[]>([]),index=ref(0),result=ref<Result|null>(null),selected=ref<number|null>(null),requestId=ref(''),busy=ref(false),error=ref(''),active=ref(false),pending=ref(false),correctCount=ref(0);
const current=computed(()=>queue.value[index.value]);
const sourceLabels:Record<string,string>={'liu-2025':'刘晓艳 2025','tang-2025':'词汇的逻辑 2025','red-2025':'红宝书 2025','ielts-core':'7天雅思高频','ielts-reading':'雅思阅读考点词真经','ielts-duck':'鸭圈雅思核心词'};
let epoch=0;
async function api<T>(body?:unknown){
 const r=await fetch('/api/story/topics/'+(props.mode==='relations'?'relations/practice':'transfer')+'?level='+props.level,body===undefined?{}:{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify(body)});
 const d=await r.json();if(!r.ok)throw Error(Array.isArray(d.message)?d.message.join('；'):d.message||'请求失败');return d as T;
}
async function load(start=false){
 const e=++epoch;busy.value=true;error.value='';
 try{const data=await api<Catalog>();if(e!==epoch)return;catalog.value=data;if(start){queue.value=data.questions;index.value=0;correctCount.value=0;active.value=true;prepare()}}
 catch(err){if(e===epoch)error.value=err instanceof Error?err.message:'读取失败'}finally{if(e===epoch)busy.value=false}
}
function prepare(){pending.value=false;result.value=null;selected.value=null;requestId.value=crypto.randomUUID();error.value=''}
async function answer(){
 if(!current.value||selected.value===null||busy.value||result.value)return;
 const e=epoch;busy.value=true;pending.value=true;error.value='';
 try{const data=await api<Result>({id:requestId.value,questionId:current.value.id,selected:selected.value});if(e!==epoch)return;result.value=data;pending.value=false;if(data.correct)correctCount.value++;emit('saved')}
 catch(err){if(e===epoch)error.value=(err instanceof Error?err.message:'保存失败')+'。请重试同一答案。'}finally{if(e===epoch)busy.value=false}
}
function next(){if(!result.value)return;index.value++;prepare();if(!current.value)void load()}
function allowLeave(){return !busy.value&&(!active.value||!current.value||result.value!==null||selected.value===null||window.confirm('离开迁移练习？已提交答案将保留。'))}
function stop(){if(!allowLeave())return;active.value=false;queue.value=[];prepare();void load()}
watch(()=>[props.level,props.mode],()=>{active.value=false;queue.value=[];catalog.value=null;prepare();void load()});onMounted(()=>void load());onUnmounted(()=>epoch++);
defineExpose({allowLeave,hasUnsavedWork:()=>busy.value||!!(active.value&&current.value&&result.value===null&&selected.value!==null)});
</script>
<template>
<section class="transfer-lab">
<header class="transfer-head"><div><small>{{mode==='relations'?'RELATION LAB':'TRANSFER LAB'}} · {{level}}</small><h3>{{mode==='relations'?'关联辨析练习':'词汇迁移实验室'}}</h3><p class="sub">{{mode==='relations'?'辨析近义表达、派生与语法。':'同一表达，换一个场景。'}} 每轮最多四题。</p></div><button v-if="active" class="quiet" :disabled="busy" @click="stop">返回实验室</button></header>
<p v-if="error" role="alert" class="sub">{{error}}</p>
<template v-if="!active&&catalog">
<div class="transfer-stats"><div><small>已练场景</small><strong>{{catalog.summary.attempted}} / {{catalog.summary.total}}</strong></div><div><small>最近答对</small><strong>{{catalog.summary.correct}}</strong></div><div><small>最近错题</small><strong>{{catalog.summary.missed}}</strong></div></div>
<p class="sub">{{catalog.notice}}</p><button :disabled="busy||!catalog.questions.length" @click="load(true)">开始推荐练习</button>
</template>
<template v-else-if="active&&current">
<p class="sub">第 {{index+1}} / {{queue.length}} 题 · {{current.domain}}</p>
<h3 lang="en">{{current.sentence}}</h3>
<button v-for="(option,i) in current.options" :key="i" class="quiet transfer-option" :class="{selected:selected===i}" :aria-pressed="selected===i" :disabled="busy||pending||!!result" @click="selected=i">{{option}}</button>
<button v-if="!result" :disabled="busy||selected===null" @click="answer">{{pending?'重试同一答案':'提交答案'}}</button>
<article v-else class="transfer-feedback" role="status">
<strong>{{result.correct?'答对':'待回练'}} · {{result.answer}}</strong><template v-if="result.relation"><p>{{result.relation.related}} · {{result.relation.meaning}}</p><p lang="en">{{result.relation.example}}</p><p>{{result.relation.translation}}</p></template><p v-else>{{result.translation}}</p><p>{{result.why}}</p><p class="sub">{{result.headword}} · {{result.meaning}}</p>
<p v-if="result.relation" class="sub">下方来源对应原核心词头 {{result.headword}}</p><div class="transfer-tags"><span>雅思</span><span>考研</span><span v-for="s in result.sources" :key="s">{{sourceLabels[s]||s}}</span></div>
<button @click="next">{{index+1===queue.length?'查看结果':'下一题'}}</button>
</article>
</template>
<template v-else-if="active"><h3>本轮完成 · {{correctCount}} / {{queue.length}}</h3><p class="sub">实际提交的选择题成绩已保存。</p><button :disabled="busy" @click="load(true)">下一轮推荐</button></template>
<p v-else-if="busy" class="sub">读取迁移题库…</p>
</section>
</template>
<style scoped>
.transfer-lab{border:1px solid #aebacf66;border-radius:12px;padding:16px;margin:16px 0}.transfer-head{display:flex;justify-content:space-between;align-items:start;gap:12px;flex-wrap:wrap}.transfer-stats{display:grid;grid-template-columns:repeat(auto-fit,minmax(120px,1fr));gap:8px;margin:12px 0}.transfer-stats div{border:1px solid #aebacf66;border-radius:8px;padding:10px}.transfer-stats strong{display:block;font-size:20px;margin-top:6px}.transfer-option{display:block;width:100%;text-align:left;white-space:normal;margin:8px 0}.transfer-option.selected{outline:2px solid #6276c7}.transfer-feedback{border:1px solid #aebacf66;border-radius:8px;padding:12px;margin:12px 0}.transfer-tags{display:flex;flex-wrap:wrap;gap:4px;margin:10px 0}.transfer-tags span{font-size:11px;border:1px solid #aebacf88;border-radius:4px;padding:2px 5px}
</style>
