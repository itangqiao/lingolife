<script setup lang="ts">
import {ref,watch} from 'vue';
import {useRoute,useRouter} from 'vue-router';
export type CorpusHit={id:string;title:string;level:string|null;kind:'story'|'document';hits:{term:string;count:number}[]};
export type CorpusResult={stories:{total:number;items:CorpusHit[]};documents:{total:number;items:CorpusHit[]};scope:{storyScanned:number;storyAccessible:number;storyPublished:number;documentTotal:number;documentScanned:number;documentSelected:number;candidateTotal?:number;skippedByBudget?:number;documentLimit:number;byteBudget?:number;scannedBytes?:number;oversized?:number;characterLimit?:number}};
const props=defineProps<{result:CorpusResult;disabled:boolean}>();
const emit=defineEmits<{reopenDocument:[id:string]}>();
const route=useRoute(),router=useRouter();
const open=ref<'story'|'document'>('story');
watch(()=>props.result,()=>{open.value=props.result.stories.total||!props.result.documents.total?'story':'document'},{immediate:true});
function destination(r:CorpusHit){return r.kind==='story'?{name:'story',params:{destination:'reading'},query:{level:r.level,chapter:r.id}}:{name:'reading',query:{document:r.id}}}
function openDocument(event:MouseEvent,row:CorpusHit,navigate:(event?:MouseEvent)=>unknown){
 // An identical URL does not notify the query watcher. Preserve the native
 // modified-click behavior, and notify the mounted reader for a plain click.
 if(!event.defaultPrevented&&event.button===0&&!event.metaKey&&!event.ctrlKey&&!event.shiftKey&&!event.altKey&&route.name==='reading'&&router.resolve(destination(row)).fullPath===route.fullPath){
  event.preventDefault();emit('reopenDocument',row.id);return;
 }
 void navigate(event);
}
</script>
<template>
<section class="corpus-results" aria-label="其他个人语料命中">
 <header><strong>扩展语料命中</strong><span class="sub">沿用已有阅读入口</span></header>
 <div class="corpus-tabs"><button class="quiet" type="button" :aria-pressed="open==='story'" @click="open='story'">主线故事 · {{result.stories.total}}</button><button class="quiet" type="button" :aria-pressed="open==='document'" @click="open='document'">个人读物 · {{result.documents.total}}</button></div>
 <template v-if="open==='story'">
  <p class="sub">已检索 {{result.scope.storyScanned}} / {{result.scope.storyAccessible}} 个可进入章节；已发布 {{result.scope.storyPublished}} 章，未解锁章节保持隐藏。已完成章节使用原完成版本。</p>
  <p v-if="!result.stories.total" class="sub">可进入的主线故事正文暂无精确命中。</p>
  <article v-for="r in result.stories.items" :key="r.id"><div><strong>{{r.title}}</strong><p class="sub">{{r.level}} · <span v-for="h in r.hits" :key="h.term">{{h.term}} × {{h.count}} · </span></p></div><RouterLink v-if="!disabled" :to="destination(r)">进入章节 →</RouterLink></article>
  <p v-if="result.stories.total>result.stories.items.length" class="sub">显示前20个结果。</p>
 </template>
 <template v-else>
  <p v-if="result.scope.candidateTotal!==undefined" class="sub">全库 {{result.scope.documentTotal}} 份 · 索引候选 {{result.scope.candidateTotal}} 份 · 已核验 {{result.scope.documentScanned}} 份（最多 {{result.scope.documentLimit}} 份候选，正文预算 {{Math.round((result.scope.byteBudget??0)/1024/1024)}} MiB）。<template v-if="result.scope.candidateTotal>result.scope.documentScanned"> 尚有 {{result.scope.candidateTotal-result.scope.documentScanned}} 份候选未核验，本次命中数仅覆盖已核验材料。</template></p>
  <p v-else class="sub">已扫描 {{result.scope.documentScanned}} / {{result.scope.documentTotal}} 份材料。</p>
  <p v-if="!result.documents.total" class="sub">本次扫描的个人读物暂无精确命中。</p>
  <article v-for="r in result.documents.items" :key="r.id"><div><strong>{{r.title}}</strong><p class="sub">{{r.level||'等级未标注'}} · <span v-for="h in r.hits" :key="h.term">{{h.term}} × {{h.count}} · </span></p></div><RouterLink v-if="!disabled" :to="destination(r)" custom v-slot="{href,navigate}"><a :href="href" @click="openDocument($event,r,navigate)">打开读物 →</a></RouterLink></article>
  <p v-if="result.documents.total>result.documents.items.length" class="sub">显示前20个结果。</p>
 </template>
 <p class="sub">扩展语料按不同目标词命中数、出现次数排序，等级供参考；当前信息获取训练的 i+1 筛选与此独立。命中表示正文含词，阅读进度及掌握证据由实际操作记录。</p>
</section>
</template>
<style scoped>.corpus-results{display:grid;gap:8px;margin:10px 0;padding:10px;border:1px solid #8884;border-radius:8px;min-width:0}.corpus-results header,.corpus-tabs,.corpus-results article{display:flex;align-items:center;justify-content:space-between;flex-wrap:wrap;gap:8px}.corpus-tabs{justify-content:flex-start}.corpus-tabs button[aria-pressed=true]{outline:2px solid currentColor;outline-offset:-2px}.corpus-results article{border-top:1px solid #8883;padding:8px 0}.corpus-results article>div{min-width:0;flex:1;overflow-wrap:anywhere}.corpus-results p{margin:0}.corpus-results article a{white-space:nowrap;font-size:13px}</style>
