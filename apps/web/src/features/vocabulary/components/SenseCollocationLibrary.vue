<script setup lang="ts">
import { computed, ref, watch } from 'vue';
import {useRouter} from 'vue-router';
import {collocationReadingTarget,collocationReadingLocation} from '../../collocations/model/collocation-reading';
import CollocationProductionHistory from '../../collocations/components/CollocationProductionHistory.vue';
const props=defineProps<{wordId:string;senseId:string;wordText:string;archived:boolean;managementOnly?:boolean}>();
type Kind='collocation'|'fixed'|'phrasal'|'pattern';
const kinds:{value:Kind;label:string}[]=[{value:'collocation',label:'常用搭配'},{value:'fixed',label:'固定短语'},{value:'phrasal',label:'短语动词'},{value:'pattern',label:'表达结构'}];
type Score={attempts:number;correct:number;accuracy:number|null;lastAnsweredAt:string|null};
type Diagnostic={cloze:Score;recall:Score;contrast:Score;production:Score;historicalAttempts:number;status:'paused'|'new'|'due'|'scheduled';memory:{stability:number;difficulty:number;retrievability:number;reps:number;lapses:number;lastReviewedAt:string;dueAt:string}|null};
type Mastery='NEW'|'PASSIVE'|'LEARNING'|'ACTIVE';
type Item={mastery:Mastery;corpusEvidence:null|{sourceUrl:string;headword:string;pos:string;partner:string;count:number;logDice:number};diagnostic:Diagnostic;reviewDueAt:string|null;id:string;phrase:string;meaning:string;kind:Kind;sourceExampleId:string|null;sourceText:string|null;sourceExample:{sourceKind:string;sourceLabel:string|null;sourceLocation:string|null;sourceLevel:string|null;archivedAt:string|null}|null;archivedAt:string|null;version:number};
type Candidate={phrase:string;sourceExampleId:string;sourceText:string;occurrences:number;referenceMeaning?:string;referenceLabel?:string;referenceLevel?:string;kind:'editorial'|'fragment'};
type Report={asOf:string;summary:{active:number;due:number;newCount:number;scheduled:number;clozePracticed:number;recallPracticed:number;contrastPracticed:number;productionPracticed:number};fingerprint:string;archived:boolean;items:Item[];sources:{id:string;text:string}[];candidates:Candidate[];candidateScanLimited:boolean};
const opened=ref(false),busy=ref(false),error=ref(''),showArchived=ref(false),report=ref<Report|null>(null),editing=ref<Item|null>(null);
const blank=()=>({phrase:'',meaning:'',kind:'collocation' as Kind,sourceExampleId:''});
const draft=ref(blank());
const chosenCandidate=ref<Candidate|null>(null);
const router=useRouter(),selectedReadingIds=ref<string[]>([]);
const readingRows=computed(()=>props.managementOnly||props.archived||report.value?.archived?[]:(report.value?.items??[]).filter(row=>!row.archivedAt&&collocationReadingTarget(row.phrase)!==null));
const selectedReadingRows=computed(()=>selectedReadingIds.value.flatMap(id=>readingRows.value.filter(row=>row.id===id)));
const selectedReadingLocation=computed(()=>collocationReadingLocation(selectedReadingRows.value.map(row=>row.phrase)));
watch(readingRows,rows=>{const ids=new Set(rows.map(row=>row.id));selectedReadingIds.value=selectedReadingIds.value.filter(id=>ids.has(id))});
function canSelectReading(row:Item){
 return selectedReadingIds.value.includes(row.id)||collocationReadingLocation([...selectedReadingRows.value.map(r=>r.phrase),row.phrase])!==null;
}
function toggleReading(row:Item,checked:boolean){
 if(!checked){selectedReadingIds.value=selectedReadingIds.value.filter(id=>id!==row.id);return}
 if(busy.value||!readingRows.value.some(r=>r.id===row.id)||!canSelectReading(row)||selectedReadingIds.value.includes(row.id))return;
 selectedReadingIds.value=[...selectedReadingIds.value,row.id];
}
async function openReading(phrases:readonly string[]){
 if(busy.value||hasStudioDraft()||props.managementOnly||props.archived||report.value?.archived)return;
 const to=collocationReadingLocation(phrases);
 if(to)await router.push(to);
}
function chooseCandidate(c:Candidate){
 if(busy.value)return;
 if((editing.value||draft.value.phrase.trim()||draft.value.meaning.trim())&&!window.confirm('替换当前未保存搭配草稿？'))return;
 editing.value=null;chosenCandidate.value=c;draft.value={...blank(),phrase:c.phrase,sourceExampleId:c.sourceExampleId};
}
function useReference(){if(chosenCandidate.value?.referenceMeaning&&(!draft.value.meaning.trim()||window.confirm('替换当前含义草稿？')))draft.value.meaning=chosenCandidate.value.referenceMeaning}
function isStudioLocked(){return busy.value}
function hasStudioDraft(){return !!editing.value||!!draft.value.phrase.trim()||!!draft.value.meaning.trim()||!!draft.value.sourceExampleId}
defineExpose({isStudioLocked,hasStudioDraft});
const visible=computed(()=>report.value?.items.filter(r=>showArchived.value||!r.archivedAt)??[]);
const selectedSource=computed(()=>report.value?.sources.find(s=>s.id===draft.value.sourceExampleId)?.text??(editing.value?.sourceExampleId===draft.value.sourceExampleId?editing.value?.sourceText:null));
const sourceMissing=computed(()=>!!draft.value.sourceExampleId&&!report.value?.sources.some(s=>s.id===draft.value.sourceExampleId));
const base='/api/words/'+encodeURIComponent(props.wordId)+'/senses/'+encodeURIComponent(props.senseId)+'/collocations';
async function request<T>(path='',init?:RequestInit):Promise<T>{
 const r=await fetch(base+path,{...init,headers:{'Content-Type':'application/json'}});
 const data=await r.json().catch(()=>null);
 if(!r.ok)throw Error(Array.isArray(data?.message)?data.message.join('；'):data?.message||'搭配请求失败');
 return data;
}
async function run(fn:()=>Promise<void>){if(busy.value)return;busy.value=true;error.value='';try{await fn()}catch(e){error.value=e instanceof Error?e.message:'操作失败'}finally{busy.value=false}}
async function load(){report.value=await request<Report>()}
function toggle(){opened.value=!opened.value;if(opened.value)void run(load)}
function reset(){editing.value=null;chosenCandidate.value=null;draft.value=blank()}
function edit(row:Item){chosenCandidate.value=null;editing.value=row;draft.value={phrase:row.phrase,meaning:row.meaning,kind:row.kind,sourceExampleId:row.sourceExampleId??''}}
function save(){void run(async()=>{
 if(!report.value||props.archived||report.value.archived)return;
 const old=editing.value;
 await request(old?'/'+encodeURIComponent(old.id):'',{method:old?'PATCH':'POST',body:JSON.stringify({...draft.value,sourceExampleId:draft.value.sourceExampleId||undefined,senseFingerprint:report.value.fingerprint,...(old?{version:old.version}:{})})});
 reset();await load();
})}
function archive(row:Item){void run(async()=>{
 if(!report.value||props.archived||report.value.archived)return;
 if(!row.archivedAt&&!window.confirm('归档这条搭配？之后可恢复。'))return;
 await request('/'+encodeURIComponent(row.id)+'/archive',{method:'PATCH',body:JSON.stringify({senseFingerprint:report.value.fingerprint,version:row.version,archived:!row.archivedAt})});
 if(editing.value?.id===row.id)reset();
 await load();
})}
function scoreLabel(s:Score){return s.attempts?s.correct+' / '+s.attempts+' · '+Math.round((s.accuracy??0)*100)+'%':'暂无作答'}
function dateLabel(s:string|null){return s?new Date(s).toLocaleString():'—'}
function statusLabel(status:Diagnostic['status']){return ({paused:'暂停复习',new:'待学习',due:'已到期',scheduled:'已安排复习'})[status]}
function setMastery(row:Item,event:Event){void run(async()=>{
 if(!report.value||props.archived||report.value.archived||row.archivedAt)return;
 const mastery=(event.target as HTMLSelectElement).value;
 await request('/'+encodeURIComponent(row.id)+'/mastery',{method:'PATCH',body:JSON.stringify({mastery,version:row.version,senseFingerprint:report.value.fingerprint})});await load();
})}
function kindLabel(kind:Kind){return kinds.find(k=>k.value===kind)?.label??kind}
</script>
<template>
 <section class="collocation-library">
  <button type="button" class="quiet" :aria-expanded="opened" :disabled="busy" @click="toggle">{{opened?'收起搭配库':'搭配与固定短语'}}</button>
  <template v-if="opened">
   <p class="sub">围绕 {{wordText}} 的当前具体义项积累词块。出处可关联已有有效例句；具体用法和释义由你确认。</p>
   <p v-if="error" role="alert">{{error}} <button type="button" class="quiet" :disabled="busy" @click="run(load)">刷新</button></p>
   <p v-if="busy" role="status" class="sub">正在处理…</p>
   <template v-if="report">
    <div class="row"><span class="sub">{{report.items.filter(r=>!r.archivedAt).length}} 条有效搭配</span><label class="sub"><input type="checkbox" v-model="showArchived"> 显示归档</label><button class="quiet" type="button" :disabled="busy" @click="run(load)">刷新</button></div>
    <CollocationProductionHistory v-if="!managementOnly" :word-id="wordId" :sense-id="senseId" />
    <section v-if="!managementOnly" class="chunk-diagnostics" aria-label="搭配学习概况">
     <strong>学习概况</strong>
     <div class="chunk-metrics"><div><strong>{{report.summary.due}}</strong><span>已到期</span></div><div><strong>{{report.summary.newCount}}</strong><span>待学习</span></div><div><strong>{{report.summary.scheduled}}</strong><span>已安排</span></div><div><strong>{{report.summary.recallPracticed}} / {{report.summary.active}}</strong><span>已练回忆</span></div></div>
     <p class="sub">填空覆盖 {{report.summary.clozePracticed}} / {{report.summary.active}} · 辨析覆盖 {{report.summary.contrastPracticed}} / {{report.summary.active}} · 造句覆盖 {{report.summary.productionPracticed}} / {{report.summary.active}}；统计截至 {{dateLabel(report.asOf)}}，仅当前有效搭配计入概况。</p>
    </section>
    <div v-if="readingRows.length" class="reading-selection">
     <div class="row"><strong>搭配定向阅读</strong><span class="sub">已选 {{selectedReadingRows.length}} / 8 条</span><button type="button" :disabled="busy||hasStudioDraft()||!selectedReadingLocation" @click="openReading(selectedReadingRows.map(row=>row.phrase))">寻找新语境</button><button v-if="selectedReadingRows.length" type="button" class="quiet" :disabled="busy" @click="selectedReadingIds=[]">清空选择</button></div>
     <p class="sub">勾选已收藏的搭配，匹配含任一完整表达的尚未开启读物，优先按词汇难度推荐。最多8项且目标总长不超过500字符；仅支持连续英文词形，命中后仍需核对义项。</p>
     <p v-if="hasStudioDraft()" class="sub">请先保存或清空搭配编辑草稿，再前往阅读。</p>
    </div>
    <article v-for="row in visible" :key="row.id" class="chunk">
     <span class="sub">{{kindLabel(row.kind)}}{{row.archivedAt?' · 已归档':''}}</span><strong>{{row.phrase}}</strong><span>{{row.meaning}}</span>
     <div v-if="readingRows.some(item=>item.id===row.id)" class="row">
      <label><input type="checkbox" :checked="selectedReadingIds.includes(row.id)" :disabled="busy||!canSelectReading(row)" @change="toggleReading(row,($event.target as HTMLInputElement).checked)"> 加入定向阅读</label>
      <button type="button" class="quiet" :disabled="busy||hasStudioDraft()" @click="openReading([row.phrase])">找新语境</button>
     </div>
     <div v-if="!managementOnly" class="chunk-evidence">
      <p class="sub">{{statusLabel(row.diagnostic.status)}}<template v-if="row.reviewDueAt"> · {{row.diagnostic.status==='paused'?'原计划':'下次'}} {{dateLabel(row.reviewDueAt)}}</template></p>
      <div class="chunk-score"><span>语境填空</span><strong>{{scoreLabel(row.diagnostic.cloze)}}</strong></div>
      <progress v-if="row.diagnostic.cloze.attempts" :value="row.diagnostic.cloze.correct" :max="row.diagnostic.cloze.attempts" aria-label="语境填空正确率"/>
      <div class="chunk-score"><span>中译英回忆</span><strong>{{scoreLabel(row.diagnostic.recall)}}</strong></div>
      <progress v-if="row.diagnostic.recall.attempts" :value="row.diagnostic.recall.correct" :max="row.diagnostic.recall.attempts" aria-label="中译英回忆正确率"/>
      <div class="chunk-score"><span>搭配辨析</span><strong>{{scoreLabel(row.diagnostic.contrast)}}</strong></div>
      <progress v-if="row.diagnostic.contrast.attempts" :value="row.diagnostic.contrast.correct" :max="row.diagnostic.contrast.attempts" aria-label="搭配辨析正确率"/>
      <div class="chunk-score"><span>造句词块命中</span><strong>{{scoreLabel(row.diagnostic.production)}}</strong></div>
      <progress v-if="row.diagnostic.production.attempts" :value="row.diagnostic.production.correct" :max="row.diagnostic.production.attempts" aria-label="造句目标词块命中率"/>
      <p v-if="row.diagnostic.production.attempts" class="sub">仅词面命中证据，不代表语法或表达正确。</p>
      <details><summary class="sub">记忆模型与历史证据</summary>
       <template v-if="row.diagnostic.memory"><p>FSRS 估算当前回忆概率：{{Math.round(row.diagnostic.memory.retrievability*100)}}%</p><p class="sub">稳定性 {{row.diagnostic.memory.stability.toFixed(2)}} 天 · 难度 {{row.diagnostic.memory.difficulty.toFixed(2)}} · 复习 {{row.diagnostic.memory.reps}} 次 · 遗忘 {{row.diagnostic.memory.lapses}} 次</p><p class="sub">最后复习 {{dateLabel(row.diagnostic.memory.lastReviewedAt)}}。估算值随时间变化，由自评记录推算。</p></template><p v-else class="sub">暂无 FSRS 记忆估算，请完成自评复习。</p>
       <p class="sub">最近填空 {{dateLabel(row.diagnostic.cloze.lastAnsweredAt)}} · 最近中译英 {{dateLabel(row.diagnostic.recall.lastAnsweredAt)}} · 最近辨析 {{dateLabel(row.diagnostic.contrast.lastAnsweredAt)}} · 最近造句 {{dateLabel(row.diagnostic.production.lastAnsweredAt)}}</p>
       <p class="sub">旧版本已答 {{row.diagnostic.historicalAttempts}} 次（保留历史，排除出当前成绩）；客观题分数与自评记忆估算独立。</p>
      </details>
     </div>
     <details v-if="row.sourceText"><summary class="sub">例句出处{{row.sourceExample?.sourceLabel?' · '+row.sourceExample.sourceLabel:''}}{{row.sourceExample?.archivedAt?' · 来源已归档':''}}</summary><p>{{row.sourceText}}</p><p v-if="row.sourceExample?.sourceLocation" class="sub">{{row.sourceExample.sourceLocation}}</p></details>
     <span v-else-if="row.corpusEvidence" class="sub">OANC 参考：{{row.corpusEvidence.headword}} · {{row.corpusEvidence.partner}} · {{row.corpusEvidence.count}} 次（收藏时确认）</span>
     <span v-else class="sub">人工录入</span>
     <label v-if="!managementOnly&&!archived&&!report.archived&&!row.archivedAt">搭配掌握度（自评，独立于 FSRS） <select :value="row.mastery" :disabled="busy" @change="setMastery(row,$event)"><option value="NEW">½ 星 · 待学</option><option value="PASSIVE">1 星 · 能理解</option><option value="LEARNING">2 星 · 正在运用</option><option value="ACTIVE">3 星 · 能主动使用</option></select></label>
     <div v-if="!archived&&!report.archived" class="row"><button v-if="!row.archivedAt" class="quiet" type="button" :disabled="busy" @click="edit(row)">编辑</button><button class="quiet" type="button" :disabled="busy" @click="archive(row)">{{row.archivedAt?'恢复':'归档'}}</button></div>
    </article>
    <p v-if="!visible.length" class="sub">当前没有搭配记录。</p>
    <details v-if="!archived&&!report.archived" class="candidate-list"><summary>从已有例句提取候选（{{report.candidates.length}}）</summary>
     <p class="sub">优先采用词头与词性一致的课程词块；重复片段仅表示原文多次出现。含义、分类与义项对应关系仍需人工核对。{{report.candidateScanLimited?'本次只扫描前 100 条例句。':''}}</p>
     <p v-if="!report.candidates.length" class="sub">暂无候选，可手动录入或补充义项例句。</p>
     <article v-for="c in report.candidates" :key="c.phrase" class="chunk">
      <strong>{{c.phrase}}</strong><span class="sub">{{c.kind==='editorial'?'课程参考词块':'重复原文片段'}} · {{c.occurrences}} 个不同原文</span>
      <p v-if="c.referenceMeaning" class="sub">参考含义：{{c.referenceMeaning}} · {{c.referenceLevel}} · {{c.referenceLabel}}</p><p>{{c.sourceText}}</p>
      <button class="quiet" type="button" :disabled="busy" @click="chooseCandidate(c)">填入待核对草稿</button>
     </article>
    </details>
    <form v-if="!archived&&!report.archived" @submit.prevent="save">
     <strong>{{editing?'编辑搭配':'新增搭配'}}</strong>
     <label>类型<select v-model="draft.kind" :disabled="busy"><option v-for="k in kinds" :key="k.value" :value="k.value">{{k.label}}</option></select></label>
     <label>英文搭配<input v-model="draft.phrase" required maxlength="200" :disabled="busy" placeholder="例如 make a decision"></label>
     <p v-if="chosenCandidate?.referenceMeaning&&draft.phrase===chosenCandidate.phrase" class="sub">参考含义：{{chosenCandidate.referenceMeaning}} <button type="button" class="quiet" :disabled="busy" @click="useReference">采用参考含义</button></p>
     <label>具体含义<textarea v-model="draft.meaning" required maxlength="1000" rows="2" :disabled="busy"></textarea></label>
     <label>关联出处<select v-model="draft.sourceExampleId" :disabled="busy"><option value="">人工录入（无关联出处）</option><option v-if="sourceMissing" :value="draft.sourceExampleId">保留原有出处</option><option v-for="source in report.sources" :key="source.id" :value="source.id">{{source.text.slice(0,100)}}</option></select></label>
     <p v-if="selectedSource" class="sub">{{selectedSource}}</p>
     <p class="sub">关联的原文必须含完整搭配；变形、拆分式短语可人工维护。</p>
     <div class="row"><button type="submit" :disabled="busy||!draft.phrase.trim()||!draft.meaning.trim()">保存</button><button v-if="editing||chosenCandidate" type="button" class="quiet" :disabled="busy" @click="reset">清空草稿</button></div>
    </form>
   </template>
  </template>
 </section>
</template>
<style scoped>
.collocation-library{margin:10px 0;overflow-wrap:anywhere}.chunk-diagnostics,.chunk-evidence{border:1px solid #8884;border-radius:8px;padding:10px;margin:6px 0}.chunk-metrics{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:8px;margin-top:8px}.chunk-metrics div{display:grid;gap:3px}.chunk-metrics span,.chunk-score{font-size:.85rem}.chunk-score{display:flex;justify-content:space-between;flex-wrap:wrap;gap:6px;margin:5px 0}.chunk-evidence progress{width:100%;height:6px}.chunk{display:grid;gap:4px;padding:10px 0;border-top:1px solid #8884}.collocation-library form,.collocation-library form label{display:grid;gap:6px}.collocation-library form{border-top:1px solid #8884;padding-top:10px}.collocation-library .row{flex-wrap:wrap}.collocation-library select,.collocation-library input:not([type=checkbox]),.collocation-library textarea{width:100%;min-width:0;box-sizing:border-box}
.reading-selection{border-top:1px solid #8884;padding:10px 0}.reading-selection p{margin:6px 0}.reading-selection .row{gap:8px}</style>
