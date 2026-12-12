<script setup lang="ts">
import LoadingSkeleton from '../../../components/LoadingSkeleton.vue';
import {computed,onMounted,onUnmounted,ref,watch} from 'vue';
import {relatedCandidates} from '../model/related-vocabulary';
type Word={id:string;text:string;normalized:string;part:string;meaning:string;mastery:string;example:string};
type Member={id:string;text:string;normalized:string;part:string;meaning:string;example:string;collocation:string;source:string;personal:Word|null};
type Family={id:string;root:string;label:string;source:string;members:Member[];more:number};
type Relation={id:string;base:string;derived:string;affix:string;familyId:string|null;evidence:'accepted'|'stale'|'excluded';other:string;otherWord:Word|null};
type Collocation={id:string;phrase:string;meaning:string;kind:string;sourceText:string|null};
type Sense={id:string;part:string;meaning:string;example:string;mastery:string;collocations:Collocation[];more:number};
type SemanticGroup={id:string;title:string;kind:'confusable'|'semantic'|'intensity'|'register';words:string[]};
type Graph={semantic:SemanticGroup[];normalized:string;focus:Word|null;found:boolean;families:Family[];relations:Relation[];senses:Sense[];limits:{families:boolean;relations:boolean;senses:boolean}};
type SearchHit={normalized:string;text:string;mastery:string|null};
const props=defineProps<{initialWord:string;allowPractice:boolean;embedded?:boolean;revision?:number}>();
const emit=defineEmits<{back:[];family:[id:string];practice:[id:string];semantic:[id:string,word:string]}>();
const query=ref(props.initialWord),hits=ref<SearchHit[]>([]),graph=ref<Graph|null>(null),loading=ref(false),searching=ref(false),error=ref(''),searchError=ref(''),selectedSense=ref(''),selectedMember=ref<Member|null>(null),selectedRelation=ref<Relation|null>(null);
const history=ref<string[]>([]),showKnown=ref(false),showAllRelated=ref(false);
const related=computed(()=>graph.value?relatedCandidates(graph.value):[]);
const relatedRows=computed(()=>{const rows=related.value.filter(r=>showKnown.value||r.state!=='known');return showAllRelated.value?rows:rows.slice(0,8)});
const relatedCount=computed(()=>related.value.filter(r=>showKnown.value||r.state!=='known').length);
const stateLabels={new:'生词',uncollected:'未收录',unassessed:'待核对掌握记录',known:'已认识'};
const levels:Record<string,string>={NEW:'½ 星',PASSIVE:'1 星',LEARNING:'2 星',ACTIVE:'3 星'};
const sense=computed(()=>graph.value?.senses.find(s=>s.id===selectedSense.value));
let active=true,epoch=0,searchEpoch=0;
let requestedWord=props.initialWord;
async function read<T>(path:string){const r=await fetch('/api/vocabulary-graph'+path);if(!r.ok){const d=await r.json();throw Error(d.message||'读取失败')}return await r.json() as T}
async function search(){
 const token=++searchEpoch;searchError.value='';hits.value=[];const q=query.value.trim();if(!q){searching.value=false;return}
 searching.value=true;
 try{const rows=await read<SearchHit[]>('/search?q='+encodeURIComponent(q));if(active&&token===searchEpoch)hits.value=rows}
 catch(e){if(active&&token===searchEpoch)searchError.value=e instanceof Error?e.message:'搜索失败'}finally{if(active&&token===searchEpoch)searching.value=false}
}
async function open(word:string,remember=true){
 if(!word.trim())return false;requestedWord=word;const token=++epoch;searchEpoch++;searching.value=false;hits.value=[];searchError.value='';loading.value=true;error.value='';
 try{const data=await read<Graph>('?word='+encodeURIComponent(word));if(!active||token!==epoch)return false;
  if(!data.found){error.value='未找到该词的个人词条、词族或辨析课程记录。';return false}
  if(remember&&graph.value&&graph.value.normalized!==data.normalized)history.value=[...history.value.slice(-19),graph.value.normalized];
  graph.value=data;query.value=data.normalized;hits.value=[];selectedSense.value=data.senses[0]?.id||'';selectedMember.value=null;selectedRelation.value=null;showAllRelated.value=false;return true;
 }catch(e){if(active&&token===epoch)error.value=e instanceof Error?e.message:'读取失败';return false}finally{if(active&&token===epoch)loading.value=false}
}
async function previous(){const word=history.value.at(-1);if(!word||loading.value)return;if(await open(word,false))history.value=history.value.slice(0,-1)}
function chooseMember(member:Member){selectedMember.value=member;selectedRelation.value=null;selectedSense.value=''}
function chooseRelation(relation:Relation){selectedRelation.value=relation;selectedMember.value=null;selectedSense.value=''}
function chooseSense(id:string){selectedSense.value=id;selectedMember.value=null;selectedRelation.value=null}
watch(()=>props.revision,()=>{if(props.embedded&&requestedWord)void open(requestedWord,false)});
onMounted(()=>{if(props.initialWord)void open(props.initialWord,false)});onUnmounted(()=>{active=false;epoch++;searchEpoch++});
</script>
<template>
<section class="graph-panel" aria-label="词汇知识图谱">
 <div class="section-title"><div><h2>词汇知识图谱</h2><p class="sub">以单词为中心，按证据展开关联知识。</p></div><button type="button" class="quiet" @click="emit('back')">{{embedded?'收起关联探索':'返回词族工作台'}}</button></div>
 <form class="row graph-controls" @submit.prevent="search"><input v-model="query" maxlength="100" placeholder="输入英文词头" aria-label="搜索词头"><button type="submit" :disabled="searching||loading||!query.trim()">搜索词头</button><button type="button" class="quiet" :disabled="loading||!query.trim()" @click="open(query)">直接定位</button><button type="button" class="quiet" :disabled="loading||!history.length" @click="previous">返回上一词</button></form>
 <p v-if="searchError" role="alert" class="error">{{searchError}}</p><p v-if="searching" class="sub">搜索中…</p><div v-if="hits.length" class="row graph-controls"><button v-for="hit in hits" :key="hit.normalized" type="button" class="quiet" :disabled="loading" @click="open(hit.normalized)">{{hit.text}} · {{hit.mastery?levels[hit.mastery]||hit.mastery:'未收录'}}</button></div>
 <p v-if="error" role="alert" class="error">{{error}}</p><LoadingSkeleton v-if="loading&&!graph" layout="list" label="正在读取关联知识" /><LoadingSkeleton v-else-if="loading" layout="lines" :rows="1" label="正在读取关联词，当前显示上次图谱"/>
 <template v-if="graph">
  <div v-if="history.length" class="graph-trail"><span class="sub">探索路径</span><span v-for="(term,i) in history.slice(-4)" :key="i+term">{{term}} →</span><strong>{{graph.focus?.text||graph.normalized}}</strong></div>
  <section class="related-learning" aria-label="关联词汇学习清单"><div class="row graph-controls"><h3>关联词汇学习清单</h3><span class="sub">{{related.filter(r=>r.state==='new').length}} 生词 · {{related.filter(r=>r.state==='uncollected').length}} 未收录 · {{related.filter(r=>r.state==='unassessed').length}} 待核对</span><label><input v-model="showKnown" type="checkbox"> 含已认识</label></div><p class="sub">优先展示已有生词、未收录词及教学分组中的待核对词。每个词保留独立掌握记录；多个关联出处合并显示。</p><p v-if="!relatedRows.length" class="sub">此范围暂无关联待学词。</p><div class="related-list"><article v-for="item in relatedRows" :key="item.key"><div><strong lang="en">{{item.text}}</strong> <span class="sub">{{item.part}} · {{stateLabels[item.state]}}</span><p v-if="item.meaning">{{item.meaning}}</p><small>{{item.sources.join('；')}}</small></div><button class="quiet" type="button" :disabled="loading" @click="open(item.key)">展开 →</button></article></div><button v-if="relatedCount>8" type="button" class="quiet" @click="showAllRelated=!showAllRelated">{{showAllRelated?'收起':'查看全部 '+relatedCount+' 词'}}</button><p class="sub">仅使用当前图谱已返回的有限关联；教学辨析分组不等同同义词，资料变化的派生关系不进入此清单。</p></section>
  <div class="graph-map">
   <div class="graph-center"><span class="sub">中心词</span><h3 lang="en">{{graph.focus?.text||graph.normalized}}</h3><p>{{graph.focus?.part||'词性待补'}} · {{graph.focus?.mastery?levels[graph.focus.mastery]||graph.focus.mastery:'个人词库未收录'}}</p><p>{{graph.focus?.meaning||'查看关联知识资料'}}</p><p v-if="graph.focus?.example" lang="en">{{graph.focus.example}}</p></div>
   <div class="graph-branches">
    <section class="branch"><h3>词族成员</h3><p class="sub">同族关系 · 项目原创或人工维护</p><p v-if="!graph.families.length" class="sub">暂无词族</p>
     <article v-for="family in graph.families" :key="family.id" class="branch-group"><div class="row graph-controls"><strong>{{family.root}} · {{family.label}}</strong><button v-if="allowPractice" type="button" class="quiet" @click="emit('family',family.id)">查看词族</button></div><div class="nodes"><button v-for="member in family.members" :key="member.id" type="button" class="quiet node" :aria-pressed="selectedMember?.id===member.id" @click="chooseMember(member)"><strong>{{member.text}}</strong><small>{{member.part}} · {{member.personal?levels[member.personal.mastery]||member.personal.mastery:'未收录'}}</small></button></div><p v-if="family.more" class="sub">另有 {{family.more}} 个成员，请在词族工作台查看。</p></article>
     <p v-if="graph.limits.families" class="sub">当前最多显示六个词族。</p>
    </section>
    <section class="branch"><h3>确认派生关系</h3><p class="sub">用户审核证据 · 有方向的词基与派生词</p><p v-if="!graph.relations.length" class="sub">暂无人工确认关系</p><div class="nodes"><button v-for="relation in graph.relations" :key="relation.id" type="button" class="quiet node" :aria-pressed="selectedRelation?.id===relation.id" @click="chooseRelation(relation)"><strong>{{relation.base}} → {{relation.derived}}</strong><small>{{relation.affix}} · {{relation.evidence==='accepted'?'已确认':'资料变化，待核对'}}</small></button></div><p v-if="graph.limits.relations" class="sub">当前最多显示十二条关系。</p></section>
    <section class="branch"><h3>个人义项</h3><p class="sub">独立词性、释义与掌握度</p><p v-if="!graph.senses.length" class="sub">暂无有效个人义项</p><div class="nodes"><button v-for="item in graph.senses" :key="item.id" type="button" class="quiet node" :aria-pressed="selectedSense===item.id" @click="chooseSense(item.id)"><strong>{{item.part}} · {{item.meaning}}</strong><small>{{levels[item.mastery]||item.mastery}} · {{item.collocations.length+item.more}} 条搭配</small></button></div><p v-if="graph.limits.senses" class="sub">当前最多显示八个义项。</p></section>
   </div>
  </div>
  <article v-if="graph.semantic.length" class="graph-detail"><h3>语义场、程度与语域</h3><p class="sub">项目原创教学分组 · 同组不代表完全同义</p><div v-for="group in graph.semantic" :key="group.id" class="branch-group"><div class="row graph-controls"><strong>{{group.title}}</strong><span class="sub">{{group.kind==='intensity'?'程度辨析':group.kind==='register'?'语域辨析':group.kind==='confusable'?'易混词':'语义场'}}</span><button v-if="!embedded" type="button" class="quiet" @click="emit('semantic',group.id,graph.normalized)">进入辨析课程</button></div><div class="row graph-controls"><button v-for="term in group.words" :key="term" type="button" class="quiet" :disabled="loading||term===graph.normalized" @click="open(term)">{{term}}</button></div></div></article>
  <article v-if="selectedMember" class="graph-detail"><h3>{{selectedMember.text}} · {{selectedMember.part}}</h3><p>{{selectedMember.meaning}}</p><p v-if="selectedMember.collocation" lang="en">{{selectedMember.collocation}}</p><p v-if="selectedMember.example" lang="en">{{selectedMember.example}}</p><p v-else class="sub">例句待补</p><p class="sub">{{selectedMember.source==='manual'?'人工维护':'项目原创'}}</p><button type="button" :disabled="loading" @click="open(selectedMember.normalized)">以此词为中心展开</button></article>
  <article v-else-if="selectedRelation" class="graph-detail"><h3>{{selectedRelation.base}} → {{selectedRelation.derived}}</h3><p>{{selectedRelation.affix}} · {{selectedRelation.evidence==='accepted'?'审核资料一致':'历史审核记录，当前资料已变化，需重新核对'}}</p><p v-if="selectedRelation.otherWord">{{selectedRelation.otherWord.part}} · {{selectedRelation.otherWord.meaning}}</p><div class="row graph-controls"><button type="button" :disabled="loading" @click="open(selectedRelation.other)">展开 {{selectedRelation.other}}</button><button v-if="allowPractice&&selectedRelation.familyId" type="button" class="quiet" @click="emit('family',selectedRelation.familyId)">查看所属词族</button></div></article>
  <article v-else-if="sense" class="graph-detail"><h3>{{sense.part}} · {{sense.meaning}}</h3><p v-if="sense.example" lang="en">{{sense.example}}</p><p class="sub">当前有效搭配 · 仅属于此义项版本</p><div v-if="sense.collocations.length" class="collocation-nodes"><div v-for="item in sense.collocations" :key="item.id" class="collocation"><strong lang="en">{{item.phrase}}</strong><p>{{item.meaning}}</p><p v-if="item.sourceText" class="sub" lang="en">{{item.sourceText}}</p></div></div><p v-else class="sub">暂无有效搭配。</p><p v-if="sense.more" class="sub">另有 {{sense.more}} 条搭配，可在个人义项搭配库查看。</p></article>
  <p class="sub">图谱是局部只读视图：不同词族成员不自动视为直接派生，词性和掌握度保持独立。仅显示已确认派生关系，旧义项、归档搭配及未审核拼写候选排除。</p>
 </template>
 <p v-else-if="!loading&&!error" class="sub">搜索词头或从词族进入图谱。</p>
</section>
</template>
<style scoped>
.graph-trail{display:flex;flex-wrap:wrap;gap:6px;font-size:12px;align-items:center;margin:8px 0}.related-learning{border:1px solid #e3e7ee;border-radius:10px;padding:12px;margin:12px 0;min-width:0}.related-learning h3{margin:0;font-size:15px}.related-learning label{display:flex;gap:5px;align-items:center;margin:0}.related-learning label input{width:auto}.related-list{display:grid;gap:0}.related-list article{display:flex;justify-content:space-between;align-items:start;gap:10px;padding:8px 0;border-bottom:1px solid #e3e7ee;overflow-wrap:anywhere}.related-list article>div{min-width:0}.related-list article p{margin:4px 0}.related-list small{color:#59677a;font-size:12px}.related-list button{flex-shrink:0}.graph-panel{min-width:0}.graph-controls{flex-wrap:wrap;align-items:center;gap:8px;margin:8px 0}.graph-map{margin:18px 0}.graph-center{max-width:450px;margin:auto;text-align:center;border:1px solid #8887;border-radius:12px;padding:14px;overflow-wrap:anywhere}.graph-center h3{font-size:1.5rem;margin:5px 0}.graph-center p{margin:6px 0}.graph-branches{position:relative;display:grid;grid-template-columns:repeat(3,minmax(0,1fr));gap:12px;padding-top:28px}.graph-branches::before{content:"";position:absolute;top:0;left:50%;height:14px;border-left:1px solid #8888}.graph-branches::after{content:"";position:absolute;top:14px;left:16.66%;right:16.66%;border-top:1px solid #8888}.branch{position:relative;border:1px solid #8884;border-radius:10px;padding:10px;min-width:0;overflow-wrap:anywhere}.branch::before{content:"";position:absolute;top:-14px;height:14px;left:50%;border-left:1px solid #8888}.branch h3{font-size:1rem;margin:0}.branch-group{border-top:1px solid #8884;margin-top:8px;padding-top:8px}.nodes{display:grid;gap:5px}.node{display:grid;gap:3px;text-align:left;white-space:normal;min-width:0;overflow-wrap:anywhere}.node[aria-pressed=true]{outline:2px solid currentColor;outline-offset:-2px}.graph-detail{border:1px solid #8884;border-radius:10px;padding:12px;overflow-wrap:anywhere}.collocation-nodes{display:grid;grid-template-columns:repeat(auto-fit,minmax(150px,1fr));gap:8px}.collocation{border:1px solid #8884;border-radius:8px;padding:8px}.collocation p{margin:5px 0}.error{color:#b42318}@media(max-width:800px){.graph-branches{grid-template-columns:1fr;padding-top:12px}.graph-branches::before,.graph-branches::after,.branch::before{display:none}}
</style>
