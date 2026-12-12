<script setup lang="ts">
import { computed,onMounted,onUnmounted,ref,watch } from 'vue';
import type { TopicLevel } from '../../story/model/story-dashboard';
import ReadingSentenceCapture from './ReadingSentenceCapture.vue';
type Item={id:string;phrase:string;meaning:string};
type Unit={id:string;items:Item[];series?:{reading:{en:string;zh:string}[]}};
type Capture={id:string;surface:string;meaning:string;context:string;paragraph:number;unitId:string;word:{text:string;meaning:string;mastery:string;reviewSchedule:{dueAt:string|null}|null}};
type Saved={bankName:string;created:boolean;meaning:string;reviewReady:boolean;dueAt:string|null;contextMeaning:string;notice:string};
const props=defineProps<{level:TopicLevel;unit:Unit}>();
const emit=defineEmits<{saved:[]}>();
const paragraph=ref(1),surface=ref(''),meaning=ref(''),query=ref(''),busy=ref(false),error=ref(''),message=ref(''),items=ref<Capture[]>([]),total=ref(0);
const current=computed(()=>props.unit.series?.reading[paragraph.value-1]);
const normalize=(s:string)=>s.normalize('NFKC').replace(/[’‘]/g,"'").toLowerCase().trim();
const tokens=computed(()=>[...new Set((current.value?.en.match(/[A-Za-z]+(?:['’-][A-Za-z]+)*/g)||[]).map(normalize))]);
const candidates=computed(()=>[...new Set([...props.unit.items.filter(i=>{const parts=normalize(i.phrase).split(' '),all=(current.value?.en.match(/[A-Za-z]+(?:['’-][A-Za-z]+)*/g)||[]).map(normalize);return all.some((_,n)=>parts.every((p,j)=>all[n+j]===p))}).map(i=>normalize(i.phrase)),...tokens.value])].filter(t=>t.includes(query.value.trim().toLowerCase())));
let epoch=0;
function select(text:string){surface.value=text;meaning.value=props.unit.items.find(i=>normalize(i.phrase)===text)?.meaning||'';message.value='';error.value=''}
function chooseParagraph(n:number){paragraph.value=n;surface.value='';meaning.value='';query.value='';message.value=''}
async function load(){
 const e=epoch;try{const r=await fetch('/api/story/topics/captures?level='+props.level+'&unitId='+encodeURIComponent(props.unit.id));if(!r.ok)throw Error('读取收藏记录失败');const d=await r.json() as {items:Capture[];total:number};if(e===epoch){items.value=d.items;total.value=d.total}}catch(err){if(e===epoch)error.value=err instanceof Error?err.message:'读取失败'}
}
async function save(){
 if(busy.value||!surface.value)return;const e=epoch;busy.value=true;message.value='';error.value='';
 try{const r=await fetch('/api/story/topics/'+encodeURIComponent(props.unit.id)+'/capture?level='+props.level,{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({surface:surface.value,paragraph:paragraph.value,meaning:meaning.value})});const d=await r.json();if(!r.ok)throw Error(Array.isArray(d.message)?d.message.join('；'):d.message||'收藏失败');if(e!==epoch)return;const saved=d as Saved;message.value=(saved.created?'已收藏至 ':'已在词库 ')+saved.bankName+'。'+(saved.reviewReady?'已有释义，可在个人词库复习。':'待补释义，暂缓词义复习。');emit('saved');await load()}catch(err){if(e===epoch)error.value=err instanceof Error?err.message:'保存失败'}finally{if(e===epoch)busy.value=false}
}
watch(()=>[props.unit.id,props.level],()=>{epoch++;busy.value=false;items.value=[];total.value=0;chooseParagraph(1);void load()});onMounted(()=>void load());onUnmounted(()=>epoch++);
defineExpose({allowLeave:()=>!busy.value,hasUnsavedWork:()=>busy.value});
</script>
<template>
<section class="capture-panel">
<h3>阅读生词工作台</h3><p class="sub">从正文选择单词或已编写的搭配；可确认本处释义或留待补充。收藏保留原段落。</p>
<div class="capture-row"><label>正文段落 <select :value="paragraph" :disabled="busy" @change="chooseParagraph(Number(($event.target as HTMLSelectElement).value))"><option v-for="(_,i) in unit.series?.reading||[]" :key="i" :value="i+1">第 {{i+1}} 段</option></select></label><input v-model="query" placeholder="筛选本段词汇" aria-label="筛选本段词汇" :disabled="busy"></div>
<p lang="en" class="capture-context">{{current?.en}}</p>
<ReadingSentenceCapture v-if="current" :key="level+unit.id+paragraph" :text="current.en" :title="'主题阅读 · '+unit.id" :source="'LingoLife 主题阅读 '+level+' · '+unit.id+' · 第 '+paragraph+' 段'"/>
<div class="capture-tokens"><button v-for="t in candidates" :key="t" class="quiet" :class="{selected:t===surface}" :aria-pressed="t===surface" :disabled="busy" @click="select(t)">{{t}}</button></div>
<div v-if="surface" class="capture-form"><strong lang="en">{{surface}}</strong><label>本处释义 <textarea v-model="meaning" maxlength="2000" rows="2" :disabled="busy" placeholder="填写确认过的释义，也可留空待补充"/></label><button :disabled="busy" @click="save">{{meaning.trim()?'确认释义并收藏':'暂存待补释义'}}</button><p class="sub">已有词汇保留原释义、星级、例句及复习安排；本处释义另存为阅读语境。</p></div>
<p v-if="message" role="status">{{message}}</p><p v-if="error" role="alert">{{error}}</p>
<details v-if="total"><summary>本篇收藏记录 · {{total}} 条（最近200条）</summary><article v-for="item in items" :key="item.id" class="capture-history"><strong lang="en">{{item.surface}}</strong><p>{{item.meaning||'本处待补释义'}} · 第 {{item.paragraph}} 段</p><p class="sub">个人词卡：{{item.word.meaning||'待补释义'}}</p><p class="sub">{{item.word.meaning.trim()?(item.word.reviewSchedule?.dueAt?'已有复习安排':'可首次复习'):'词义复习暂缓'}}</p><details><summary>原文语境</summary><p lang="en">{{item.context}}</p></details></article></details>
</section>
</template>
<style scoped>
.capture-panel{border:1px solid #aebacf66;border-radius:10px;padding:14px;margin:12px 0}.capture-row,.capture-tokens{display:flex;flex-wrap:wrap;gap:7px;align-items:center}.capture-context{line-height:1.8}.capture-tokens button{padding:4px 8px}.capture-tokens .selected{outline:2px solid #6276c7}.capture-form{border:1px solid #aebacf66;padding:12px;border-radius:8px;margin:12px 0}.capture-form label{display:block;margin:8px 0}.capture-form textarea{width:100%;display:block;box-sizing:border-box}.capture-history{border-top:1px solid #aebacf66;padding:10px 0}.capture-history p{margin:5px 0}
</style>
