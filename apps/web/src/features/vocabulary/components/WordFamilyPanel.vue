<script setup lang="ts">
import LoadingSkeleton from '../../../components/LoadingSkeleton.vue';
import {computed,onMounted,onUnmounted,ref} from 'vue';
import WordFormationPanel from './WordFormationPanel.vue';
import VocabularyGraphPanel from './VocabularyGraphPanel.vue';
import SemanticContrastPanel from '../../training/components/SemanticContrastPanel.vue';
type Part='noun'|'verb'|'adjective'|'adverb';
type Personal={id:string;mastery:string;meaning:string;part:string};
type Member={id:string;text:string;part:Part;meaning:string;collocation:string;example:string;source:string;personal:Personal|null};
type Family={id:string;root:string;label:string;source:string;members:Member[]};
type Question={id:string;prompt:string;options:string[];part:Part;meaning:string};
type Feedback={correct:boolean;answer:number;example:string;meaning:string;part:Part;collocation:string};
type Stat={familyId:string;total:number;correct:number};
const props=defineProps<{word?:string}>();
const formationOpen=ref(false),graphOpen=ref(false),graphWord=ref(''),semanticOpen=ref(false),semanticGroup=ref('');
function showSemantic(id='',word?:string){semanticGroup.value=id;if(word)graphWord.value=word;semanticOpen.value=true;editing.value=null}
const emit=defineEmits<{back:[];saved:[]}>();
const families=ref<Family[]>([]),stats=ref<Stat[]>([]),selected=ref(''),search=ref(''),busy=ref(false),loading=ref(true),error=ref(''),notice=ref(''),mode=ref<'browse'|'quiz'>('browse'),editing=ref<'family'|'member'|null>(null);
const form=ref({text:'',part:'noun' as Part,meaning:'',collocation:'',example:'',label:''});
const queue=ref<Question[]>([]),index=ref(0),choice=ref<number|null>(null),attemptId=ref(''),feedback=ref<Feedback|null>(null),correct=ref(0),answered=ref(0);
const partLabels:Record<Part,string>={noun:'n. 名词',verb:'v. 动词',adjective:'adj. 形容词',adverb:'adv. 副词'};
const masteryLabels:Record<string,string>={NEW:'½ 星 · 生词',PASSIVE:'1 星 · 能理解',LEARNING:'2 星 · 正在运用',ACTIVE:'3 星 · 能主动使用'};
const filtered=computed(()=>{const q=search.value.trim().toLowerCase();return families.value.filter(f=>!q||f.root.includes(q)||f.label.includes(q)||f.members.some(m=>m.text.includes(q)||m.meaning.includes(q)))});
const current=computed(()=>families.value.find(f=>f.id===selected.value));
const question=computed(()=>queue.value[index.value]);
const statsByFamily=computed(()=>new Map(stats.value.map(s=>[s.familyId,s])));
let active=true;
async function api<T>(path:string,body?:unknown):Promise<T>{
 const r=await fetch('/api/word-families'+path,body===undefined?{}:{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify(body)});
 const d=await r.json();if(!r.ok)throw Error(Array.isArray(d.message)?d.message.join('；'):d.message||'请求失败');return d;
}
async function load(){
 const list=await api<Family[]>(props.word?'?word='+encodeURIComponent(props.word):'');
 if(!active)return;
 families.value=list;
 if(!list.some(f=>f.id===selected.value))selected.value=list[0]?.id||'';
 if(!props.word){try{stats.value=await api<Stat[]>('/stats')}catch{notice.value='历史统计暂不可用。'}}
}
async function refresh(){if(busy.value)return;busy.value=true;error.value='';try{await load()}catch(e){error.value=e instanceof Error?e.message:'刷新失败'}finally{busy.value=false}}
function open(f:Family){if(busy.value)return;selected.value=f.id;editing.value=null;mode.value='browse';notice.value='';error.value=''}
function edit(kind:'family'|'member'){if(busy.value)return;editing.value=kind;form.value={text:'',part:'noun',meaning:'',collocation:'',example:'',label:''};error.value=''}
async function save(){
 if(busy.value||!editing.value)return;
 const {text,part,meaning,collocation,example,label}=form.value;
 if(!text.trim()||!meaning.trim()||!example.trim()||(editing.value==='family'&&!label.trim()))return;
 busy.value=true;error.value='';notice.value='';
 try{
  if(editing.value==='family'){const f=await api<{id:string}>('',{text,part,meaning,collocation,example,label});selected.value=f.id;search.value=''}
  else if(current.value)await api('/'+encodeURIComponent(current.value.id)+'/members',{text,part,meaning,collocation,example});
  editing.value=null;notice.value='词族资料已保存。';try{await load()}catch{notice.value+=' 刷新失败，请手动刷新。'}
 }catch(e){error.value=e instanceof Error?e.message:'保存失败'}finally{busy.value=false}
}
async function collect(member:Member){
 if(busy.value||member.personal)return;
 if(!window.confirm('将 '+member.text+' 作为独立词条加入我的词汇库？已有词条资料会保留。'))return;
 busy.value=true;error.value='';notice.value='';
 try{const result=await api<{created:boolean}>('/members/'+encodeURIComponent(member.id)+'/collect',{});notice.value=result.created?'已加入我的词汇库。':'词条已经存在。';emit('saved');try{await load()}catch{notice.value+=' 刷新失败，请手动刷新。'}}catch(e){error.value=e instanceof Error?e.message:'收藏失败'}finally{busy.value=false}
}
function showGraph(word:string){graphWord.value=word;graphOpen.value=true;editing.value=null}
async function fromGraph(id:string){graphOpen.value=false;await refresh();const family=families.value.find(f=>f.id===id);if(family)open(family)}
function resetQuestion(){choice.value=null;feedback.value=null;attemptId.value=crypto.randomUUID();error.value=''}
async function start(){
 if(busy.value||!current.value)return;busy.value=true;error.value='';notice.value='';
 try{queue.value=await api<Question[]>('/'+encodeURIComponent(current.value.id)+'/questions');if(!queue.value.length)throw Error('该词族暂时没有预设练习材料。');index.value=0;answered.value=0;correct.value=0;resetQuestion();mode.value='quiz';editing.value=null}
 catch(e){error.value=e instanceof Error?e.message:'加载失败'}finally{busy.value=false}
}
async function submit(i:number){
 if(busy.value||feedback.value||!question.value||!current.value||choice.value!==null&&choice.value!==i)return;
 choice.value=i;busy.value=true;error.value='';
 try{const result=await api<Feedback>('/'+encodeURIComponent(current.value.id)+'/answers',{id:attemptId.value,memberId:question.value.id,selected:i});feedback.value=result;answered.value++;if(result.correct)correct.value++}
 catch(e){error.value='保存失败，请重试原选项：'+(e instanceof Error?e.message:'请求失败')}finally{busy.value=false}
}
async function finish(){if(busy.value)return;if(question.value&&!feedback.value&&choice.value!==null&&!window.confirm('本次提交尚未确认，结束本轮？'))return;mode.value='browse';await refresh()}
function next(){if(!feedback.value||busy.value)return;index.value++;resetQuestion()}
function back(){if(busy.value)return;if(mode.value==='quiz'&&question.value&&!window.confirm('结束当前练习？已提交记录仍会保留。'))return;emit('back')}
onMounted(async()=>{try{await load()}catch(e){error.value=e instanceof Error?e.message:'读取失败'}finally{loading.value=false}});
onUnmounted(()=>{active=false});
const formationPanel=ref<InstanceType<typeof WordFormationPanel>|null>(null);
function ownUnsaved(){return busy.value||!!editing.value||mode.value==='quiz'&&!!question.value}
function hasUnsavedWork(){return ownUnsaved()||!!formationPanel.value?.hasUnsavedWork()}
function allowLeave(){return !busy.value&&(!ownUnsaved()||window.confirm('离开当前练习？已提交记录会保留，未完成内容将丢失。'))&&(formationPanel.value?.allowLeave()??true)}
defineExpose({allowLeave,hasUnsavedWork});
</script>
<template>
<SemanticContrastPanel v-if="semanticOpen" :initial-group="semanticGroup" @back="semanticOpen=false"/>
<WordFormationPanel ref="formationPanel" v-else-if="formationOpen" @back="formationOpen=false;void refresh()"/>
<VocabularyGraphPanel v-else-if="graphOpen" :initial-word="graphWord" :allow-practice="!word" @back="graphOpen=false" @family="fromGraph" @semantic="showSemantic"/>
<section v-else class="family-panel" :class="{'panel':!word}" aria-label="词族学习">
 <div class="section-title"><div><h2>{{word?'关联词族':'词族学习工作台'}}</h2><p class="sub">同一词族中的派生词与部分分词形容词，各自保留独立释义、词性和掌握记录。</p></div><button v-if="!word" type="button" class="quiet" :disabled="busy" @click="back">返回练习中心</button></div>
 <LoadingSkeleton v-if="loading" layout="list" label="正在读取词族" /><p v-if="error" class="error" role="alert">{{error}}</p><p v-if="notice" role="status" class="sub">{{notice}}</p>
 <template v-if="mode==='browse'&&!loading">
  <div class="row controls"><input v-if="!word" v-model="search" placeholder="搜索词族、单词或释义" aria-label="搜索词族"><button v-if="!word" type="button" :disabled="busy" @click="formationOpen=true;editing=null">构词法专项</button><button v-if="!word" type="button" class="quiet" :disabled="busy" @click="showSemantic()">近义词辨析</button><button type="button" class="quiet" :disabled="busy" @click="showGraph(word||current?.root||'')">知识图谱</button><button v-if="!word" type="button" class="quiet" :disabled="busy" @click="edit('family')">新建词族</button><button type="button" class="quiet" :disabled="busy" @click="refresh">刷新</button></div>
  <p v-if="!filtered.length" class="sub">{{word?'该词暂无词族关联。':'没有匹配的词族。'}}</p>
  <div v-if="filtered.length" class="family-list"><button v-for="f in filtered" :key="f.id" type="button" class="quiet" :aria-pressed="selected===f.id" :disabled="busy" @click="open(f)"><strong>{{f.root}}</strong><small>{{f.label}} · {{f.members.length}} 词</small></button></div>
  <div v-if="current" class="family-detail"><div class="row controls"><h3>{{current.root}} · {{current.label}}</h3><span class="sub">{{current.members.filter(m=>m.personal).length}} / {{current.members.length}} 已收录</span></div>
   <div class="members"><article v-for="member in current.members" :key="member.id"><div class="row controls"><h4 lang="en">{{member.text}}</h4><span class="sub">{{partLabels[member.part]||member.part}}</span><span class="sub">{{member.source==='manual'?'人工维护':'项目原创'}}</span></div><p>{{member.meaning}}</p><p v-if="member.collocation" class="collocation" lang="en">{{member.collocation}}</p><p lang="en">{{member.example}}</p><button type="button" class="quiet" :disabled="busy" @click="showGraph(member.text)">展开图谱</button><p v-if="member.personal" class="sub">{{masteryLabels[member.personal.mastery]||member.personal.mastery}} · {{member.personal.meaning||'个人释义待补'}}</p><button v-else type="button" class="quiet" :disabled="busy" @click="collect(member)">加入我的词汇库</button></article></div>
   <div v-if="!word" class="row controls"><button type="button" :disabled="busy||current.members.filter(m=>m.source==='project-v1').length<3" @click="start">词形填空练习</button><button type="button" class="quiet" :disabled="busy" @click="edit('member')">补充成员</button><span class="sub" v-if="statsByFamily.has(current.id)">历史 {{statsByFamily.get(current.id)?.correct}} / {{statsByFamily.get(current.id)?.total}} 正确</span></div>
  </div>
  <form v-if="editing&&!word" class="family-form" @submit.prevent="save"><h3>{{editing==='family'?'新建自定义词族':'补充词族成员'}}</h3><p class="sub">自行核对派生关系。人工资料不会自动进入客观题库。</p><label v-if="editing==='family'">词族主题<input v-model="form.label" maxlength="120" required :disabled="busy"></label><label>单词<input v-model="form.text" maxlength="100" required :disabled="busy"></label><label>词性<select v-model="form.part" :disabled="busy"><option v-for="(label,key) in partLabels" :key="key" :value="key">{{label}}</option></select></label><label>释义<input v-model="form.meaning" maxlength="2000" required :disabled="busy"></label><label>搭配<input v-model="form.collocation" maxlength="400" :disabled="busy"></label><label>完整英文例句<textarea v-model="form.example" maxlength="4000" rows="3" required :disabled="busy"></textarea></label><p class="sub">例句须恰好出现所填单词一次（完整词形）。</p><div class="row controls"><button :disabled="busy">保存资料</button><button type="button" class="quiet" :disabled="busy" @click="editing=null">取消</button></div></form>
 </template>
 <template v-else-if="mode==='quiz'">
  <div class="row controls"><span class="sub">{{current?.root}} · {{Math.min(index+1,queue.length)}} / {{queue.length}}</span><button type="button" class="quiet" :disabled="busy" @click="finish">结束本轮</button></div>
  <template v-if="question"><p>选择适合句法及语义的词族成员。</p><p class="sub">提示：{{partLabels[question.part]}} · {{question.meaning}}</p><h3 lang="en">{{question.prompt}}</h3><div class="quiz-options"><button v-for="(option,i) in question.options" :key="option" type="button" class="quiet" :disabled="busy||!!feedback||(choice!==null&&choice!==i)" :aria-pressed="choice===i" @click="submit(i)">{{option}}</button></div>
   <div v-if="feedback" class="family-feedback" role="status"><strong>{{feedback.correct?'回答正确':'正确答案：'+question.options[feedback.answer]}}</strong><p lang="en">{{feedback.example}}</p><p>{{partLabels[feedback.part]}} · {{feedback.meaning}}</p><p lang="en">{{feedback.collocation}}</p><button type="button" @click="next">{{index+1===queue.length?'查看结果':'下一题'}}</button></div>
  </template><template v-else><h3>本轮完成</h3><p>已提交 {{answered}} 题，答对 {{correct}} 题。</p><button type="button" @click="finish">返回词族</button></template>
 </template>
 <p class="sub">词族关系用于关联学习；词义、词性、搭配与句法位置需要独立练习。项目原创资料未做外部逐词审核，成绩不改变掌握星级或 FSRS。</p>
</section>
</template>
<style scoped>
.family-panel{min-width:0}.controls{flex-wrap:wrap;align-items:center;gap:8px;margin:8px 0}.family-list,.members{display:grid;grid-template-columns:repeat(auto-fit,minmax(155px,1fr));gap:8px;margin:12px 0}.family-list button{display:grid;text-align:left;white-space:normal;gap:4px}.family-list button[aria-pressed=true],.quiz-options button[aria-pressed=true]{outline:2px solid currentColor;outline-offset:-2px}.members article,.family-form,.family-feedback{border:1px solid #8884;border-radius:8px;padding:12px;overflow-wrap:anywhere}.members article h4{margin:0;font-size:1rem}.members article p{margin:7px 0}.collocation{font-weight:600}.family-form label{display:block;margin:10px 0}.family-form input,.family-form textarea,.family-form select{display:block;box-sizing:border-box;width:100%}.quiz-options{display:grid;gap:8px;margin:12px 0}.quiz-options button{text-align:left}.error{color:#b42318}.family-detail{margin-top:12px}
</style>
