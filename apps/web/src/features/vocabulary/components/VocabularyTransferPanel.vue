<script setup lang="ts">
import LoadingSkeleton from '../../../components/LoadingSkeleton.vue';
import ProgressInfoHint from '../../progress/components/ProgressInfoHint.vue';
import {computed,nextTick,onBeforeUnmount,onMounted,ref,watch} from 'vue';
import {useRoute} from 'vue-router';
type Kind='reading_lookup'|'reading_understood'|'story_lookup'|'story_understood'|'story_recall_known'|'story_recall_missed'|'chat_seen'|'chat_used'|'life_used'|'story_used'|'promotion'|'recall_success'|'recall_miss';
type Stage='noPromotion'|'needsContext'|'needsOutput'|'ordered';
type Row={id:string;text:string;meaning:string;mastery:string;counts:Record<Kind,number>;scenes:string[];stage:Stage;recallRisk:boolean;promotionAt:string|null;understoodAt:string|null;outputAt:string|null;lastAt:string};
type Report={asOf:string;from:string;total:number;items:Row[];summary:{observed:number;promoted:number;needsContext:number;needsOutput:number;ordered:number;noPromotion:number;multiScene:number;recallRisk:number}};
const route=useRoute(),region=ref<HTMLElement|null>(null),open=ref(false),report=ref<Report|null>(null),busy=ref(false),error=ref(''),filter=ref('all'),page=ref(1);
let epoch=0;
const filters=[{key:'all',label:'全部观测词'},{key:'needsContext',label:'升星后待补理解或回忆证据'},{key:'needsOutput',label:'待补后续表达证据'},{key:'ordered',label:'有顺序迁移线索'},{key:'multiScene',label:'至少两个互动场景'},{key:'recallRisk',label:'近期回忆失败线索'},{key:'noPromotion',label:'无窗口内升星记录'}];
const stageLabels:Record<Stage,string>={noPromotion:'无90日升星记录',needsContext:'待补理解或回忆证据',needsOutput:'待补后续表达证据',ordered:'有顺序迁移线索'};
const sceneLabels:Record<string,string>={reading:'文章阅读',story:'故事剧情',chat:'对话',life:'人生事件'};
const masteryLabels:Record<string,string>={NEW:'生词',PASSIVE:'能理解',LEARNING:'正在运用',ACTIVE:'主动使用'};
const totalPages=computed(()=>Math.max(1,Math.ceil((report.value?.total??0)/30)));
const format=(value:string|null)=>value?new Date(value).toLocaleString('zh-CN',{timeZone:'Asia/Shanghai',month:'2-digit',day:'2-digit',hour:'2-digit',minute:'2-digit'}):'暂无';
async function load(next=1){
 const current=++epoch;busy.value=true;error.value='';report.value=null;page.value=next;
 try{
  const response=await fetch('/api/recurrence/transfer?'+new URLSearchParams({filter:filter.value,page:String(next)}));
  if(!response.ok)throw Error('词汇迁移证据读取失败');
  const data=await response.json() as Report;
  if(current!==epoch)return;
  const last=Math.max(1,Math.ceil(data.total/30));
  if(next>last){await load(last);return;}
  report.value=data;
 }catch(e){if(current===epoch)error.value=e instanceof Error?e.message:'读取失败'}
 finally{if(current===epoch)busy.value=false}
}
function choose(key:string){if(busy.value)return;filter.value=key;void load(1)}
function toggle(){open.value=!open.value;if(open.value)void load(1);else{epoch++;busy.value=false}}
function locate(){if(route.hash==='#vocabulary-transfer'){if(!open.value){open.value=true;void load(1)}void nextTick(()=>region.value?.scrollIntoView({block:'start'}))}}
onMounted(locate);watch(()=>route.hash,locate);onBeforeUnmount(()=>{epoch++});
</script>
<template>
<section id="vocabulary-transfer" ref="region" class="transfer-evidence" aria-label="逐词跨场景迁移证据">
 <div class="transfer-heading"><div class="transfer-heading"><h3>逐词跨场景迁移证据</h3><ProgressInfoHint label="统计说明" text="最近90天，全个人词库，按真实学习记录追踪。同一词条可出现在多个场景；升星、理解或回忆成功、表达含词依次发生才计入顺序线索。缺少记录表示缺少观测证据。词形命中不证明用法正确；所有证据只读。" /></div><button class="quiet" type="button" :aria-expanded="open" @click="toggle">{{open?'收起':'查看逐词证据'}}</button></div>
 <template v-if="open">
  <div class="transfer-controls"><label>证据筛选 <select :value="filter" :disabled="busy" @change="choose(($event.target as HTMLSelectElement).value)"><option v-for="f in filters" :key="f.key" :value="f.key">{{f.label}}</option></select></label><button type="button" class="quiet" :disabled="busy" @click="load(page)">刷新证据</button></div>
  <LoadingSkeleton v-if="busy&&!report" layout="list" label="正在读取实际学习记录" /><p v-if="error" class="notice error" role="alert">{{error}}</p>
  <template v-if="report">
   <div class="transfer-metrics"><button type="button" class="quiet" @click="choose('all')">已观测 <b>{{report.summary.observed}}</b></button><button type="button" class="quiet" @click="choose('multiScene')">多场景互动 <b>{{report.summary.multiScene}}</b></button><button type="button" class="quiet" @click="choose('needsContext')">待补理解/回忆 <b>{{report.summary.needsContext}}</b></button><button type="button" class="quiet" @click="choose('needsOutput')">待补后续表达 <b>{{report.summary.needsOutput}}</b></button><button type="button" class="quiet" @click="choose('ordered')">有顺序线索 <b>{{report.summary.ordered}}</b></button><button type="button" class="quiet" @click="choose('recallRisk')">回忆失败线索 <b>{{report.summary.recallRisk}}</b></button></div>
   <div class="transfer-heading"><span>观测范围</span><ProgressInfoHint label="观测范围" :text="'升星记录 '+report.summary.promoted+' 词；其他来源 '+report.summary.noPromotion+' 词。观测区间 '+new Date(report.from).toLocaleDateString('zh-CN',{timeZone:'Asia/Shanghai'})+' 至 '+new Date(report.asOf).toLocaleDateString('zh-CN',{timeZone:'Asia/Shanghai'})+'（滚动90×24小时）。'" /></div>
   <p v-if="!report.total" class="sub">暂无符合条件的词条</p>
   <article v-for="row in report.items" :key="row.id" class="transfer-row">
    <div class="transfer-heading"><div><strong lang="en">{{row.text}}</strong><span class="sub"> · {{masteryLabels[row.mastery]||row.mastery}}</span></div><span class="sub">{{stageLabels[row.stage]}}<template v-if="row.recallRisk"> · 近期回忆失败线索</template></span></div>
    <p>{{row.meaning||'待补释义'}}</p>
    <div class="transfer-scenes"><span v-for="s in row.scenes" :key="s">{{sceneLabels[s]||s}}</span><span v-if="!row.scenes.length" class="sub">暂无用户场景互动记录</span></div>
    <details class="transfer-counts"><summary>场景统计</summary><div class="transfer-grid">
     <div><span>速览升星</span><b>{{row.counts.promotion}}</b></div>
     <div><span>阅读 / 故事自评理解</span><b>{{row.counts.reading_understood}} / {{row.counts.story_understood}}</b></div>
     <div><span>阅读 / 故事查词</span><b>{{row.counts.reading_lookup}} / {{row.counts.story_lookup}}</b></div>
     <div><span>单词复习成功 / 失败</span><b>{{row.counts.recall_success}} / {{row.counts.recall_miss}}</b></div>
     <div><span>故事回忆成功 / 遗漏</span><b>{{row.counts.story_recall_known}} / {{row.counts.story_recall_missed}}</b></div>
     <div><span>对话 / 故事 / 人生表达含词</span><b>{{row.counts.chat_used}} / {{row.counts.story_used}} / {{row.counts.life_used}}</b></div>
    </div></details>
    
    <details><summary>证据时间顺序（北京时间）</summary><p>最近升星 {{format(row.promotionAt)}} · 最近理解或回忆成功 {{format(row.understoodAt)}} · 最近用户表达含词 {{format(row.outputAt)}}。</p><p>模型回复含词 {{row.counts.chat_seen}} 次 · 最近记录 {{format(row.lastAt)}}</p></details>
    <div class="transfer-actions"><RouterLink :to="{name:'words',query:{q:row.text,profile:row.id}}">查看知识档案 →</RouterLink><RouterLink v-if="row.meaning.trim()" :to="{name:'practice',query:{word:row.id}}">定向回忆 →</RouterLink><RouterLink v-if="row.stage==='needsContext'" :to="{name:'reading'}">阅读训练 →</RouterLink><RouterLink v-if="row.stage==='needsOutput'" :to="{name:'chat'}">对话表达 →</RouterLink></div>
   </article>
   <div v-if="totalPages>1" class="transfer-controls"><button type="button" class="quiet" :disabled="busy||page<=1" @click="load(page-1)">上一页</button><span class="sub">{{page}} / {{totalPages}}</span><button type="button" class="quiet" :disabled="busy||page>=totalPages" @click="load(page+1)">下一页</button></div>
   <div class="transfer-heading"><span>统计口径</span><ProgressInfoHint label="统计说明" text="查词和模型回复不算理解或主动输入。单词复习成功与失败按原始提交次数统计，与每日首次回忆口径不同。故事回忆对每章、每个词按 UTC 日期保留当天最后一次结果。所有证据只读，不自动升降星。" /></div>
  </template>
 </template>
</section>
</template>
<style scoped>
.transfer-evidence{display:grid;gap:10px;margin:14px 0;scroll-margin:16px;padding:12px;border:1px solid #8884;border-radius:8px;min-width:0}.transfer-heading,.transfer-controls,.transfer-scenes,.transfer-actions{display:flex;justify-content:space-between;gap:8px;align-items:center;flex-wrap:wrap}.transfer-evidence h3,.transfer-evidence p{margin:0}.transfer-metrics,.transfer-grid{display:grid;grid-template-columns:repeat(3,minmax(0,1fr));gap:6px}.transfer-metrics button{display:flex;align-items:center;justify-content:space-between;flex-wrap:wrap;gap:4px;font-size:12px;text-align:left}.transfer-row{display:grid;gap:7px;padding:10px 0;border-top:1px solid #8884;overflow-wrap:anywhere}.transfer-grid>div{display:grid;gap:3px;background:#8881;border-radius:5px;padding:6px;min-width:0;font-size:12px}.transfer-grid b{font-variant-numeric:tabular-nums}.transfer-scenes,.transfer-actions{justify-content:flex-start;font-size:12px}.transfer-scenes span{padding:3px 6px;border:1px solid #8884;border-radius:4px}.transfer-evidence details{font-size:12px}.transfer-actions a{color:inherit}@media(max-width:560px){.transfer-metrics,.transfer-grid{grid-template-columns:repeat(2,minmax(0,1fr))}}
.transfer-counts summary{cursor:pointer;font-weight:600;font-size:14px}.transfer-counts .transfer-grid{margin-top:8px}</style>
