<script setup lang="ts">
import {computed,onMounted,onBeforeUnmount,ref} from 'vue';
import {createVocabularyGoal,readVocabularyGoal,goalProgress,vocabularyGoalKey,type VocabularyGoal} from '../model/vocabulary-goal';
const props=defineProps<{today:string;current:number;duration:number;shortfall:number;stale:boolean}>();
const goal=ref<VocabularyGoal|null>(null),error=ref(''),loaded=ref(false);
const progress=computed(()=>goal.value?goalProgress(goal.value,props.today,props.current):null);
function load(){
 try{
  const raw=localStorage.getItem(vocabularyGoalKey);
  goal.value=readVocabularyGoal(raw);
  error.value=raw!==null&&!goal.value?'本机目标记录无效，可手动重新设定。':'';
  loaded.value=true;
 }catch{error.value='无法读取本机目标记录。';loaded.value=false}
}
function storageChanged(event:StorageEvent){if(event.key===null||event.key===vocabularyGoalKey)load()}
function save(){
 if(props.stale||!loaded.value)return;
 const next=createVocabularyGoal(props.today,props.current,props.duration);
 if(!next)return;
 try{
  const raw=localStorage.getItem(vocabularyGoalKey);
  if(raw!==null&&!window.confirm('重新设定会替换原固定目标的起点和截止日，学习记录仍保留。继续？'))return;
  if(localStorage.getItem(vocabularyGoalKey)!==raw){load();error.value='目标已在其他标签页修改，请重新确认。';return}
  localStorage.setItem(vocabularyGoalKey,JSON.stringify(next));goal.value=next;error.value='';
 }catch{error.value='目标保存失败，原目标保持不变。'}
}
onMounted(()=>{load();window.addEventListener('storage',storageChanged)});
onBeforeUnmount(()=>window.removeEventListener('storage',storageChanged));
const label=computed(()=>({reached:'已达成',overdue:'已到截止日',initial:'起始观察期',behind:'进度偏差较大','slightly-behind':'略低于计划','on-track':'达到当前计划进度'}[progress.value?.status??'initial']));
</script>
<template>
 <section class="fixed-goal" aria-label="固定万词目标">
  <div class="row"><strong>固定目标追踪</strong><button v-if="current<10000" type="button" class="quiet" :disabled="stale||!loaded" @click="save">{{goal?'重新设定':'设为固定目标'}}</button></div>
  <p v-if="error" class="sub" role="alert">{{error}}</p>
  <p v-if="stale" class="sub">当前数据正在刷新或已过期，请刷新后核对进度。</p>
  <template v-if="goal&&progress&&!stale">
   <p class="sub">{{goal.startDate}} 起 · 截止 {{progress.deadline}} · 剩余 {{progress.left}} 天 · 起点 {{goal.startCount.toLocaleString()}} 词头</p>
   <div class="goal-values"><div><span>当前实际</span><strong>{{current.toLocaleString()}}</strong></div><div><span>今日计划值</span><strong>{{progress.expected.toLocaleString()}}</strong></div><div><span>累计偏差</span><strong>{{progress.difference>0?'+':''}}{{progress.difference.toLocaleString()}}</strong></div></div>
   <p class="sub" :class="{warning:progress.status==='behind'||progress.status==='overdue'}"><strong>{{label}}</strong><template v-if="progress.requiredPerDay!==null&&progress.remaining>0"> · 剩余期限内需日均净增 {{progress.requiredPerDay}} 词头</template><template v-if="shortfall>0"> · 词库容量缺口 {{shortfall.toLocaleString()}}</template></p>
   <p class="sub">按固定起点至截止日线性分配，前7天仅观察；累计落后达到 {{progress.threshold}} 词头（约3天目标量，至少25词）时提示明显偏差。导入、降星、编辑和词形归并变化均会影响实际存量。</p>
  </template>
  <p v-else-if="goal&&!progress&&!stale" class="sub">目标起点晚于当前统计日，或统计数据无效。请核对日期后刷新。</p>
  <p v-else-if="!goal" class="sub">选定上方期限后保存固定起点，以后刷新保持截止日不变。</p>
  <p class="sub">目标仅保存在当前浏览器，切换上方期限不会自动替换已保存目标；计划不修改学习配额。</p>
 </section>
</template>
<style scoped>
.fixed-goal{border-top:1px solid #8883;margin-top:12px;padding-top:10px;display:grid;gap:6px}.fixed-goal p{margin:0}.goal-values{display:grid;grid-template-columns:repeat(3,minmax(0,1fr));gap:6px}.goal-values>div{display:grid;gap:3px;padding:8px;background:#8881;border-radius:6px;min-width:0;overflow-wrap:anywhere}.goal-values span{font-size:12px}.goal-values strong{font-variant-numeric:tabular-nums}.warning{color:#a56326}
</style>
