<script setup lang="ts">
import LoadingSkeleton from '../../shared/components/LoadingSkeleton.vue';
import {ref,onMounted,onBeforeUnmount,watch} from 'vue';
type Event={id:string;kind:string;at:string;before?:string|null;after?:string;source?:string;correct?:boolean};
type Lifecycle={wordId:string;asOf:string;milestones:{kind:string;at:string|null}[];recent:Event[];hasMore:boolean};
const props=defineProps<{wordId:string;revision?:number;refreshKey?:number}>();
const data=ref<Lifecycle|null>(null),busy=ref(false),error=ref('');
let epoch=0;
async function load(){
 const request=++epoch;busy.value=true;error.value='';data.value=null;
 try{const r=await fetch('/api/words/'+encodeURIComponent(props.wordId)+'/lifecycle');if(!r.ok)throw Error('学习轨迹读取失败');const result=await r.json() as Lifecycle;if(request===epoch&&result.wordId===props.wordId)data.value=result}
 catch(e){if(request===epoch)error.value=e instanceof Error?e.message:'读取失败'}finally{if(request===epoch)busy.value=false}
}
onMounted(load);watch([()=>props.wordId,()=>props.revision,()=>props.refreshKey],load);onBeforeUnmount(()=>{epoch++});
const labels:Record<string,string>={collected:'词条收录记录',knownImport:'首次熟词导入记录',promotion:'首次速览升星',context:'首次语境理解或故事回忆成功',recall:'首次单词回忆成功',output:'首次用户表达含词'};
const encounter:Record<string,string>={reading_lookup:'阅读查词',reading_understood:'阅读理解自评',story_lookup:'故事查词',story_understood:'故事理解自评',story_recall_known:'故事回忆成功自评',story_recall_missed:'故事回忆遗漏自评',chat_seen:'模型回复含词',chat_used:'对话表达含词',story_used:'故事表达含词',life_used:'人生表达含词'};
const mastery=(s?:string|null)=>s?({NEW:'生词',PASSIVE:'能理解',LEARNING:'正在运用',ACTIVE:'主动使用'} as Record<string,string>)[s]??s:'无旧词条记录';
const format=(s:string|null)=>s?new Date(s).toLocaleString('zh-CN',{timeZone:'Asia/Shanghai',year:'numeric',month:'2-digit',day:'2-digit',hour:'2-digit',minute:'2-digit'}):'暂无记录';
function describe(e:Event){
 if(e.kind==='collected')return '词条收录记录';
 if(e.kind==='import')return '熟词导入 · '+mastery(e.before)+' → '+mastery(e.after)+(e.source?' · '+e.source:'');
 if(e.kind==='breadth')return (e.source==='known'?'速览确认理解':e.source==='later'?'速览暂缓':'速览操作')+' · '+mastery(e.before)+' → '+mastery(e.after);
 if(e.kind==='review')return e.correct?'单词回忆成功（自评）':'单词回忆失败（自评）';
 return encounter[e.source??'']??'语境观测';
}
</script>
<template>
 <div class="lifecycle"><div class="life-heading"><strong>习得轨迹 · 全历史</strong><button type="button" class="quiet" :disabled="busy" @click="load">刷新轨迹</button></div>
 <LoadingSkeleton v-if="busy" layout="lines" label="正在读取学习轨迹" /><p v-else-if="error" class="notice error" role="alert">{{error}}</p>
 <template v-else-if="data">
  <div class="life-milestones"><div v-for="m in data.milestones" :key="m.kind"><span>{{labels[m.kind]||m.kind}}</span><strong>{{format(m.at)}}</strong></div></div>
  <p class="sub">首次记录分别取现存历史中最早的证据，可能早于词条收录时间。手动修改及旧数据未记录的过程无法还原；理解与表达含词仅为观测线索。</p>
  <details open><summary>最近 {{data.recent.length}} 条事件</summary><div v-for="event in data.recent" :key="event.kind+':'+event.id" class="life-event"><time>{{format(event.at)}}</time><span>{{describe(event)}}</span></div><p v-if="data.hasMore" class="sub">仅展示最近20条；首次记录仍基于完整可用历史。</p></details>
  <p class="sub">记录截至 {{format(data.asOf)}} · 北京时间。当前掌握度以档案顶部实际状态为准。</p>
 </template></div>
</template>
<style scoped>
.lifecycle{display:grid;gap:9px}.life-heading,.life-event{display:flex;align-items:center;gap:10px;flex-wrap:wrap}.life-heading{justify-content:space-between}.life-milestones{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:6px}.life-milestones>div{display:grid;gap:4px;padding:8px;background:#8881;border-radius:5px;font-size:12px}.life-milestones strong{font-size:13px}.life-event{border-top:1px solid #8883;padding:7px 0;font-size:12px}.life-event time{color:#64748b}.life-event span{overflow-wrap:anywhere;min-width:0}.lifecycle p{margin:0}
</style>
