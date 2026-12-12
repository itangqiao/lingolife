<script setup lang="ts">
import {computed,ref,watch} from 'vue';
import CorpusValueSummary,{type CorpusValue} from './CorpusValueSummary.vue';
import {useRoute,useRouter} from 'vue-router';
export type CorpusHit={id:string;title:string;level:string|null;kind:'story'|'document';hits:{term:string;count:number}[];value?:CorpusValue|null};
type MatchGroup={total:number;items:CorpusHit[];learningItems?:CorpusHit[];valued?:number};
export type CorpusResult={stories:MatchGroup;documents:MatchGroup;scope:{storyScanned:number;storyAccessible:number;storyPublished:number;documentTotal:number;documentScanned:number;documentSelected:number;candidateTotal?:number;skippedByBudget?:number;documentLimit:number;byteBudget?:number;scannedBytes?:number;oversized?:number;characterLimit?:number;valueCharacterLimit?:number;valueCharacterBudget?:number}};
const props=defineProps<{result:CorpusResult;disabled:boolean}>();
const emit=defineEmits<{reopenDocument:[id:string]}>();
const route=useRoute(),router=useRouter();
const open=ref<'story'|'document'>('story'),sort=ref<'value'|'targets'>('value');
const group=computed(()=>open.value==='story'?props.result.stories:props.result.documents);
const rows=computed(()=>sort.value==='value'?group.value.learningItems??group.value.items:group.value.items);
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
 <div class="corpus-tabs" role="group" aria-label="语料排序"><button class="quiet" type="button" :aria-pressed="sort==='value'" @click="sort='value'">学习价值优先</button><button class="quiet" type="button" :aria-pressed="sort==='targets'" @click="sort='targets'">目标词复现优先</button></div>
 <p v-if="group.valued!==undefined" class="sub">完整价值统计 {{group.valued}} / {{group.total}} 份命中材料。<template v-if="group.valued<group.total"> 未统计材料仍可按目标词复现查看。</template></p>
 <template v-if="open==='story'">
  <p class="sub">已检索 {{result.scope.storyScanned}} / {{result.scope.storyAccessible}} 个可进入章节；已发布 {{result.scope.storyPublished}} 章，未解锁章节保持隐藏。已完成章节使用原完成版本。</p>
  <p v-if="!result.stories.total" class="sub">可进入的主线故事正文暂无精确命中。</p>
  <article v-for="r in rows" :key="r.id"><div><strong>{{r.title}}</strong><p class="sub">{{r.level}} · <span v-for="h in r.hits" :key="h.term">{{h.term}} × {{h.count}} · </span></p><CorpusValueSummary :value="r.value" show-fit/></div><RouterLink v-if="!disabled" :to="destination(r)">进入章节 →</RouterLink></article>
  <p v-if="result.stories.total>result.stories.items.length" class="sub">显示前20个结果。</p>
 </template>
 <template v-else>
  <p v-if="result.scope.candidateTotal!==undefined" class="sub">全库 {{result.scope.documentTotal}} 份 · 索引候选 {{result.scope.candidateTotal}} 份 · 已核验 {{result.scope.documentScanned}} 份（最多 {{result.scope.documentLimit}} 份候选，正文预算 {{Math.round((result.scope.byteBudget??0)/1024/1024)}} MiB）。<template v-if="result.scope.candidateTotal>result.scope.documentScanned"> 尚有 {{result.scope.candidateTotal-result.scope.documentScanned}} 份候选未核验，本次命中数仅覆盖已核验材料。</template></p>
  <p v-else class="sub">已扫描 {{result.scope.documentScanned}} / {{result.scope.documentTotal}} 份材料。</p>
  <p v-if="!result.documents.total" class="sub">本次扫描的个人读物暂无精确命中。</p>
  <article v-for="r in rows" :key="r.id"><div><strong>{{r.title}}</strong><p class="sub">{{r.level||'等级未标注'}} · <span v-for="h in r.hits" :key="h.term">{{h.term}} × {{h.count}} · </span></p><CorpusValueSummary :value="r.value" show-fit/></div><RouterLink v-if="!disabled" :to="destination(r)" custom v-slot="{href,navigate}"><a :href="href" @click="openDocument($event,r,navigate)">打开读物 →</a></RouterLink></article>
  <p v-if="result.documents.total>result.documents.items.length" class="sub">显示前20个结果。</p>
 </template>
 <p class="sub">学习价值优先采用固定95–98%词形覆盖区间，其次较轻松、较困难材料；同区间优先每千词不同待学词形，再看目标表达复现。目标词模式仍按命中数与次数排序。每份完整价值统计最多50万字符、合计300万字符；未评估词与待学词独立，表达可重叠计数。该排序为选材参考，实际习得需学习证据。</p>
</section>
</template>
<style scoped>.corpus-results{display:grid;gap:8px;margin:10px 0;padding:10px;border:1px solid #8884;border-radius:8px;min-width:0}.corpus-results header,.corpus-tabs,.corpus-results article{display:flex;align-items:center;justify-content:space-between;flex-wrap:wrap;gap:8px}.corpus-tabs{justify-content:flex-start}.corpus-tabs button[aria-pressed=true]{outline:2px solid currentColor;outline-offset:-2px}.corpus-results article{border-top:1px solid #8883;padding:8px 0}.corpus-results article>div{min-width:0;flex:1;overflow-wrap:anywhere}.corpus-results p{margin:0}.corpus-results article a{white-space:nowrap;font-size:13px}</style>
