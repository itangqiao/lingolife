<script setup lang="ts">
import LoadingSkeleton from '../../../components/LoadingSkeleton.vue';
import WordFamilyPanel from '../../vocabulary/components/WordFamilyPanel.vue';
import GrammarPathPanel from '../components/GrammarPathPanel.vue';
import { computed, onMounted, ref } from 'vue';
import {useActiveStudyClock} from '../../breadth/composables/useBreadthTiming';
import {readReviewTiming,saveReviewTiming,reviewTimingSample,captureReviewSubmission,type ReviewTimingSample} from '../../../shared/learning/timing/review-timing';
import {syncActiveTiming} from '../../../shared/learning/timing/sync-active-timing';
import {useRoute,useRouter} from 'vue-router';
import {parseTargetedReview,targetedReviewWords} from '../../learning/model/targeted-review';
import { useWordSpeech } from '../../../composables/useWordSpeech';
import { eligibleListeningTargets, listeningChoices, normalizeListeningAnswer } from '../../../utils/word-audio';
import VocabularyTags from '../../vocabulary/components/VocabularyTags.vue';
import PersonalSensePractice from '../../vocabulary/components/PersonalSensePractice.vue';
import PersonalSenseQuiz from '../../vocabulary/components/PersonalSenseQuiz.vue';
import PhoneticsPanel from '../components/PhoneticsPanel.vue';
import ShadowingPanel from '../components/ShadowingPanel.vue';
import ConnectedSpeechPanel from '../components/ConnectedSpeechPanel.vue';
import IntensiveListeningPanel from '../components/IntensiveListeningPanel.vue';
import LocalMediaStudyPanel from '../components/LocalMediaStudyPanel.vue';
import ExerciseResume from '../components/ExerciseResume.vue';
import type { ExerciseRef } from '../model/exercise-resume';
import StudioExercisePractice from '../../studio/interactive/components/StudioExercisePractice.vue';
import type { PersonalTask } from '../../learning/model/personal-daily';
import { buildVocabularyTags, bankLabel, hasMeaning } from '../../vocabulary/model/vocabulary-tags';
type Word={id:string;text:string;meaning:string;example:string};
type Bank={id:string;name:string;words:Word[]};
type Mode='choice'|'meaning'|'listen'|'listen-choice'|'mistakes'|'review';
type Stats={schedules:{wordId:string;dueAt:string|null}[];mistakes:string[];completed:number;correct:number};
const props=defineProps<{banks:Bank[];current:string|null;reviewWordId?:string|null;initialSenseTask?:PersonalTask|null}>();
const emit=defineEmits<{refresh:[]}>();
function mediaSaved(){emit('refresh');void refresh().catch(e=>error.value=e.message)}
const route=useRoute(),router=useRouter(),targetedIds=parseTargetedReview(route.query.reviewWords);
const senseTask=ref<PersonalTask|null>(targetedIds===null?props.initialSenseTask??null:null);
const targetedNotice=ref('');
const hasInitialTarget=targetedIds!==null||!!props.reviewWordId;
const initialization=ref<'pending'|'failed'|'ready'>(hasInitialTarget?'pending':'ready');
const initialLoading=ref(true);
const practiceCategories=[{id:'review',label:'复习'},{id:'words',label:'词汇与表达'},{id:'listening',label:'听力与口语'},{id:'specialty',label:'专项训练'}] as const;
type PracticeCategory=typeof practiceCategories[number]['id'];
const practiceCategory=ref<PracticeCategory>(senseTask.value?.kind==='quiz'?'words':'review');
const shadowingOpen=ref(false),flowOpen=ref(false),intensiveOpen=ref(false),mediaOpen=ref(false),familyOpen=ref(false),grammarOpen=ref(false),studioExerciseOpen=ref(false);
type LeavePanel={allowLeave:()=>boolean;hasUnsavedWork:()=>boolean};
const familyPanel=ref<LeavePanel|null>(null),phoneticsPanel=ref<LeavePanel|null>(null),audioPanel=ref<LeavePanel|null>(null),senseReviewPanel=ref<LeavePanel|null>(null),senseQuizPanel=ref<LeavePanel|null>(null);
type PracticeSubpanel='sense-review'|'sense-quiz'|'phonetics';
const practiceSubpanel=ref<PracticeSubpanel|null>(senseTask.value?.kind==='review'?'sense-review':senseTask.value?.kind==='quiz'?'sense-quiz':null);
function allowCatalogLeave(){return [senseReviewPanel.value,senseQuizPanel.value,phoneticsPanel.value].every(p=>p?.allowLeave()??true)}
function switchCategory(category:PracticeCategory){if(category===practiceCategory.value||!allowCatalogLeave())return;practiceSubpanel.value=null;practiceCategory.value=category;error.value=''}
function openSubpanel(panel:PracticeSubpanel){if(!allowCatalogLeave())return;practiceSubpanel.value=panel;error.value=''}
function closeSubpanel(){if(!allowCatalogLeave())return;practiceSubpanel.value=null}
function clearSenseTask(){if(!allowCatalogLeave())return;practiceCategory.value=senseTask.value?.kind==='quiz'?'words':'review';senseTask.value=null;practiceSubpanel.value=null}
function openSentencePractice(){if(!allowCatalogLeave())return;void router.push({name:'mission'})}
const resumeExercise = ref<ExerciseRef | null>(null);
function continueExercise(entry: ExerciseRef) {
  resumeExercise.value = entry;
  openCatalogPanel('studio');
}
function openCatalogPanel(panel:'shadowing'|'flow'|'intensive'|'media'|'family'|'grammar'|'studio'){
 if(!allowCatalogLeave())return;
 practiceSubpanel.value=null;
 const panels={shadowing:shadowingOpen,flow:flowOpen,intensive:intensiveOpen,media:mediaOpen,family:familyOpen,grammar:grammarOpen,studio:studioExerciseOpen};
 panels[panel].value=true;
}
const {supported:audioSupported,locale,voiceLabel,playing,error:audioError,play,stop}=useWordSpeech();
const heard=ref(false);
const listenOptions=ref<string[]>([]);
const tagIndex=computed(()=>buildVocabularyTags(props.banks));
const all=ref<Word[]>([]),stats=ref<Stats>({schedules:[],mistakes:[],completed:0,correct:0}),mode=ref<Mode|null>(null),queue=ref<Word[]>([]),index=ref(0),answer=ref(''),feedback=ref<boolean|null>(null),reveal=ref(false),options=ref<string[]>([]),busy=ref(false),error=ref(''),questionId=ref(''),correctCount=ref(0);
const selected=computed(()=>props.banks.find(b=>b.id===props.current));
const liveWords=computed(()=>new Map(all.value.map(w=>[w.id,w])));
const pool=computed(()=>selected.value?selected.value.words.map(w=>liveWords.value.get(w.id)||w):all.value);
const missingMeaning=computed(()=>pool.value.filter(w=>!hasMeaning(w)).length);
const scheduleByWord=computed(()=>new Map(stats.value.schedules.map(s=>[s.wordId,s.dueAt])));
const current=computed(()=>queue.value[index.value]);
const practiceRegion=ref<HTMLElement|null>(null),timingWarning=ref('');
const pendingReview=ref<ReviewTimingSample|null>(null);
const timingEligible=computed(()=>mode.value==='review'&&!!current.value&&feedback.value===null&&!busy.value&&!pendingReview.value&&initialization.value==='ready');
const reviewClock=useActiveStudyClock(timingEligible,practiceRegion);
const audioQuestion=computed(()=>mode.value==='listen'||mode.value==='listen-choice'||(mode.value==='mistakes'&&!current.value?.meaning.trim()));
function exitRound(){if(busy.value)return;stop();mode.value=null;heard.value=false;targetedNotice.value=''}
const due=computed(()=>pool.value.filter(w=>{const d=scheduleByWord.value.get(w.id);return hasMeaning(w)&&(!d||new Date(d).getTime()<=Date.now())}));
const mistakeIds=computed(()=>new Set(stats.value.mistakes));
const wrong=computed(()=>pool.value.filter(w=>mistakeIds.value.has(w.id)));
async function api<T>(path:string,init?:RequestInit):Promise<T>{const r=await fetch('/api'+path,{...init,headers:{'Content-Type':'application/json'}});const b=await r.json();if(!r.ok)throw Error(Array.isArray(b.message)?b.message.join('；'):b.message||'请求失败');return b}
async function refresh(){[all.value,stats.value]=await Promise.all([api<Word[]>('/words'),api<Stats>('/practice')])}
function shuffle<T>(items:T[]){return [...items].sort(()=>Math.random()-.5)}
function setupQuestion(){stop();heard.value=false;listenOptions.value=mode.value==='listen-choice'&&current.value?listeningChoices(current.value,pool.value):[];answer.value='';feedback.value=null;reveal.value=false;questionId.value=crypto.randomUUID();pendingReview.value=null;reviewClock.reset();if(mode.value==='choice'&&current.value){const others=[...new Set(pool.value.map(w=>w.meaning.trim()).filter(m=>m&&m.toLowerCase()!==current.value!.meaning.trim().toLowerCase()))];options.value=shuffle([current.value.meaning,...shuffle(others).slice(0,3)])}}
function start(m:Mode){if(initialization.value!=='ready'||busy.value||mode.value)return;error.value='';let list=m==='review'?due.value:m==='mistakes'?wrong.value:pool.value;if(m==='choice'||m==='meaning')list=list.filter(w=>w.meaning.trim());if(m==='listen-choice'){list=eligibleListeningTargets(list);if(!list.length){error.value='听音选词至少需要一个目标词和两个不同起始字母的候选词。';return}}if(m==='choice'&&new Set(list.map(w=>w.meaning.trim().toLowerCase())).size<2){error.value='词义选择需要至少两个不同的释义。';return}if(!list.length){error.value=m==='mistakes'?'当前没有需要回练的错词。':m==='review'?'当前没有具备释义的到期词汇；待补释义的词暂缓回忆复习。':'当前范围没有可用的词汇或释义。';return}if((m==='listen'||m==='listen-choice'||(m==='mistakes'&&list.some(w=>!w.meaning.trim())))&&!audioSupported){error.value='当前浏览器不支持朗读，请选择其他练习。';return}if(!allowCatalogLeave())return;mode.value=m;queue.value=shuffle(list).slice(0,m==='review'?20:10);index.value=0;correctCount.value=0;setupQuestion()}
function speak(slow=false){if(!current.value)return;const id=questionId.value;play(current.value.text,slow,()=>{if(questionId.value===id)heard.value=true})}
async function submit(ok:boolean){if(!current.value||!mode.value||busy.value||feedback.value!==null||(audioQuestion.value&&(!heard.value||playing.value)))return;
 const id=questionId.value,wordId=current.value.id;
 const sample=mode.value==='review'?captureReviewSubmission(pendingReview.value,id,wordId,ok,()=>reviewClock.take()):null;
 if(sample){pendingReview.value=sample;ok=sample.correct;}
 busy.value=true;error.value='';stop();try{
  await api('/practice/attempts',{method:'POST',body:JSON.stringify({id:questionId.value,wordId:current.value.id,kind:mode.value==='listen-choice'?'listen':mode.value,correct:ok})});
  feedback.value=ok;if(ok)correctCount.value++;
  if(sample){try{saveReviewTiming(localStorage,sample);timingWarning.value=''}catch{timingWarning.value='本机复习计时未保存，答题记录已保存。'}if(reviewTimingSample(sample))void syncActiveTiming([{...sample,kind:'review'}]).catch(()=>{timingWarning.value='服务器计时同步失败，可在学习计划中重试本机样本。'})}
  try{await refresh()}catch(e){error.value='答案已保存，统计刷新失败：'+(e as Error).message}
}catch(e){error.value='保存失败，请重试：'+(e as Error).message}finally{busy.value=false}}
function selectListeningOption(option:string){if(current.value)void submit(normalizeListeningAnswer(option)===normalizeListeningAnswer(current.value.text))}
function check(){if(!answer.value.trim()||!current.value)return;void submit(normalizeListeningAnswer(answer.value)===normalizeListeningAnswer(current.value.text))}
function next(){if(busy.value||feedback.value===null)return;stop();index.value++;if(index.value<queue.value.length)setupQuestion()}
async function initialize(){
  if(hasInitialTarget)initialization.value='pending';
  error.value='';
  try{
    await refresh();
    if(targetedIds!==null){
      if(!targetedIds.length)throw Error('无效的定向复习范围，请返回原计划重新选择。');
      const r=targetedReviewWords(targetedIds,all.value);
      targetedNotice.value='定向补强 '+r.selected.length+' 词 · 已跳过缺释义 '+r.needsMeaning+' 词、已不存在 '+r.missing+' 词';
      if(!r.selected.length)throw Error('当前定向词汇暂无可复习条目。');
      mode.value='review';queue.value=r.selected;index.value=0;correctCount.value=0;setupQuestion();
    }else if(props.reviewWordId){
      const w=all.value.find(x=>x.id===props.reviewWordId);
      if(!w)throw Error('该词已不存在，请返回词汇库重新选择。');
      if(!hasMeaning(w))throw Error('该词尚无释义，请先在我的词汇库补充。');
      mode.value='review';queue.value=[w];index.value=0;correctCount.value=0;setupQuestion();
    }
    initialization.value='ready';
  }catch(e){
    if(hasInitialTarget){mode.value=null;queue.value=[];initialization.value='failed'}
    error.value='无法加载练习：'+(e as Error).message;
  }finally{initialLoading.value=false}
}
onMounted(()=>{try{readReviewTiming(localStorage,Date.now(),true)}catch{timingWarning.value='本机复习计时暂不可用。'}void initialize()});
function hasUnsavedWork(){return busy.value||!!(mode.value&&current.value&&feedback.value===null)||[audioPanel.value,senseReviewPanel.value,senseQuizPanel.value,phoneticsPanel.value,familyPanel.value].some(p=>p?.hasUnsavedWork())}
function allowLeave(){
  if(busy.value)return false;
  if(mode.value&&current.value&&feedback.value===null&&!window.confirm('离开未完成的练习？已提交的答案将保留。'))return false;
  return [audioPanel.value,senseReviewPanel.value,senseQuizPanel.value,phoneticsPanel.value,familyPanel.value].every(p=>p?.allowLeave()??true);
}
defineExpose({allowLeave,hasUnsavedWork});
</script>
<template><main ref="practiceRegion" class="practice-page"><header><h1>练习中心</h1></header><LoadingSkeleton v-if="initialLoading||initialization==='pending'" layout="word" :label="hasInitialTarget?'正在准备定向复习':'正在读取练习资料'"/><section v-else-if="initialization==='failed'" class="panel"><h2>定向复习暂不可用</h2><p role="alert" class="practice-error">{{error}}</p><button type="button" @click="initialize">重新加载</button></section><ShadowingPanel ref="audioPanel" v-else-if="shadowingOpen" @back="shadowingOpen=false"/><ConnectedSpeechPanel ref="audioPanel" v-else-if="flowOpen" @back="flowOpen=false"/><IntensiveListeningPanel ref="audioPanel" v-else-if="intensiveOpen" @back="intensiveOpen=false"/><LocalMediaStudyPanel ref="audioPanel" v-else-if="mediaOpen" :target-bank-id="props.current" @back="mediaOpen=false" @saved="mediaSaved"/><WordFamilyPanel ref="familyPanel" v-else-if="familyOpen" @back="familyOpen=false" @saved="mediaSaved"/><GrammarPathPanel v-else-if="grammarOpen" @back="grammarOpen=false"/><StudioExercisePractice v-else-if="studioExerciseOpen" :resume="resumeExercise" @back="studioExerciseOpen=false;resumeExercise=null"/><section v-else-if="practiceSubpanel==='sense-review'" class="practice-subpanel"><button v-if="senseTask" type="button" class="quiet" @click="clearSenseTask">查看全部练习方式</button><button v-else type="button" class="quiet" @click="closeSubpanel">返回复习分类</button><PersonalSensePractice ref="senseReviewPanel" :key="senseTask?'daily-review':'review'" :banks="props.banks" :current="senseTask?.bankId===undefined?props.current:senseTask.bankId" :limit="senseTask?.limit" :sense-id="senseTask?.senseId"/></section><section v-else-if="practiceSubpanel==='sense-quiz'" class="practice-subpanel"><button v-if="senseTask" type="button" class="quiet" @click="clearSenseTask">查看全部练习方式</button><button v-else type="button" class="quiet" @click="closeSubpanel">返回词汇与表达</button><PersonalSenseQuiz ref="senseQuizPanel" :key="senseTask?'daily-quiz':'quiz'" :banks="props.banks" :current="senseTask?.bankId===undefined?props.current:senseTask.bankId" :limit="senseTask?.limit" :sense-id="senseTask?.senseId" :initial-mode="senseTask?.mode"/></section><section v-else-if="practiceSubpanel==='phonetics'" class="practice-subpanel"><button type="button" class="quiet" @click="closeSubpanel">返回听力与口语</button><PhoneticsPanel ref="phoneticsPanel"/></section><template v-else><div v-if="senseTask" class="row"><button class="quiet" @click="clearSenseTask">查看全部练习方式</button><span class="sub">{{senseTask.senseId?'指定义项':'今日建议'}} · 最多 {{senseTask.limit}} 项</span></div><ExerciseResume v-if="!senseTask&&!mode" @resume="continueExercise"/><nav v-if="!senseTask&&!mode" class="practice-category" aria-label="练习分类"><button v-for="item in practiceCategories" :key="item.id" type="button" :aria-pressed="practiceCategory===item.id" @click="switchCategory(item.id)">{{item.label}}</button></nav><div v-if="!senseTask" class="practice-layout"><section class="panel"><template v-if="!mode"><h2>{{practiceCategories.find(item=>item.id===practiceCategory)?.label}}</h2><div class="choices practice-catalog"><button v-for="item in ([{id:'choice',title:'词义选择',hint:'看英文，选择释义'},{id:'meaning',title:'看释义，拼英文',hint:'主动回忆单词或短语'},{id:'listen-choice',title:'听音选词',hint:'听发音，识别正确拼写'},{id:'listen',title:'听写单词',hint:'听发音，主动拼写'},{id:'mistakes',title:'错词回练',hint:'重新练习最近答错的词'},{id:'review',title:'到期词卡复习',hint:'自评回忆，安排下次复习'}] as const).filter(item=>practiceCategory==='review'?item.id==='review'||item.id==='mistakes':practiceCategory==='words'?item.id==='choice'||item.id==='meaning':practiceCategory==='listening'?item.id==='listen'||item.id==='listen-choice':false)" :key="item.id" class="choice" @click="start(item.id)"><strong>{{item.title}}<template v-if="item.id==='review'"> · {{due.length}} 词</template><template v-else-if="item.id==='mistakes'"> · {{wrong.length}} 词</template></strong><span>{{item.hint}}</span></button><button v-if="practiceCategory==='review'" type="button" class="choice" @click="openSubpanel('sense-review')"><strong>义项与搭配复习</strong><span>按语境复现个人义项与固定表达，沿用 FSRS 计划</span></button><button v-if="practiceCategory==='words'" type="button" class="choice" @click="openSubpanel('sense-quiz')"><strong>义项实战</strong><span>多义辨析、语境填空与新语境迁移</span></button><button v-if="practiceCategory==='words'" type="button" class="choice" @click="openSentencePractice"><strong>自由造句</strong><span>围绕一个词写出自己的英文句子，保存星级</span></button><button v-if="practiceCategory==='listening'" type="button" class="choice" @click="openSubpanel('phonetics')"><strong>基础语音训练</strong><span>最小音对、音节计数与单词主重音</span></button><button v-if="practiceCategory==='listening'" type="button" class="choice" @click="openCatalogPanel('shadowing')"><strong>跟读录音工作台</strong><span>听参考句，模仿发音并回听自评</span></button><button v-if="practiceCategory==='listening'" type="button" class="choice" @click="openCatalogPanel('flow')"><strong>自然语流训练</strong><span>连读、弱读、缩读、省音与句子节奏</span></button><button v-if="practiceCategory==='listening'" type="button" class="choice" @click="openCatalogPanel('intensive')"><strong>精听工作台</strong><span>故事完整对话、逐话轮听写与错句复听</span></button><button v-if="practiceCategory==='listening'" type="button" class="choice" @click="openCatalogPanel('media')"><strong>真实音视频精听</strong><span>导入本地音视频与 SRT / VTT，循环原声并听写</span></button><button v-if="practiceCategory==='specialty'" type="button" class="choice" @click="openCatalogPanel('family')"><strong>词族学习</strong><span>派生词、词性转换、常用搭配与语境填空</span></button><button v-if="practiceCategory==='specialty'" type="button" class="choice" @click="openCatalogPanel('studio')"><strong>自制专项练习</strong><span>学习内容管理台已发布的分级题组</span></button><button v-if="practiceCategory==='specialty'" type="button" class="choice" @click="openCatalogPanel('grammar')"><strong>语法知识树</strong><span>A1–C1 微课、前置知识与个人补弱路径</span></button></div></template><template v-else-if="!current"><h2>本轮完成</h2><p>完成 {{queue.length}} 题，答对 {{correctCount}} 题。</p><button @click="exitRound">返回练习中心</button></template><template v-else><div class="section-title"><h2>{{mode==='review'?'词卡复习':mode==='choice'?'词义选择':mode==='listen'?'听写单词':mode==='listen-choice'?'听音选词':mode==='mistakes'?'错词回练':'看释义，拼英文'}}</h2><button class="quiet" :disabled="busy" @click="exitRound">退出</button></div><p v-if="targetedNotice&&mode==='review'" class="sub">{{targetedNotice}}</p><p class="sub">第 {{index+1}} / {{queue.length}} 题</p><template v-if="mode==='review'"><p class="sub">本词有效计时 {{reviewClock.seconds.value}} 秒 · {{reviewClock.active.value?'计时中':'暂停'}}</p><p v-if="timingWarning" class="sub" role="status">{{timingWarning}}</p><h3>{{current.text}}</h3><VocabularyTags :tags="tagIndex.get(current.id)"/><template v-if="reveal"><p>{{current.meaning||'暂无释义'}}</p><p class="sub">{{current.example||'暂无例句'}}</p><div class="row"><button v-if="pendingReview&&feedback===null" :disabled="busy" @click="submit(pendingReview.correct)">重试保存 · {{pendingReview.correct?'记住了':'没记住'}}</button><template v-else><button class="quiet" :disabled="busy||feedback!==null" @click="submit(false)">没记住 · 明天再看</button><button :disabled="busy||feedback!==null" @click="submit(true)">记住了 · 稍后再看</button></template></div></template><button v-else @click="reveal=true">查看释义</button></template><template v-else-if="mode==='choice'"><h3>{{current.text}}</h3><VocabularyTags :tags="tagIndex.get(current.id)"/><div class="choices"><button v-for="option in options" :key="option" class="choice" :disabled="busy||feedback!==null" @click="submit(option===current.meaning)">{{option}}</button></div></template><template v-else><template v-if="audioQuestion"><div class="audio-controls"><label>发音口音 <select v-model="locale" :disabled="playing||busy"><option value="en-US">美式英语</option><option value="en-GB">英式英语</option></select></label><p class="sub">{{voiceLabel}} · 浏览器合成语音</p><div class="row"><button type="button" class="quiet" :disabled="busy" @click="speak()">正常播放</button><button type="button" class="quiet" :disabled="busy" @click="speak(true)">慢速播放</button><button v-if="playing" type="button" class="quiet" @click="stop">停止</button></div><p class="sub" aria-live="polite">{{playing?'正在播放…':heard?'已播放，可作答':'请先完整播放一次发音'}}</p><p v-if="audioError" role="alert" class="practice-error">{{audioError}}</p></div><p class="sub">{{mode==='listen-choice'?'选择听到的单词。可能存在同音词，成绩仅用于练习反馈。':'输入听到的单词或短语。'}}</p></template><p v-else>{{current.meaning}}</p><div v-if="mode==='listen-choice'" class="choices"><button v-for="option in listenOptions" :key="option" class="choice" :disabled="busy||feedback!==null||!heard||playing" @click="selectListeningOption(option)">{{option}}</button></div><form v-else class="row" @submit.prevent="check"><input v-model="answer" aria-label="英文答案" autocomplete="off" placeholder="输入英文答案" :disabled="busy||feedback!==null"><button :disabled="busy||feedback!==null||!answer.trim()||(audioQuestion&&(!heard||playing))">检查答案</button></form></template><div v-if="feedback!==null" role="status"><p>{{feedback?'答对了':'再记一下'}} · {{current.text}}：{{current.meaning||'暂无释义'}}</p><VocabularyTags v-if="mode!=='review'&&mode!=='choice'" :tags="tagIndex.get(current.id)"/><button :disabled="busy" @click="next">{{index+1===queue.length?'查看结果':'下一题'}}</button></div></template><p v-if="error" class="practice-error" role="alert">{{error}}</p></section><section class="panel practice-records"><h2>你的练习记录</h2><p>{{selected?bankLabel(selected.name):'全部个人词汇'}} · {{pool.length}} 词</p><p>{{due.length}} 个已有释义的词待复习</p><p v-if="missingMeaning" class="sub">{{missingMeaning}} 个词待补释义，暂缓词义回忆；仍可练习听写。</p><p>{{wrong.length}} 个词待回练</p><p>累计 {{stats.completed}} 次答题，其中 {{stats.correct}} 次答对</p><p class="sub">复习安排和答题记录保存在数据库；听写使用浏览器语音。</p></section></div></template></main></template>
<style scoped>
.practice-page{align-self:flex-start}.practice-layout{display:grid;grid-template-columns:minmax(0,1fr) 280px;gap:18px;align-items:start}.choices{display:grid;gap:9px;margin:18px 0}.choice{background:#fff;color:#27344a;border:1px solid #dce1ea;text-align:left;padding:14px}.choice:hover{border-color:#8492e4;background:#f7f8ff}.choice strong,.choice span{display:block}.choice span{font-weight:400;font-size:13px;color:#59677a;margin-top:4px}.practice-error{color:#a12d28}.audio-controls{border:1px solid #8884;border-radius:9px;padding:12px;margin:12px 0}.audio-controls label{display:flex;gap:8px;align-items:center}.audio-controls select{font:inherit;padding:6px}.audio-controls .row{flex-wrap:wrap}@media(max-width:800px){.practice-layout{grid-template-columns:1fr}}
.practice-category{display:flex;gap:24px;align-items:center;border-bottom:1px solid #e3e7ee;margin:0 0 18px;overflow-x:auto}.practice-category button{flex:none;white-space:nowrap;background:transparent;color:#59677a;padding:10px 2px 11px;font-size:15px;font-weight:550;border:0;border-bottom:2px solid transparent;border-radius:0}.practice-category button[aria-pressed="true"]{border-color:#5268d8;color:#344dbb;font-weight:650}@media(max-width:600px){.practice-category{gap:18px}}.practice-category button:focus-visible{outline:2px solid #344dbb;outline-offset:1px}.practice-catalog{grid-template-columns:repeat(auto-fit,minmax(min(210px,100%),1fr));gap:8px;margin:12px 0 4px}.practice-catalog .choice{padding:10px 12px;min-width:0}.practice-records h2{font-size:16px}.practice-records p{margin:7px 0;font-size:13px}.practice-subpanel{display:grid;gap:12px;min-width:0}.practice-subpanel>.quiet{justify-self:start}
.practice-initial-skeleton{display:grid;gap:14px}.practice-initial-skeleton div{height:16px;border-radius:5px;background:#8882}.practice-initial-skeleton div:first-child{width:36%;height:24px}.practice-initial-skeleton div:last-child{width:65%;height:48px}
</style>
