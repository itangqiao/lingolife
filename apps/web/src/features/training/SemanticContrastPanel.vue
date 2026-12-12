<script setup lang="ts">
import LoadingSkeleton from '../../shared/components/LoadingSkeleton.vue';
import {computed,onMounted,onUnmounted,ref} from 'vue';
import RegisterRewritePanel from './RegisterRewritePanel.vue';
type Member={word:string;part:string;meaning:string;usage:string;collocation:string;example:string;translation:string;personal:{mastery:string;part:string;meaning:string}|null};
type Kind='confusable'|'semantic'|'intensity'|'register';
type Group={id:string;title:string;kind:Kind;summary:string;dimension:{label:string;note:string;items:[string,string][]}|null;members:Member[];questionCount:number;total:number;correct:number};
type Question={id:string;groupId:string;prompt:string;hint:string;options:string[]};
type Feedback={correct:boolean;answer:number;expected:string;explanation:string;example:string;translation:string};
const props=defineProps<{initialGroup?:string}>();
const emit=defineEmits<{back:[]}>();
const rewriteOpen=ref(false);
const groups=ref<Group[]>([]),selected=ref(props.initialGroup||''),loading=ref(true),busy=ref(false),error=ref(''),notice=ref(''),mode=ref<'study'|'quiz'>('study');
const queue=ref<Question[]>([]),index=ref(0),choice=ref<number|null>(null),attemptId=ref(''),feedback=ref<Feedback|null>(null),answered=ref(0),correct=ref(0);
const kind=ref<'all'|Kind>('all');
const kindLabels:Record<Kind,string>={confusable:'易混词',semantic:'语义场',intensity:'程度辨析',register:'语域辨析'};
const filtered=computed(()=>groups.value.filter(g=>kind.value==='all'||g.kind===kind.value));
const current=computed(()=>filtered.value.find(g=>g.id===selected.value));
function chooseKind(value:'all'|Kind){kind.value=value;if(!filtered.value.some(g=>g.id===selected.value))selected.value=filtered.value[0]?.id||''}
const question=computed(()=>queue.value[index.value]);
const levels:Record<string,string>={NEW:'½ 星',PASSIVE:'1 星',LEARNING:'2 星',ACTIVE:'3 星'};
let active=true;
async function api<T>(path:string,body?:unknown):Promise<T>{
 const r=await fetch('/api/semantic-contrast'+path,body===undefined?{}:{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify(body)});
 const d=await r.json();if(!r.ok)throw Error(Array.isArray(d.message)?d.message.join('；'):d.message||'读取失败');return d;
}
async function load(){
 loading.value=true;error.value='';
 try{const rows=await api<Group[]>('/groups');if(!active)return;groups.value=rows;if(!filtered.value.some(g=>g.id===selected.value))selected.value=filtered.value[0]?.id||''}
 catch(e){if(active)error.value=e instanceof Error?e.message:'读取失败'}finally{if(active)loading.value=false}
}
function resetQuestion(){choice.value=null;feedback.value=null;attemptId.value=crypto.randomUUID();error.value=''}
async function start(groupId:string){
 if(busy.value||loading.value)return;busy.value=true;error.value='';notice.value='';
 try{const rows=await api<Question[]>('/questions?groupId='+encodeURIComponent(groupId)+'&kind='+encodeURIComponent(kind.value));if(!active)return;if(!rows.length)throw Error('暂无练习题');queue.value=rows;index.value=0;answered.value=0;correct.value=0;resetQuestion();mode.value='quiz'}
 catch(e){if(active)error.value=e instanceof Error?e.message:'加载失败'}finally{if(active)busy.value=false}
}
async function submit(i:number){
 if(busy.value||feedback.value||!question.value||(choice.value!==null&&choice.value!==i))return;
 choice.value=i;busy.value=true;error.value='';
 try{const result=await api<Feedback>('/answers',{id:attemptId.value,questionId:question.value.id,selected:i});if(!active)return;feedback.value=result;answered.value++;if(result.correct)correct.value++}
 catch(e){if(active)error.value='提交失败，请重试同一选项：'+(e instanceof Error?e.message:'请求失败')}finally{if(active)busy.value=false}
}
function next(){if(!feedback.value||busy.value)return;index.value++;resetQuestion()}
function canLeave(){return !busy.value&&(mode.value!=='quiz'||!question.value||window.confirm('结束当前练习？已提交的答题记录会保留。'))}
function finish(){if(!canLeave())return;mode.value='study';notice.value='本轮已提交 '+answered.value+' 题，答对 '+correct.value+' 题。';void load()}
function back(){if(canLeave())emit('back')}
onMounted(()=>void load());onUnmounted(()=>active=false);
</script>
<template>
<RegisterRewritePanel v-if="rewriteOpen" @back="rewriteOpen=false"/>
<section v-else class="semantic-panel" aria-label="近义词辨析与语义场">
 <div class="section-title"><div><h2>近义词辨析与语义场</h2><p class="sub">在具体语境中选择恰当的词，比较用法和搭配。</p></div><button type="button" class="quiet" :disabled="busy" @click="back">返回</button></div>
 <p v-if="error" class="error" role="alert">{{error}}</p><p v-if="notice" class="sub" role="status">{{notice}}</p>
 <template v-if="mode==='study'">
  <div class="row contrast-controls"><label>训练类别 <select :value="kind" :disabled="busy||loading" @change="chooseKind(($event.target as HTMLSelectElement).value as 'all'|Kind)"><option value="all">全部课程</option><option v-for="(label,key) in kindLabels" :key="key" :value="key">{{label}}</option></select></label><button type="button" :disabled="busy||loading||!filtered.length" @click="start('all')">当前类别混合练习</button><button type="button" class="quiet" :disabled="busy||loading" @click="rewriteOpen=true">情景表达改写</button><button type="button" class="quiet" :disabled="busy||loading" @click="load">刷新</button></div>
  <LoadingSkeleton v-if="loading&&!groups.length" layout="list" label="正在读取辨析课程" /><LoadingSkeleton v-else-if="loading" layout="lines" :rows="1" label="正在刷新辨析课程，保留上次结果"/>
  <div class="contrast-layout">
   <nav class="contrast-groups" aria-label="辨析组"><button v-for="group in filtered" :key="group.id" type="button" class="quiet" :disabled="busy||loading" :aria-pressed="selected===group.id" @click="selected=group.id"><strong>{{group.title}}</strong><small>{{group.members.map(m=>m.word).join(' / ')}}</small><small>{{kindLabels[group.kind]}} · 历史 {{group.correct}} / {{group.total}} 正确</small></button></nav>
   <div v-if="current" class="contrast-content"><div class="row contrast-controls"><h3>{{current.title}}</h3><button type="button" :disabled="busy||loading" @click="start(current.id)">练习本组（{{current.questionCount}} 题）</button></div><p>{{current.summary}}</p><section v-if="current.dimension" class="dimension" :aria-label="current.dimension.label"><h4>{{current.dimension.label}}</h4><div class="dimension-items" :class="{'degree':current.kind==='intensity'}"><div v-for="([word,label],i) in current.dimension.items" :key="word" class="dimension-item"><span v-if="current.kind==='intensity'" class="sub">{{i+1}} / {{current.dimension.items.length}}</span><strong lang="en">{{word}}</strong><small>{{label}}</small></div></div><p class="sub">{{current.dimension.note}}</p></section>
    <div class="contrast-members"><article v-for="member in current.members" :key="member.word"><div class="row contrast-controls"><h4 lang="en">{{member.word}}</h4><span class="sub">{{member.part}}</span></div><strong>{{member.meaning}}</strong><p>{{member.usage}}</p><p class="contrast-chunk" lang="en">{{member.collocation}}</p><p lang="en">{{member.example}}</p><p class="sub">{{member.translation}}</p><p class="sub" v-if="member.personal">个人词条 · {{levels[member.personal.mastery]||member.personal.mastery}} · {{member.personal.part||'词性待补'}} {{member.personal.meaning||'释义待补'}}</p><p v-else class="sub">个人词库未收录</p></article></div>
   </div>
  </div>
 </template>
 <template v-else>
  <div class="row contrast-controls"><span class="sub">第 {{Math.min(index+1,queue.length)}} / {{queue.length}} 题</span><button type="button" class="quiet" :disabled="busy" @click="finish">结束本轮</button></div>
  <template v-if="question"><p class="sub">{{groups.find(g=>g.id===question?.groupId)?.title}}</p><h3 lang="en">{{question.prompt}}</h3><p>语境提示：{{question.hint}}</p><div class="contrast-options"><button v-for="(option,i) in question.options" :key="option" type="button" class="quiet" :aria-pressed="choice===i" :disabled="busy||!!feedback||(choice!==null&&choice!==i)" @click="submit(i)">{{option}}</button></div><article v-if="feedback" class="contrast-feedback" role="status"><strong>{{feedback.correct?'回答正确':'正确答案：'+feedback.expected}}</strong><p>{{feedback.explanation}}</p><p lang="en">{{feedback.example}}</p><p class="sub">{{feedback.translation}}</p><button type="button" @click="next">{{index+1===queue.length?'查看结果':'下一题'}}</button></article></template>
  <template v-else><h3>本轮完成</h3><p>已提交 {{answered}} 题，答对 {{correct}} 题。</p><button type="button" @click="finish">返回辨析课程</button></template>
 </template>
 <p class="sub">项目原创教学内容。组内词可能有其他义项或在部分语境可互换，练习以本题指定的语义、搭配及句法为依据。成绩独立于个人掌握度和 FSRS。</p>
</section>
</template>
<style scoped>
.semantic-panel{min-width:0}.contrast-controls{flex-wrap:wrap;align-items:center;gap:8px;margin:8px 0}.contrast-layout{display:grid;grid-template-columns:minmax(170px,230px) minmax(0,1fr);gap:12px;margin:12px 0}.contrast-groups{display:grid;align-content:start;gap:6px}.contrast-groups button,.contrast-options button{display:grid;text-align:left;white-space:normal;gap:4px;overflow-wrap:anywhere}.semantic-panel button[aria-pressed=true]{outline:2px solid currentColor;outline-offset:-2px}.contrast-members{display:grid;grid-template-columns:repeat(auto-fit,minmax(200px,1fr));gap:8px}.contrast-members article,.contrast-feedback{border:1px solid #8884;border-radius:8px;padding:12px;overflow-wrap:anywhere}.contrast-members h4{font-size:1.1rem;margin:0}.contrast-members p{margin:8px 0}.contrast-chunk{font-weight:600}.contrast-options{display:grid;gap:8px;margin:12px 0}.dimension{border:1px solid #8884;border-radius:8px;padding:12px;margin:12px 0}.dimension h4{margin:0 0 8px}.dimension-items{display:grid;grid-template-columns:repeat(auto-fit,minmax(100px,1fr));gap:8px}.dimension-item{display:grid;gap:4px;padding:10px;border:1px solid #8884;border-radius:6px;overflow-wrap:anywhere}.degree .dimension-item{border-top:3px solid #8887}.degree .dimension-item:nth-child(2){border-top-color:#a58d64}.degree .dimension-item:nth-child(3){border-top-color:#ae765c}.error{color:#b42318}@media(max-width:720px){.contrast-layout{grid-template-columns:1fr}.contrast-groups{grid-template-columns:repeat(auto-fit,minmax(140px,1fr))}}
</style>
