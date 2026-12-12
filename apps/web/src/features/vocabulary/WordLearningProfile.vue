<script setup lang="ts">
import LoadingSkeleton from '../../shared/components/LoadingSkeleton.vue';
import {computed,onMounted,onBeforeUnmount,ref,watch} from 'vue';
import WordLifecycle from './WordLifecycle.vue';
type Gap={kind:'meaning'|'recall'|'senseReview'|'example'|'collocation'|'context'|'output'|'senses';senseId?:string;count?:number;reason?:'due'|'fresh'|'risk'|'unobserved'};
type Chunk={id:string;phrase:string;meaning:string;mastery:string;reviewDueAt:string|null;breadthDueAt:string|null};
type Sense={id:string;part:string;meaning:string;example:string;mastery:string;reviewDueAt:string|null;breadthDueAt:string|null;collocationTotal:number;collocations:Chunk[]};
type Profile={gaps?:Gap[];word:{id:string;text:string;meaning:string;mastery:string;createdAt:string;updatedAt:string};asOf:string;from:string;knowledge:{senseTotal:number;senseKnown:number;collocationTotal:number;collocationKnown:number;items:Sense[]};recall:{days:number;missedDays:number;latestCorrect:boolean|null;latestAt:string|null;delayedSuccesses:number;latestGapDays:number|null;flagged:boolean};transfer:null|{counts:Record<string,number>;scenes:string[];stage:string;promotionAt:string|null;understoodAt:string|null;outputAt:string|null};reviewSchedule:null|{dueAt:string|null;reviews:number};breadthState:null|{dueAt:string|null;deferCount:number};recentDecisions:{id:string;action:string;before:string;after:string;createdAt:string;dueAt:string|null}[]};
const props=defineProps<{wordId:string;revision?:number;disabled?:boolean}>();
const emit=defineEmits<{edit:[]}>();
const lifecycleRefresh=ref(0);
const profile=ref<Profile|null>(null),busy=ref(false),error=ref(''),tab=ref<'knowledge'|'evidence'|'lifecycle'>('knowledge');
let epoch=0;
async function load(){const request=++epoch;busy.value=true;error.value='';if(profile.value?.word.id!==props.wordId)profile.value=null;try{const r=await fetch('/api/words/'+encodeURIComponent(props.wordId)+'/profile');if(!r.ok)throw Error('学习档案读取失败');const data=await r.json() as Profile;if(request===epoch&&data.word.id===props.wordId){profile.value=data;lifecycleRefresh.value++}}catch(e){if(request===epoch)error.value=e instanceof Error?e.message:'读取失败'}finally{if(request===epoch)busy.value=false}}
onMounted(load);watch(()=>[props.wordId,props.revision],load);onBeforeUnmount(()=>{epoch++});
const mastery=(key:string)=>({NEW:'生词',PASSIVE:'能理解',LEARNING:'正在运用',ACTIVE:'主动使用'} as Record<string,string>)[key]??key;
const format=(v:string|null|undefined)=>v?new Date(v).toLocaleString('zh-CN',{timeZone:'Asia/Shanghai',year:'numeric',month:'2-digit',day:'2-digit',hour:'2-digit',minute:'2-digit'}):'暂无';
const count=(key:string)=>profile.value?.transfer?.counts[key]??0;
const showAllGaps=ref(false);
const gaps=computed(()=>profile.value?.gaps??[]);
const gapTitle:Record<Gap['kind'],string>={meaning:'补充词头释义',recall:'定向回忆',senseReview:'指定义项复习',example:'补充语境例句',collocation:'指定义项下的搭配复习',context:'增加阅读理解证据',output:'增加主动表达证据',senses:'建立个人义项'};
function gapDescription(g:Gap){
 if(g.kind==='recall')return g.reason==='risk'?'近期首次回忆有失败线索。':g.reason==='due'?'单词回忆复习已到期。':'近90日尚无首次回忆样本，可做一次自评。';
 if(g.kind==='senseReview')return '共有 '+g.count+' 个具备例句且到期或可新增的义项，优先进入一个'+(g.reason==='due'?'已到期':'新')+'义项。';
 if(g.kind==='collocation')return '该义项下有 '+g.count+' 个到期或可新增的有效搭配；进入后选择搭配与固定短语。';
 if(g.kind==='example')return '有 '+g.count+' 个义项缺少主例句，进入指定义项补例句。';
 if(g.kind==='context')return '近期升星后尚缺后续理解或回忆记录；在阅读中自然复现。';
 if(g.kind==='output')return '近期理解或回忆后尚缺后续表达记录；在对话中尝试使用。';
 if(g.kind==='senses')return '当前暂无独立个人义项，可在词库缺口工作台选择建卡。';
 return '先补充可学习的个人释义。';
}
function gapRoute(g:Gap){
 if(g.kind==='recall')return {name:'practice',query:{word:props.wordId}};
 if(g.kind==='senseReview'||g.kind==='example'||g.kind==='collocation')return {name:'practice',query:{kind:'review',limit:g.kind==='collocation'?'10':'1',sense:g.senseId,bank:null}};
 if(g.kind==='context')return {name:'reading-lab',query:{targets:profile.value?.word.text}};
 if(g.kind==='output')return {name:'chat'};
 return {name:'banks',query:{gaps:'1'}};
}
</script>
<template>
<section class="word-learning-profile" aria-label="个人词汇知识档案">
 <div class="profile-heading"><div><h3>个人词汇知识档案</h3><p class="sub">个人知识与实际学习证据 · 北京时间</p></div><button class="quiet" :disabled="busy||disabled" @click="load">刷新档案</button></div>
 <p v-if="error" role="alert" class="notice error">{{error}}</p>
 <LoadingSkeleton v-if="busy&&!profile" layout="list" label="正在读取档案" /><LoadingSkeleton v-else-if="busy" layout="lines" :rows="1" label="正在刷新学习档案"/>
 <template v-if="profile">
  <div class="profile-metrics"><div><span>当前词头</span><b>{{mastery(profile.word.mastery)}}</b></div><div><span>义项已理解 / 总数</span><b>{{profile.knowledge.senseKnown}} / {{profile.knowledge.senseTotal}}</b></div><div><span>搭配已理解 / 总数</span><b>{{profile.knowledge.collocationKnown}} / {{profile.knowledge.collocationTotal}}</b></div><div><span>90日首次回忆成功</span><b>{{profile.recall.days?(profile.recall.days-profile.recall.missedDays)+' / '+profile.recall.days:'暂无样本'}}</b></div></div>
  <p class="sub">速览复现 {{format(profile.breadthState?.dueAt)}} · 单词回忆复习 {{format(profile.reviewSchedule?.dueAt)}}。两套安排独立；词条收录于 {{format(profile.word.createdAt)}}。</p>
  <section class="profile-gap" aria-label="建议补学">
   <div class="profile-heading"><strong>下一步补学建议</strong><span class="sub">按当前档案生成 · 自主选择</span></div>
   <p v-if="!profile.gaps" class="sub">当前服务版本暂未提供补学建议，原有档案仍可查看。</p><p v-else-if="!gaps.length" class="sub">当前规则暂无建议任务；继续日常阅读与积累。</p>
   <article v-for="g in (showAllGaps?gaps:gaps.slice(0,2))" :key="g.kind" class="gap-action"><div><strong>{{gapTitle[g.kind]}}</strong><p class="sub">{{gapDescription(g)}}</p></div><button v-if="g.kind==='meaning'" type="button" class="quiet" :disabled="disabled" @click="emit('edit')">编辑释义</button><RouterLink v-else-if="!disabled" :to="gapRoute(g)">进入 →</RouterLink></article>
   <button v-if="gaps.length>2" type="button" class="quiet gap-more" @click="showAllGaps=!showAllGaps">{{showAllGaps?'收起建议':'更多建议（'+(gaps.length-2)+'）'}}</button>
   <p class="sub">建议使用已有训练与建卡入口，阅读按当前词条匹配现有读物，对话为模块入口；提交前由原有功能重新校验，未自动改变掌握度或复习计划。</p>
  </section>
  <div class="profile-tabs" role="group" aria-label="档案视图"><button class="quiet" :aria-pressed="tab==='knowledge'" @click="tab='knowledge'">个人义项与搭配</button><button class="quiet" :aria-pressed="tab==='evidence'" @click="tab='evidence'">学习证据</button><button class="quiet" :aria-pressed="tab==='lifecycle'" @click="tab='lifecycle'">习得轨迹</button></div>
  <template v-if="tab==='knowledge'">
   <p v-if="!profile.knowledge.senseTotal" class="sub">尚无个人独立义项，词典参考和词族图谱仍可在详情内查看。</p>
   <details v-for="s in profile.knowledge.items" :key="s.id" class="profile-sense"><summary>{{s.part}} {{s.meaning}} · {{mastery(s.mastery)}} · {{s.collocationTotal}} 个搭配</summary><p v-if="s.example" lang="en">{{s.example}}</p><p class="sub">义项复习 {{format(s.reviewDueAt)}} · 速览复现 {{format(s.breadthDueAt)}}</p><div v-for="c in s.collocations" :key="c.id" class="profile-chunk"><strong lang="en">{{c.phrase}}</strong> {{c.meaning}} · {{mastery(c.mastery)}}<p class="sub">搭配复习 {{format(c.reviewDueAt)}} · 速览复现 {{format(c.breadthDueAt)}}</p></div><p v-if="s.collocationTotal>s.collocations.length" class="sub">显示前 {{s.collocations.length}} 项；更多见原有义项管理。</p></details>
   <p v-if="profile.knowledge.senseTotal>profile.knowledge.items.length" class="sub">显示前20个有效义项，汇总包含全部有效记录。</p>
  </template>
  <template v-else-if="tab==='evidence'">
   <p class="sub">滚动90日 · 每日首次回忆与原始提交分别统计。</p><p>首次回忆观测 {{profile.recall.days}} 日，失败 {{profile.recall.missedDays}} 日；间隔至少7天成功 {{profile.recall.delayedSuccesses}} 次。<template v-if="profile.recall.latestCorrect!==null"> 最近首次回忆{{profile.recall.latestCorrect?'成功':'失败'}}（{{format(profile.recall.latestAt)}}）。</template></p>
   <template v-if="profile.transfer"><div class="profile-metrics"><div><span>速览升星</span><b>{{count('promotion')}}</b></div><div><span>阅读 / 故事查词</span><b>{{count('reading_lookup')}} / {{count('story_lookup')}}</b></div><div><span>阅读 / 故事理解自评</span><b>{{count('reading_understood')}} / {{count('story_understood')}}</b></div><div><span>对话 / 故事 / 人生含词</span><b>{{count('chat_used')}} / {{count('story_used')}} / {{count('life_used')}}</b></div></div><p class="sub">升星 {{format(profile.transfer.promotionAt)}} · 理解或回忆 {{format(profile.transfer.understoodAt)}} · 用户表达 {{format(profile.transfer.outputAt)}}。表达含词与理解自评仅为观测线索。</p></template><p v-else class="sub">暂无90日跨场景学习观测。</p>
   <details v-if="profile.recentDecisions.length"><summary>最近速览操作（最多10条）</summary><p v-for="d in profile.recentDecisions" :key="d.id" class="sub">{{format(d.createdAt)}} · {{d.action==='known'?'确认理解':'暂缓'}} · {{mastery(d.before)}} → {{mastery(d.after)}}</p></details>
  </template>
  <WordLifecycle v-else  :word-id="wordId" :revision="revision" :refresh-key="lifecycleRefresh"/>
  <div class="profile-actions"><RouterLink v-if="profile.word.meaning.trim()&&!disabled" :to="{name:'practice',query:{word:wordId}}">定向回忆 →</RouterLink><RouterLink v-if="!disabled" :to="{name:'progress',hash:'#vocabulary-transfer'}">跨场景证据总览 →</RouterLink></div>
  <p class="sub">已排除归档义项、归档及指纹失效搭配；档案只读，词头与义项、搭配掌握度分别记录。</p>
 </template>
</section>
</template>
<style scoped>
.word-learning-profile{display:grid;gap:9px;border-top:1px solid #8884;padding-top:10px;min-width:0}.profile-heading,.profile-tabs,.profile-actions{display:flex;align-items:center;gap:8px;flex-wrap:wrap}.profile-heading{justify-content:space-between}.word-learning-profile h3,.word-learning-profile p{margin:0}.profile-metrics{display:grid;grid-template-columns:repeat(4,minmax(0,1fr));gap:6px}.profile-metrics>div{display:grid;gap:4px;background:#8881;border-radius:6px;padding:8px;min-width:0;overflow-wrap:anywhere}.profile-metrics span{font-size:12px}.profile-tabs button[aria-pressed="true"]{background:#5268d8;color:white}.profile-sense{border-top:1px solid #8883;padding:8px 0}.profile-sense summary{cursor:pointer;overflow-wrap:anywhere}.profile-sense p,.profile-chunk{margin-top:5px}.profile-chunk{padding:6px 8px;background:#8881;font-size:13px;overflow-wrap:anywhere}.profile-actions a{font-size:13px}.profile-gap{display:grid;gap:8px;border:1px solid #8883;border-radius:8px;padding:10px}.gap-action{display:flex;align-items:center;justify-content:space-between;gap:8px;flex-wrap:wrap;border-top:1px solid #8883;padding:8px 0}.gap-action>div{flex:1;min-width:0}.gap-action a,.gap-action button{font-size:12px;white-space:nowrap}.gap-more{justify-self:start}@media(max-width:640px){.profile-metrics{grid-template-columns:repeat(2,minmax(0,1fr))}}
</style>
