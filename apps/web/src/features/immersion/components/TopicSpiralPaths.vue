<script setup lang="ts">
import { ref,onMounted,onUnmounted } from 'vue';
import type { TopicLevel } from '../../story/model/story-dashboard';
type Stage={unitId:string;level:TopicLevel;episode:number;title:string;zh:string;words:number;expressions:string[];attempts:number;latest:{correct:number;total:number}|null};
type Path={id:string;title:string;stages:Stage[];completed:number;total:number;next:string|null};
const props=defineProps<{level:TopicLevel;disabled:boolean}>();
const emit=defineEmits<{open:[level:TopicLevel,unitId:string]}>();
const paths=ref<Path[]>([]),notice=ref(''),error=ref(''),busy=ref(false);
let epoch=0;
async function load(){const e=++epoch;busy.value=true;error.value='';try{const r=await fetch('/api/story/topics/paths');if(!r.ok)throw Error('读取跨等级路线失败');const d=await r.json() as {paths:Path[];notice:string};if(e===epoch){paths.value=d.paths;notice.value=d.notice}}catch(err){if(e===epoch)error.value=err instanceof Error?err.message:'读取失败'}finally{if(e===epoch)busy.value=false}}
onMounted(()=>void load());onUnmounted(()=>epoch++);
</script>
<template>
<section class="spiral-paths">
 <header class="spiral-head"><div><small>SPIRAL LEARNING · A1–C2</small><h3>跨等级故事路线</h3><p class="sub">跟随同一人物与主题，从生活交流逐步发展到复杂论证。</p></div><button class="quiet" :disabled="busy" @click="load">更新进度</button></header>
 <p v-if="error" role="alert">{{error}}</p>
 <article v-for="path in paths" :key="path.id">
  <div class="spiral-head"><h4>{{path.title}}</h4><span>{{path.completed}} / {{path.total}} 已提交</span></div>
  <progress :value="path.completed" :max="path.total" aria-label="路线已提交阶段数"/>
  <div class="spiral-grid"><article v-for="s in path.stages" :key="s.unitId" :class="{current:s.level===props.level}" class="spiral-stage">
   <small>{{s.level}} · 第 {{s.episode}} 幕 · {{s.words}} 词</small><strong lang="en">{{s.title}}</strong><span>{{s.zh}}</span>
   <p class="sub">{{s.expressions.join(' · ')}}</p><small>{{s.latest?'最近 '+s.latest.correct+' / '+s.latest.total+' · '+s.attempts+' 次':'尚未提交'}}</small>
   <button class="quiet" :disabled="disabled||busy" @click="emit('open',s.level,s.unitId)">{{s.unitId===path.next?'继续路线':s.latest?'回顾':'进入课程'}}</button>
  </article></div>
 </article>
 <p class="sub">{{notice}}</p>
</section>
</template>
<style scoped>
.spiral-paths{border:1px solid #aebacf66;border-radius:12px;padding:14px;margin:12px 0}.spiral-head{display:flex;justify-content:space-between;align-items:start;gap:8px;flex-wrap:wrap}.spiral-paths progress{width:100%;margin:8px 0}.spiral-grid{display:grid;grid-template-columns:repeat(auto-fit,minmax(180px,1fr));gap:10px}.spiral-stage{display:flex;flex-direction:column;gap:7px;border:1px solid #aebacf66;border-radius:10px;padding:12px;overflow-wrap:anywhere}.spiral-stage.current{outline:2px solid #6276c7}.spiral-stage button{margin-top:auto}.spiral-stage p{line-height:1.55;margin:0}
</style>
