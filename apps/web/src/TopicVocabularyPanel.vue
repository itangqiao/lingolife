<script setup lang="ts">
import { computed,onMounted,onUnmounted,ref,watch } from 'vue';
import type { StoryLevel } from './story-dashboard';
type Item={id:string;phrase:string;meaning:string;example:string;translation:string;question:string;options:string[]};
type Unit={id:string;title:string;zh:string;items:Item[];prompt:string};
type Catalog={units:{id:string;title:string;zh:string;size:number;attempts:number;latest:{correct:number;total:number;selfAssessment:string;createdAt:string}|null;missed:{id:string;phrase:string;meaning:string}[]}[];completed:number;total:number;attempts:number;correct:number;questions:number;notice:string};
type Result={id:string;correct:number;total:number;expression:string;selfAssessment:string;reference:string;items:(Item&{correct:number;selected:number;explanation:string})[]};
const props=defineProps<{level:StoryLevel}>();
const catalog=ref<Catalog|null>(null),unit=ref<Unit|null>(null),result=ref<Result|null>(null),stage=ref<'learn'|'practice'|'result'>('learn'),answers=ref<(number|null)[]>([]),expression=ref(''),assessment=ref(''),busy=ref(false),pending=ref(false),error=ref(''),requestId=ref(''),showMissed=ref(false);
const ready=computed(()=>answers.value.every(a=>a!==null)&&!!expression.value.trim()&&!!assessment.value);
let epoch=0;
async function request<T>(path='',body?:unknown):Promise<T>{const r=await fetch('/api/story/topics'+path+'?level='+props.level,body===undefined?{}:{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify(body)});const d=await r.json();if(!r.ok)throw Error(Array.isArray(d.message)?d.message.join('；'):d.message||'请求失败');return d}
function reset(){unit.value=null;result.value=null;stage.value='learn';answers.value=[];expression.value='';assessment.value='';pending.value=false;requestId.value=''}
async function load(){const e=++epoch;busy.value=true;error.value='';try{const c=await request<Catalog>();if(e===epoch)catalog.value=c}catch(err){if(e===epoch)error.value=err instanceof Error?err.message:'读取失败'}finally{if(e===epoch)busy.value=false}}
async function open(id:string){if(busy.value)return;const e=++epoch;busy.value=true;error.value='';reset();try{const u=await request<Unit>('/'+encodeURIComponent(id));if(e===epoch){unit.value=u;answers.value=u.items.map(()=>null);requestId.value=crypto.randomUUID()}}catch(err){if(e===epoch)error.value=err instanceof Error?err.message:'读取失败'}finally{if(e===epoch)busy.value=false}}
function allowLeave(){if(busy.value)return false;return !unit.value||stage.value!=='practice'||(!pending.value&&!answers.value.some(a=>a!==null)&&!expression.value.trim())||window.confirm('离开练习？未提交内容将丢失，已保存成绩会保留。')}
async function back(){if(!allowLeave())return;reset();await load()}
async function submit(){if(busy.value||!unit.value||!ready.value||result.value)return;const e=epoch;busy.value=true;pending.value=true;error.value='';try{const r=await request<Result>('/'+encodeURIComponent(unit.value.id),{id:requestId.value,answers:answers.value,expression:expression.value,selfAssessment:assessment.value});if(e===epoch){result.value=r;stage.value='result';pending.value=false}}catch(err){if(e===epoch)error.value=(err instanceof Error?err.message:'保存失败')+'。请重试同一答案。'}finally{if(e===epoch)busy.value=false}}
watch(()=>props.level,()=>{reset();catalog.value=null;void load()});onMounted(()=>void load());onUnmounted(()=>{epoch++});defineExpose({allowLeave});
</script>
<template>
<section class="panel topic-vocabulary">
<header class="topic-head"><div><small>COLLOCATIONS & CONTEXT · {{level}}</small><h2>主题词汇课程</h2><p class="sub">学习自然搭配，辨析易混表达，再完成跨情境输出。</p></div><button class="quiet" :disabled="busy" @click="unit?back():load()">{{unit?'返回目录':'刷新'}}</button></header>
<p v-if="error" role="alert" class="sub">{{error}}</p>
<template v-if="!unit&&catalog">
<div class="topic-grid"><article><small>已练单元</small><h3>{{catalog.completed}} / {{catalog.total}}</h3></article><article><small>真实练习次数</small><h3>{{catalog.attempts}}</h3></article><article><small>累计正确 / 总题</small><h3>{{catalog.correct}} / {{catalog.questions}}</h3></article></div>
<p class="sub">{{catalog.notice}}</p><label><input type="checkbox" v-model="showMissed"> 仅显示最近有错题的单元</label>
<div class="topic-grid"><article v-for="u in catalog.units.filter(u=>!showMissed||u.missed.length)" :key="u.id"><h3 lang="en">{{u.title}}</h3><p>{{u.zh}} · {{u.size}} 项搭配</p><p class="sub">{{u.latest?'最近 '+u.latest.correct+' / '+u.latest.total:'尚未练习'}}</p><details v-if="u.missed.length"><summary>最近错题 {{u.missed.length}} 项</summary><p v-for="m in u.missed" :key="m.id">{{m.phrase}} · {{m.meaning}}</p></details><button :disabled="busy" @click="open(u.id)">{{u.latest?'再次练习':'开始学习'}}</button></article></div>
<p v-if="showMissed&&!catalog.units.some(u=>u.missed.length)" class="sub">最近没有错题。</p>
</template>
<template v-else-if="unit">
<h3 lang="en">{{unit.title}}</h3><p>{{unit.zh}} · {{stage==='learn'?'1 学习':stage==='practice'?'2 练习与表达':'3 复盘'}}</p>
<div v-if="stage==='learn'"><article v-for="i in unit.items" :key="i.id" class="topic-card"><h3 lang="en">{{i.phrase}}</h3><p>{{i.meaning}}</p><p lang="en">{{i.example}}</p><p class="sub">{{i.translation}}</p></article><button @click="stage='practice'">合上词卡，开始练习</button></div>
<div v-else-if="stage==='practice'">
<article v-for="(i,n) in unit.items" :key="i.id" class="topic-card"><h3 lang="en">{{n+1}}. {{i.question}}</h3><button v-for="(o,j) in i.options" :key="j" class="quiet topic-option" :class="{selected:answers[n]===j}" :aria-pressed="answers[n]===j" :disabled="pending||busy" @click="answers[n]=j" lang="en">{{o}}</button></article>
<article class="topic-card"><h3>跨情境表达</h3><p lang="en">{{unit.prompt}}</p><textarea v-model="expression" rows="4" maxlength="2000" :disabled="pending||busy" placeholder="Write your own answer in English…"/><label>本次表达自评 <select v-model="assessment" :disabled="pending||busy"><option value="">请选择</option><option value="independent">独立完成</option><option value="assisted">参考提示后完成</option><option value="uncertain">不确定，需要复习</option></select></label></article><button :disabled="busy||!ready" @click="submit">{{pending?'重试同一答案':'提交练习'}}</button>
</div>
<div v-else-if="result"><h3>本次搭配答对 {{result.correct}} / {{result.total}}</h3><article v-for="i in result.items" :key="i.id" class="topic-card"><strong>{{i.selected===i.correct?'答对':'待复习'}} · {{i.phrase}}</strong><p>正确选项：{{i.options[i.correct]}}</p><p v-if="i.selected!==i.correct">你的答案：{{i.options[i.selected]}}</p><p>{{i.explanation}}</p><p lang="en">{{i.example}}</p><p class="sub">{{i.translation}}</p></article><article class="topic-card"><h3>表达参考</h3><p class="sub">你的回答（已保存）</p><p lang="en">{{result.expression}}</p><p class="sub">参考表达 · 可采用其他合理答案</p><p lang="en">{{result.reference}}</p><p class="sub">表达采用自评；此处没有自动语法或能力评分。</p></article><button @click="open(unit.id)">重新练习</button> <button class="quiet" @click="back">返回目录</button></div>
</template>
<p v-else-if="busy" class="sub">读取主题课程…</p>
</section>
</template>
<style scoped>
.topic-head{display:flex;justify-content:space-between;align-items:center;flex-wrap:wrap;gap:10px}.topic-grid{display:grid;grid-template-columns:repeat(auto-fit,minmax(180px,1fr));gap:12px;margin:12px 0}.topic-grid article,.topic-card{border:1px solid #99999940;border-radius:10px;padding:14px;margin:8px 0}.topic-card p{line-height:1.7}.topic-option{display:block;width:100%;text-align:left;margin:7px 0;white-space:normal}.selected{outline:2px solid #6276c7;outline-offset:-2px}.topic-card textarea{width:100%;box-sizing:border-box;margin:8px 0}.topic-card label{display:block;margin:8px 0}
</style>
