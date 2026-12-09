<script setup lang="ts">
import { computed,ref } from 'vue';
import CollocationRevision from './CollocationRevision.vue';
const props=defineProps<{wordId:string;senseId:string}>();
type Issue={category:string;excerpt:string;replacement:string;reason:string};
type Revision={quizId:string;response:string;targetHit:boolean;createdAt:string};
type Item={id:string;phrase:string;meaning:string;response:string;correct:boolean;answeredAt:string;historical:boolean;archived:boolean;productionFeedback:{provider:string;createdAt:string;feedback:{corrected:string;natural:string;issues:Issue[];note:string};revision:Revision|null}|null};
type Page={page:number;total:number;pageSize:number;items:Item[]};
const open=ref(false),busy=ref(false),error=ref(''),data=ref<Page|null>(null),category=ref('');
const categories:Record<string,string>={grammar:'语法',collocation:'搭配','word-choice':'用词',spelling:'拼写',punctuation:'标点',clarity:'清晰度'};
const counts=computed(()=>Object.keys(categories).map(key=>({key,label:categories[key],count:data.value?.items.reduce((n,row)=>n+(row.productionFeedback?.feedback.issues.some(i=>i.category===key)?1:0),0)??0})));
const rows=computed(()=>data.value?.items.filter(row=>!category.value||row.productionFeedback?.feedback.issues.some(i=>i.category===category.value))??[]);
async function load(page=1){
 if(busy.value)return;busy.value=true;error.value='';
 try{
  const r=await fetch('/api/words/'+encodeURIComponent(props.wordId)+'/senses/'+encodeURIComponent(props.senseId)+'/collocations/production-history?page='+page);
  const body=await r.json().catch(()=>null);if(!r.ok)throw Error(body?.message||'历史读取失败');data.value=body;
 }catch(e){error.value=e instanceof Error?e.message:'历史读取失败'}finally{busy.value=false}
}
function toggle(){open.value=!open.value;if(open.value)void load(data.value?.page??1)}
</script>
<template>
 <section class="history">
  <button type="button" class="quiet" :aria-expanded="open" :disabled="busy" @click="toggle">{{open?'收起表达档案':'表达与错误档案'}}</button>
  <template v-if="open">
   <p class="sub">当前义项的全部已提交造句，含旧版本和归档搭配。模型建议仅供核对；类别数量按本页含该建议的作答数统计，同一作答可属于多个类别。</p>
   <p v-if="error" role="alert">{{error}}</p><p v-if="busy" class="sub" role="status">正在读取…</p>
   <button type="button" class="quiet" :disabled="busy" @click="load(data?.page??1)">刷新档案</button>
   <template v-if="data">
    <p class="sub">共 {{data.total}} 条原始表达 · 第 {{data.page}} / {{Math.max(1,Math.ceil(data.total/data.pageSize))}} 页</p>
    <label>本页问题类别 <select v-model="category"><option value="">全部</option><option v-for="c in counts" :key="c.key" :value="c.key">{{c.label}} ({{c.count}})</option></select></label>
    <p v-if="!rows.length" class="sub">本页暂无符合条件的记录。</p>
    <details v-for="row in rows" :key="row.id" class="history-item">
     <summary><strong>{{row.phrase}}</strong> · {{new Date(row.answeredAt).toLocaleString()}}<span v-if="row.historical||row.archived" class="sub"> · 历史/归档</span></summary>
     <p class="sub">{{row.meaning}} · {{row.correct?'词面命中':'词面未命中'}}</p><strong>原始表达</strong><p>{{row.response}}</p>
     <template v-if="row.productionFeedback">
      <p class="sub">模型建议 · {{row.productionFeedback.provider==='codex'?'Codex CLI':'第三方 API'}}</p>
      <strong>最小修改</strong><p>{{row.productionFeedback.feedback.corrected}}</p>
      <strong>自然表达参考</strong><p>{{row.productionFeedback.feedback.natural}}</p>
      <article v-for="(issue,i) in row.productionFeedback.feedback.issues" :key="i" class="history-issue"><strong>{{categories[issue.category]??issue.category}}</strong><p>{{issue.excerpt}} → {{issue.replacement||'（删除）'}}</p><p>{{issue.reason}}</p></article>
      <p>{{row.productionFeedback.feedback.note}}</p>
      <CollocationRevision :quiz-id="row.id" :original="row.response" :initial="row.productionFeedback.revision" />
     </template><p v-else class="sub">此作答尚无模型反馈。</p>
    </details>
    <div class="row"><button type="button" class="quiet" :disabled="busy||data.page<=1" @click="load(data.page-1)">上一页</button><button type="button" class="quiet" :disabled="busy||data.page*data.pageSize>=data.total" @click="load(data.page+1)">下一页</button></div>
   </template>
  </template>
 </section>
</template>
<style scoped>
.history{margin:12px 0;overflow-wrap:anywhere}.history-item{border-top:1px solid #8884;padding:10px 0}.history-item p{white-space:pre-wrap}.history-issue{border-left:2px solid #8885;padding-left:10px}.history select{max-width:100%}
</style>
