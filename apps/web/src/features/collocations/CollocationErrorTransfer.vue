<script setup lang="ts">
import LoadingSkeleton from '../../shared/components/LoadingSkeleton.vue';
import { computed,ref } from 'vue';
const props=defineProps<{bankId?:string;senseId?:string}>();
type Item={id:string;prompt:string;options:string[];level:string;sourceCount:number;seen:boolean};
type Answer={correct:boolean;answerIndex:number;explanation:string;ruleLabel:string};
type Batch={items:Item[];scanned:number;limited:boolean;matchedRules:number};
type RuleScore={ruleId:string;ruleLabel:string;category:string;level:string;attempts:number;correct:number;accuracy:number;distinctQuestions:number;repeatedQuestionAttempts:number;crossContextRetests:number;crossContextMisses:number;recurrenceRate:number|null;lastCorrect:boolean;lastAnsweredAt:string};
type ProductionRule={ruleId:string;ruleLabel:string;category:string;level:string;initialMatches:number;distinctOriginals:number;revisionCount:number;rechecked:number;matchedAgain:number;notMatchedAgain:number;laterMatches:number;lastOriginalAt:string};
type Report={production:{rules:ProductionRule[];scanned:number;limited:boolean;summary:{matchedRules:number;repeatedRules:number;laterMatchedRules:number}};rules:RuleScore[];summary:{rules:number;attempts:number;latestMissed:number;crossContextRetests:number;crossContextMisses:number};asOf:string};
const report=ref<Report|null>(null),reportOpen=ref(false),reportBusy=ref(false),reportError=ref('');
const category=ref(''),batch=ref<Batch|null>(null),index=ref(0),answers=ref<Answer[]>([]),pending=ref<number|null>(null),busy=ref(false),error=ref('');
const item=computed(()=>batch.value?.items[index.value]),feedback=computed(()=>answers.value[index.value]),active=computed(()=>!!item.value);
async function api<T>(path:string,data:unknown):Promise<T>{
 const r=await fetch('/api/practice/collocation-error-transfer'+path,{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify(data)});
 const body=await r.json().catch(()=>null);if(!r.ok)throw Error(Array.isArray(body?.message)?body.message.join('；'):body?.message||'请求失败');return body;
}
async function loadReport(){
 if(reportBusy.value)return;reportBusy.value=true;reportError.value='';
 try{
  const query=new URLSearchParams({...(props.bankId?{bankId:props.bankId}:{}),...(props.senseId?{senseId:props.senseId}:{})});
  const r=await fetch('/api/practice/collocation-error-transfer/report?'+query);
  const body=await r.json().catch(()=>null);if(!r.ok)throw Error(Array.isArray(body?.message)?body.message.join('；'):body?.message||'读取失败');report.value=body;
 }catch(e){reportError.value=e instanceof Error?e.message:'读取失败'}finally{reportBusy.value=false}
}
function toggleReport(){reportOpen.value=!reportOpen.value;if(reportOpen.value)void loadReport()}
async function start(ruleId?:string){
 if(busy.value||active.value)return;busy.value=true;error.value='';
 try{batch.value=await api<Batch>('',{...(props.bankId?{bankId:props.bankId}:{}),...(props.senseId?{senseId:props.senseId}:{}),...(ruleId?{ruleId}:category.value?{category:category.value}:{})});index.value=0;answers.value=[];pending.value=null}catch(e){error.value=e instanceof Error?e.message:'出题失败'}finally{busy.value=false}
}
async function submit(selected:number){
 if(busy.value||!item.value||feedback.value)return;busy.value=true;error.value='';pending.value??=selected;
 try{const a=await api<Answer>('/'+encodeURIComponent(item.value.id)+'/answer',{selected:pending.value});answers.value.push(a);pending.value=null;if(reportOpen.value)void loadReport()}catch(e){error.value=e instanceof Error?e.message:'保存失败'}finally{busy.value=false}
}
function stop(){if(!busy.value&&(!item.value||window.confirm('结束本轮？已保存的答题记录会保留。'))){batch.value=null;index.value=0;answers.value=[];pending.value=null;error.value=''}}
</script>
<template>
 <section class="transfer">
  <h3>错误迁移测试</h3>
  <p class="sub">从最近最多 500 条已检查表达中，匹配明确的语法与搭配结构。每轮最多六题，优先上次答错及未练知识点。使用预编写的不同语境题，独立记录成绩；模型原建议仍需核对。</p>
  <template v-if="!active"><label>训练范围 <select v-model="category" :disabled="busy"><option value="">语法与搭配</option><option value="grammar">语法</option><option value="collocation">搭配</option></select></label> <button type="button" :disabled="busy" @click="start()">开始迁移测试</button></template>
  <template v-if="batch"><p class="sub">检查 {{batch.scanned}} 条反馈 · 匹配 {{batch.matchedRules}} 个知识点{{batch.limited?' · 仅最近 500 条':''}}</p><p v-if="!batch.items.length" class="sub">暂无符合现有知识点规则的反馈及可用不同语境题。</p>
   <template v-if="item">
    <div class="row"><span>{{index+1}} / {{batch.items.length}} · {{item.level}} · {{item.seen?'本模块复练':'本模块未作答'}} · {{item.sourceCount}} 条相关表达</span><button type="button" class="quiet" :disabled="busy" @click="stop">结束</button></div>
    <p class="transfer-prompt">{{item.prompt}}</p>
    <div class="transfer-options"><button v-for="(option,i) in item.options" :key="i" class="quiet" type="button" :disabled="busy||!!feedback||pending!==null&&pending!==i" @click="submit(i)">{{option}}</button></div>
    <div v-if="feedback" role="status"><strong>{{feedback.correct?'回答正确':'正确选项：'+item.options[feedback.answerIndex]}}</strong><p>{{feedback.ruleLabel}} · {{feedback.explanation}}</p><button type="button" @click="index++">下一题 / 完成</button></div>
   </template>
   <p v-else-if="batch.items.length">本轮答对 {{answers.filter(a=>a.correct).length}} / {{answers.length}}；仅反映这些客观题表现。</p>
  </template>
  <section v-if="!active" class="transfer-report">
   <button type="button" class="quiet" :aria-expanded="reportOpen" @click="toggleReport">{{reportOpen?'收起知识点历史':'知识点历史与跨题复发'}}</button>
   <template v-if="reportOpen">
    <p class="sub">统计当前范围内来源搭配关联的已答迁移题。前一次答对、下一次换题后答错，计为一次跨题复发；同题反复作答不计入该指标。该指标仅反映本模块客观题。</p>
    <button type="button" class="quiet" :disabled="reportBusy" @click="loadReport">刷新统计</button>
    <p v-if="reportError" role="alert">{{reportError}}</p><LoadingSkeleton v-if="reportBusy&&!report" layout="lines" label="正在读取错误迁移统计" />
    <template v-if="report">
     <p>已练 {{report.summary.rules}} 个知识点 · {{report.summary.attempts}} 次作答 · {{report.summary.latestMissed}} 个最近答错</p>
     <p>跨题复发 {{report.summary.crossContextMisses}} / {{report.summary.crossContextRetests}} 次可比较复测</p>
     <p v-if="!report.rules.length" class="sub">暂无已答迁移题。</p>
     <section class="production-rule-report">
      <h4>自由表达中的同类建议</h4>
      <p class="sub">扫描最近 {{report.production.scanned}} 条已检查表达{{report.production.limited?'（最多 500 条，历史可能截断）':''}}。{{report.production.summary.matchedRules}} 个匹配知识点 · {{report.production.summary.repeatedRules}} 个出现在多个不同原句 · {{report.production.summary.laterMatchedRules}} 个在复检未匹配后再次匹配。</p>
      <p class="sub">按具体纠错结构匹配；复检未匹配只表示当前规则没有检出该建议，不能推断错误已消除。后续匹配仅统计复检之后提交的不同原句，无机会分母，不计算自由表达复发率。</p>
      <p v-if="!report.production.rules.length" class="sub">暂无匹配到已支持知识点的自由表达反馈。</p>
      <article v-for="row in report.production.rules" :key="row.ruleId" class="transfer-score">
       <strong>{{row.ruleLabel}}</strong><span class="sub">{{row.level}} · {{row.initialMatches}} 条原句匹配（{{row.distinctOriginals}} 个不同原句）</span>
       <p>已改写 {{row.revisionCount}} 条 · 已复检 {{row.rechecked}} 条</p>
       <p v-if="row.rechecked">复检再次匹配 {{row.matchedAgain}} / {{row.rechecked}} · 未匹配 {{row.notMatchedAgain}} 条</p><p v-else class="sub">暂无复检证据。</p>
       <p>复检未匹配后的新原句再次匹配：{{row.laterMatches}} 条</p>
       <button type="button" class="quiet" :disabled="busy" @click="start(row.ruleId)">专项客观题回练</button>
      </article>
     </section>
     <article v-for="row in report.rules" :key="row.ruleId" class="transfer-score">
      <strong>{{row.ruleLabel}}</strong><span class="sub">{{row.level}} · {{row.lastCorrect?'最近答对':'最近答错'}}</span>
      <p>正确 {{row.correct}} / {{row.attempts}} · {{Math.round(row.accuracy*100)}}%</p>
      <progress :value="row.correct" :max="row.attempts" aria-label="知识点正确率"/>
      <p class="sub">{{row.distinctQuestions}} 道不同题目 · {{row.repeatedQuestionAttempts}} 次重复题作答</p>
      <button type="button" class="quiet" :disabled="busy" @click="start(row.ruleId)">专项回练</button>
      <p class="sub">跨题复发：{{row.recurrenceRate===null?'暂无可比较复测':row.crossContextMisses+' / '+row.crossContextRetests+' · '+Math.round(row.recurrenceRate*100)+'%'}} · 最近作答 {{new Date(row.lastAnsweredAt).toLocaleString()}}</p>
     </article>
    </template>
   </template>
  </section>
  <p v-if="error" role="alert">{{error}}</p><p v-if="busy" role="status" class="sub">正在处理…</p>
  <button v-if="pending!==null&&!busy&&!feedback" type="button" @click="submit(pending)">重试原选项</button>
 </section>
</template>
<style scoped>
.transfer{border-top:1px solid #8884;margin:14px 0;padding-top:12px} .production-rule-report,.transfer-report,.transfer-score{border-top:1px solid #8884;padding-top:10px;margin-top:10px}.transfer-score{display:grid;gap:4px}.transfer-score p{margin:0}.transfer-score progress{width:100%;height:6px}.transfer-options{display:grid;gap:8px}.transfer-options button{text-align:left;white-space:normal}.transfer-prompt{font-size:1.1rem;line-height:1.6}.transfer .row{flex-wrap:wrap}
</style>
