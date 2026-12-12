<script setup lang="ts">
import LoadingSkeleton from '../../shared/components/LoadingSkeleton.vue';
import { computed,ref } from 'vue';
import CollocationRevision from './CollocationRevision.vue';
import CollocationErrorTransfer from './CollocationErrorTransfer.vue';
const props=defineProps<{wordId?:string;senseId?:string;bankId?:string;workbench?:boolean}>();
type Issue={category:string;excerpt:string;replacement:string;reason:string};
type Revision={quizId:string;response:string;targetHit:boolean;createdAt:string};
type Item={id:string;word:string;phrase:string;meaning:string;response:string;correct:boolean;answeredAt:string;historical:boolean;archived:boolean;productionFeedback:{provider:string;createdAt:string;feedback:{corrected:string;natural:string;issues:Issue[];note:string};revision:Revision|null}|null};
type Page={page:number;total:number;pageSize:number;summary:{all:number;reviewed:number;pending:number;categories:{category:string;attempts:number;pending:number}[]};items:Item[]};
const open=ref(false),busy=ref(false),error=ref(''),data=ref<Page|null>(null),category=ref(''),pendingOnly=ref(false),expanded=ref<string[]>([]);
const categories:Record<string,string>={grammar:'语法',collocation:'搭配','word-choice':'用词',spelling:'拼写',punctuation:'标点',clarity:'清晰度'};
const counts=computed(()=>[...(data.value?.summary.categories??[])].sort((a,b)=>b.pending-a.pending||b.attempts-a.attempts||a.category.localeCompare(b.category)));
const rows=computed(()=>data.value?.items??[]);
function expand(id:string,event:Event){const opened=(event.target as HTMLDetailsElement).open;expanded.value=opened?[...new Set([...expanded.value,id])]:expanded.value.filter(x=>x!==id)}
function chooseCategory(key:string){category.value=key;void load(1)}
async function load(page=1){
 if(busy.value)return;busy.value=true;error.value='';
 try{
  const path=props.wordId&&props.senseId?'/api/words/'+encodeURIComponent(props.wordId)+'/senses/'+encodeURIComponent(props.senseId)+'/collocations/production-history':'/api/practice/collocation-production-history';
  const params=new URLSearchParams({page:String(page),...(category.value?{category:category.value}:{}),...(pendingOnly.value?{pending:'true'}:{}),...(props.bankId?{bankId:props.bankId}:{}),...(props.senseId?{senseId:props.senseId}:{})});
  const r=await fetch(path+'?'+params);
  const body=await r.json().catch(()=>null);if(!r.ok)throw Error(body?.message||'历史读取失败');data.value=body;expanded.value=[];
 }catch(e){error.value=e instanceof Error?e.message:'历史读取失败'}finally{busy.value=false}
}
function toggle(){open.value=!open.value;if(open.value)void load(data.value?.page??1)}
</script>
<template>
 <section class="history">
  <button type="button" class="quiet" :aria-expanded="open" :disabled="busy" @click="toggle">{{open?'收起表达档案':workbench?'跨义项错误复盘':'表达与错误档案'}}</button>
  <template v-if="open">
   <p class="sub">{{workbench?'当前词库范围的已提交造句（跨义项）':'当前义项的已提交造句'}}，包含旧版本和归档搭配。类别数量为范围内含该类模型建议的作答数，同一作答可属于多个类别；待改写仅统计已有反馈但尚无修改稿的记录。</p>
   <p v-if="error" role="alert">{{error}}</p><LoadingSkeleton v-if="busy&&!data" layout="list" label="正在读取搭配档案" /><LoadingSkeleton v-else-if="busy" layout="lines" :rows="1" label="正在读取所选类别，当前显示上次结果"/>
   <button type="button" class="quiet" :disabled="busy" @click="load(data?.page??1)">刷新档案</button>
   <template v-if="data">
    <div class="history-summary"><div><strong>{{data.summary.all}}</strong><span>原始表达</span></div><div><strong>{{data.summary.reviewed}}</strong><span>已检查</span></div><div><strong>{{data.summary.pending}}</strong><span>待改写</span></div></div>
    <CollocationErrorTransfer v-if="workbench" :bank-id="bankId" :sense-id="senseId" />
    <div class="category-list"><button v-for="c in counts" :key="c.category" type="button" class="quiet" :disabled="busy" :aria-pressed="category===c.category" @click="chooseCategory(c.category)">{{categories[c.category]}} · {{c.attempts}} 条 · {{c.pending}} 待改写</button></div>
    <label>问题类别 <select v-model="category" :disabled="busy" @change="load(1)"><option value="">全部</option><option v-for="c in counts" :key="c.category" :value="c.category">{{categories[c.category]}} ({{c.attempts}})</option></select></label>
    <label><input v-model="pendingOnly" type="checkbox" :disabled="busy" @change="load(1)"> 仅看待改写</label>
    <p class="sub">筛选结果 {{data.total}} 条 · 第 {{data.page}} / {{Math.max(1,Math.ceil(data.total/data.pageSize))}} 页</p>
    <p v-if="!rows.length" class="sub">暂无符合条件的记录。</p>
    <details v-for="row in rows" :key="row.id+':'+data.page" class="history-item" @toggle="expand(row.id,$event)">
     <summary><strong>{{row.phrase}}</strong><span v-if="workbench" class="sub"> · {{row.word}}</span> · {{new Date(row.answeredAt).toLocaleString()}}<span v-if="row.historical||row.archived" class="sub"> · 历史/归档</span></summary>
     <p class="sub">{{row.meaning}} · {{row.correct?'词面命中':'词面未命中'}}</p><strong>原始表达</strong><p>{{row.response}}</p>
     <template v-if="row.productionFeedback">
      <p class="sub">模型建议 · {{row.productionFeedback.provider==='codex'?'Codex CLI':'第三方 API'}}</p>
      <strong>最小修改</strong><p>{{row.productionFeedback.feedback.corrected}}</p>
      <strong>自然表达参考</strong><p>{{row.productionFeedback.feedback.natural}}</p>
      <article v-for="(issue,i) in row.productionFeedback.feedback.issues" :key="i" class="history-issue"><strong>{{categories[issue.category]??issue.category}}</strong><p>{{issue.excerpt}} → {{issue.replacement||'（删除）'}}</p><p>{{issue.reason}}</p></article>
      <p>{{row.productionFeedback.feedback.note}}</p>
      <CollocationRevision v-if="expanded.includes(row.id)" :quiz-id="row.id" :original="row.response" :initial="row.productionFeedback.revision" @saved="load(data.page)" />
     </template><p v-else class="sub">此作答尚无模型反馈。</p>
    </details>
    <div class="row"><button type="button" class="quiet" :disabled="busy||data.page<=1" @click="load(data.page-1)">上一页</button><button type="button" class="quiet" :disabled="busy||data.page*data.pageSize>=data.total" @click="load(data.page+1)">下一页</button></div>
   </template>
  </template>
 </section>
</template>
<style scoped>
.history{margin:12px 0;overflow-wrap:anywhere}.history-summary{display:grid;grid-template-columns:repeat(3,minmax(0,1fr));gap:8px;margin:10px 0}.history-summary div{display:grid;gap:4px;border:1px solid #8884;border-radius:8px;padding:8px}.history-summary strong{font-size:1.3rem}.history-summary span{font-size:.8rem}.category-list{display:flex;flex-wrap:wrap;gap:6px;margin:10px 0}.category-list button[aria-pressed=true]{outline:2px solid currentColor}.history-item{border-top:1px solid #8884;padding:10px 0}.history-item p{white-space:pre-wrap}.history-issue{border-left:2px solid #8885;padding-left:10px}.history select{max-width:100%}
</style>
