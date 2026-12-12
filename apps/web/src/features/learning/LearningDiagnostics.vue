<script setup lang="ts">
import {computed,ref,watch,onUnmounted} from 'vue';
const props=defineProps<{level:string;disabled:boolean}>();
const emit=defineEmits<{open:[unitId:string]}>();
type Report={level:string;evidence:{vocabulary:{assessed:number;total:number;attempts:number;correct:number;questions:number;available:number};reading:{assessed:number;correct:number;missed:number;total:number};grammar:{assessed:number;correct:number;missed:number;lessons:number;total:number}};readingSkills:{focus:string;label:string;total:number;assessed:number;correct:number;missed:number}[];grammar:{unitId:string;title:string;assessed:number;total:number;missed:number;correct:number}[];vocabulary:{unitId:string;title:string;attempts:number;latest:{correct:number;total:number}|null;missed:string[]}[];recommendations:{type:string;unitId:string;title:string;reason:string;count:number;kind:'retry'|'transfer'|'new';focuses?:string[]}[];notice:string};
const report=ref<Report|null>(null),loading=ref(false),error=ref('');
let epoch=0;
onUnmounted(()=>epoch++);
const endpoint=computed(()=>'/api/story/topics/diagnostics?level='+encodeURIComponent(props.level));
async function refresh(){const e=++epoch;report.value=null;loading.value=true;error.value='';try{const r=await fetch(endpoint.value);const d=await r.json();if(!r.ok)throw Error(d.message||'读取诊断失败');if(e===epoch)report.value=d}catch(err){if(e===epoch)error.value=err instanceof Error?err.message:'读取失败'}finally{if(e===epoch)loading.value=false}}
watch(()=>props.level,()=>void refresh(),{immediate:true});
defineExpose({refresh});
</script>
<template>
<section class="diagnostics">
 <header><div><small>LEARNING EVIDENCE · {{level}}</small><h3>学习证据与薄弱点</h3></div><button class="quiet" :disabled="loading" @click="refresh">{{loading?'更新中':'刷新诊断'}}</button></header>
 <p v-if="error" role="alert">{{error}}</p>
 <template v-if="report">
 <div class="metrics">
  <article><small>词汇搭配</small><strong>{{report.evidence.vocabulary.questions?report.evidence.vocabulary.correct+' / '+report.evidence.vocabulary.questions:'待检验'}}</strong><p>{{report.evidence.vocabulary.assessed}} / {{report.evidence.vocabulary.total}} 单元有记录</p></article>
  <article><small>阅读理解</small><strong>{{report.evidence.reading.assessed?report.evidence.reading.correct+' / '+report.evidence.reading.assessed:'待检验'}}</strong><p>{{report.evidence.reading.assessed}} / {{report.evidence.reading.total}} 已检验 · {{report.evidence.reading.missed}} 道最近错题</p></article>
  <article><small>语法练习</small><strong>{{report.evidence.grammar.assessed?report.evidence.grammar.correct+' / '+report.evidence.grammar.assessed:'待检验'}}</strong><p>{{report.evidence.grammar.assessed}} / {{report.evidence.grammar.total}} 已检验 · {{report.evidence.grammar.missed}} 道最近错题</p></article>
 </div>
 <h4>本轮学习建议</h4>
 <p v-if="!report.recommendations.length" class="sub">当前已收录练习均有最近正确记录，可回到课程目录复盘。</p>
 <article v-for="(item,i) in report.recommendations" :key="item.type+item.unitId+i" class="recommendation">
  <small>{{item.type==='vocabulary'?'词汇搭配':item.type==='grammar'?'语法':'阅读技能'}} · {{item.kind==='new'?'待检验':item.kind==='transfer'?'相关错题':'待回练'}} {{item.count}} 项</small>
  <strong>{{item.title}}</strong><p>{{item.reason}}</p>
  <p v-if="item.focuses?.length">技能：{{item.focuses.join("、")}}</p><button class="quiet" :disabled="disabled||loading" @click="emit('open',item.unitId)">进入课程</button>
 </article>
 <details><summary>查看各项证据</summary>
  <h4>阅读技能</h4><p v-for="s in report.readingSkills" :key="s.focus">{{s.label}}：最近答对 {{s.correct}}，待回练 {{s.missed}}，已检验 {{s.assessed}}</p>
  <h4>语法课程</h4><p v-for="g in report.grammar" :key="g.unitId">{{g.title}}：{{g.correct}} / {{g.assessed}}，待回练 {{g.missed}}</p>
 </details>
 <p class="sub">{{report.notice}}</p>
 </template>
</section>
</template>
<style scoped>
.diagnostics{border:1px solid var(--line,#aebacf66);border-radius:12px;padding:14px;margin:14px 0}.diagnostics header{display:flex;justify-content:space-between;align-items:center;gap:12px}.diagnostics h3{margin:5px 0 12px}.metrics{display:grid;grid-template-columns:repeat(auto-fit,minmax(130px,1fr));gap:8px}.metrics article,.recommendation{border:1px solid var(--line,#aebacf66);border-radius:9px;padding:10px}.metrics strong{display:block;font-size:1.25rem;margin:6px 0}.metrics p,.recommendation p{margin:5px 0;font-size:.88rem}.recommendation{margin:8px 0}.recommendation strong{display:block;margin:5px 0}.diagnostics h4{margin:14px 0 8px}.diagnostics p{line-height:1.5}
</style>
