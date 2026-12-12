<script setup lang="ts">
import { computed, onMounted, ref } from 'vue';
import { bankLabel } from '../model/vocabulary-tags';
import {recognitionProgress,recognitionFeedback,type RecognitionResult} from '../../collocations/model/collocation-preview';
import LoadingSkeleton from '../../../components/LoadingSkeleton.vue';
import SenseExampleQueue from './SenseExampleQueue.vue';
const props=defineProps<{banks:{id:string;name:string}[];current:string|null;limit?:number;senseId?:string}>();
type Item={id:string;wordId?:string;version?:number;text:string;part:string;meaning:string;example:string;exampleId?:string|null;reviewDueAt:string|null;reviewVersion:number};
type Queue={due:number;newCount:number;upcoming:number;missingExample:number;nextDueAt:string|null;items:Item[];recognition?:{ready:number;reinforce:number;cooling:number;historyLimited:boolean}};
const mode=ref<'sense'|'collocation'>('sense');
const direction=ref<'recall'|'recognition'>('recall'),recognitionResults=ref<RecognitionResult[]>([]);
const recognition=computed(()=>mode.value==='collocation'&&direction.value==='recognition');
const scope=ref(props.current??''),summary=ref<Queue|null>(null),session=ref<Item[]>([]),index=ref(0),ratings=ref<number[]>([]),started=ref(false),revealed=ref(false),busy=ref(false),error=ref('');
type RecognitionSubmission={version:1;id:string;startedAt:string;finishedAt:string;items:{id:string;version:number;known:boolean}[]};
type RecognitionSaved={id:string;startedAt:string;finishedAt:string;savedAt:string;items:{id:string;version:number;known:boolean;phrase:string;meaning:string;example:string}[]};
const previewProgress=computed(()=>recognitionProgress(recognitionResults.value,session.value.length));
const roundStart=ref<{id:string;startedAt:string}|null>(null),roundSubmission=ref<RecognitionSubmission|null>(null),roundSaved=ref<RecognitionSaved|null>(null);
const recognitionHistory=ref<RecognitionSaved[]|null>(null);
const unsavedRecognition=computed(()=>recognition.value&&started.value&&recognitionResults.value.length>0&&!roundSaved.value);
const pending=ref<{id:string;version:number;rating:number;reviewVersion?:number;example?:string;exampleId?:string}|null>(null);
const exampleQueueOpen=ref(false);
const currentItem=computed(()=>session.value[index.value]);
const choices=[{value:1,label:'忘记'},{value:2,label:'困难'},{value:3,label:'记得'},{value:4,label:'容易'}];
const saved=computed(()=>ratings.value.length);
async function api<T>(path:string,init?:RequestInit):Promise<T>{
 const r=await fetch('/api'+path,{...init,headers:{'Content-Type':'application/json'}});
 const data=await r.json().catch(()=>null);
 if(!r.ok)throw Error(Array.isArray(data?.message)?data.message.join('；'):data?.message||'请求失败');
 return data;
}
async function run(action:()=>Promise<void>){
 if(busy.value)return;
 busy.value=true;error.value='';
 try{await action()}catch(e){error.value=e instanceof Error?e.message:'请求失败'}finally{busy.value=false}
}
async function load(){
 const query=new URLSearchParams({limit:String(props.limit??10)});
 if(scope.value)query.set('bankId',scope.value);
 if(props.senseId)query.set('senseId',props.senseId);
 if(recognition.value)query.set('recognition','1');
 summary.value=await api<Queue>((mode.value==='collocation'?'/practice/collocation-reviews?':'/practice/personal-senses?')+query);
}
function refresh(){void run(async()=>{summary.value=null;await load()})}
function start(){void run(async()=>{
 await load();
 if(!summary.value?.items.length)return;
 if(recognition.value&&(summary.value.items.some(item=>!Number.isInteger(item.version)||item.version!<0)||new Set(summary.value.items.map(item=>item.id)).size!==summary.value.items.length))throw Error('搭配队列版本无效，请重新读取');
 roundStart.value=recognition.value?{id:crypto.randomUUID(),startedAt:new Date().toISOString()}:null;roundSubmission.value=null;roundSaved.value=null;
 session.value=summary.value.items;index.value=0;ratings.value=[];recognitionResults.value=[];pending.value=null;revealed.value=false;started.value=true;
})}
function recordRecognition(known:boolean){
 if(!recognition.value||busy.value||!currentItem.value||!revealed.value)return;
 const next=recognitionFeedback(recognitionResults.value,index.value,currentItem.value.id,known);
 if(!next)return;
 recognitionResults.value=next;index.value++;revealed.value=false;
 if(index.value===session.value.length&&roundStart.value){
  roundSubmission.value={version:1,...roundStart.value,finishedAt:new Date().toISOString(),items:session.value.map((item,i)=>({id:item.id,version:item.version!,known:next[i].known}))};
  saveRecognition();
 }
}
function saveRecognition(){void run(async()=>{
 if(!roundSubmission.value||roundSaved.value)return;
 const saved=await api<RecognitionSaved>('/practice/collocation-recognition',{method:'POST',body:JSON.stringify(roundSubmission.value)});
 if(saved.id!==roundSubmission.value.id)throw Error('轮次保存结果无法确认');
 roundSaved.value=saved;recognitionHistory.value=null;
})}
function loadRecognitionHistory(){void run(async()=>{recognitionHistory.value=await api<RecognitionSaved[]>('/practice/collocation-recognition')})}
function submit(rating:number){if(recognition.value)return;void run(async()=>{
 const item=currentItem.value;
 if(!item||!revealed.value)return;
 if(mode.value==='collocation'){
   if(item.version===undefined)throw Error('搭配版本缺失，请重新读取队列');
   pending.value??={id:crypto.randomUUID(),version:item.version,reviewVersion:item.reviewVersion,rating};
 }else{
   if(!item.wordId)throw Error('词条缺失，请重新读取队列');
   pending.value??={id:crypto.randomUUID(),version:item.reviewVersion,rating,example:item.example,...(item.exampleId?{exampleId:item.exampleId}:{})};
 }
 const sent=pending.value;
 const path=mode.value==='collocation'?'/practice/collocation-reviews/'+encodeURIComponent(item.id):'/words/'+encodeURIComponent(item.wordId! )+'/senses/'+encodeURIComponent(item.id)+'/review';
 await api(path,{method:'POST',body:JSON.stringify(sent)});
 ratings.value.push(sent.rating);index.value++;revealed.value=false;pending.value=null;
})}
function finish(){
 if(busy.value)return;
 if(pending.value&&!window.confirm('本次评分提交结果尚未确认，退出后请重新读取队列。仍要退出吗？'))return;
 if(unsavedRecognition.value&&!window.confirm('本轮词块识别结果尚未确认保存，退出后本机结果将丢失。仍要退出吗？'))return;
 if(!unsavedRecognition.value&&currentItem.value&&!pending.value&&!window.confirm('结束本轮？已保存的复习记录将保留。'))return;
 started.value=false;session.value=[];recognitionResults.value=[];roundStart.value=null;roundSubmission.value=null;roundSaved.value=null;pending.value=null;refresh();
}
onMounted(refresh);
const exampleQueue=ref<InstanceType<typeof SenseExampleQueue>|null>(null);
function hasUnsavedWork(){return busy.value||!!pending.value||unsavedRecognition.value||(started.value&&!!currentItem.value)||!!exampleQueue.value?.hasUnsavedWork()}
function allowLeave(){return !busy.value&&(exampleQueue.value?.allowLeave()??true)&&(!(pending.value||unsavedRecognition.value||started.value&&currentItem.value)||window.confirm('离开未完成或尚未确认保存的学习？已确认保存的记录将保留。'))}
defineExpose({allowLeave,hasUnsavedWork});
</script>
<template>
 <section class="personal-practice panel" aria-label="个人义项复习">
  <div class="section-title"><div><h2>{{recognition?'词块速览':mode==='collocation'?'搭配复习 · FSRS':'义项复习 · FSRS'}}</h2><p class="sub">{{recognition?'先看英文表达，回忆含义后揭晓释义，快速筛查陌生词块。完成整轮后保存独立识别记录，FSRS 和星级保持原样。':mode==='collocation'?'根据中文含义主动回忆完整词块；自评后独立安排下次复习。':'按不同语境回忆同一义项；优先近期未练习的例句，保留同一 FSRS 卡片。'}}</p></div></div>
  <template v-if="!started">
   <label class="scope">复习对象 <select v-model="mode" :disabled="busy||exampleQueueOpen" @change="refresh"><option value="sense">个人义项</option><option value="collocation">搭配与固定短语</option></select></label>
   <label v-if="mode==='collocation'" class="scope">学习方式 <select v-model="direction" :disabled="busy" @change="refresh"><option value="recognition">词块速览 · 英→中</option><option value="recall">主动回忆 · 中→英（FSRS）</option></select></label>
   <label class="scope">练习范围 <select v-model="scope" :disabled="busy||!!props.senseId||exampleQueueOpen" @change="refresh"><option value="">全部词库及个人词汇</option><option v-for="bank in banks" :key="bank.id" :value="bank.id">{{bankLabel(bank.name)}}</option></select></label>
   <div v-if="recognition&&summary?.recognition" class="sense-counts">
    <div><strong>{{summary.recognition.ready}}</strong><span>可速览</span></div><div><strong>{{summary.recognition.reinforce}}</strong><span>优先补强</span></div><div><strong>{{summary.recognition.cooling}}</strong><span>冷却中</span></div>
   </div>
   <div v-else-if="summary" class="sense-counts">
    <div><strong>{{summary.due}}</strong><span>已到期</span></div>
    <div><strong>{{summary.newCount}}</strong><span>待学习</span></div>
    <div><strong>{{summary.upcoming}}</strong><span>未来复习</span></div>
    <div v-if="mode==='sense'"><strong>{{summary.missingExample}}</strong><span>待补例句</span></div>
   </div>
   <p v-if="props.senseId" class="sub">指定义项复习 · 仅加载当前义项，遵守 FSRS 到期规则。</p><p v-if="recognition&&summary?.recognition" class="sub">在到期与新卡范围内，待巩固24小时后优先复现，能理解7天后重入候选。按服务器保存时间及当前内容版本核对最近7天、最多200轮识别记录。{{summary.recognition.historyLimited?'历史超过200轮，较早记录可能未参与本次排序。':''}}</p><p v-else-if="summary" class="sub">每轮最多 {{props.limit??10}} {{mode==='collocation'?'条搭配':'个义项'}}，优先最早到期的卡片，再加入新卡；归档记录不参与。</p>
   <p v-if="!recognition&&summary?.nextDueAt" class="sub">下一次计划复习：{{new Date(summary.nextDueAt).toLocaleString()}}</p>
   <SenseExampleQueue ref="exampleQueue" v-if="mode==='sense'&&summary&&(summary.missingExample>0||exampleQueueOpen)" :key="scope+':'+(props.senseId||'')" :bank-id="scope" :sense-id="props.senseId" @saved="run(load)" @open-change="exampleQueueOpen=$event" />
   <p v-if="summary&&!summary.items.length" class="sub">{{recognition&&summary.recognition?.cooling?'本范围的识别候选正在冷却，可稍后复现或切换主动回忆。':mode==='collocation'?'当前暂无到期或新搭配。可在义项搭配库新增词块，或等待复习到期。':'当前范围暂无可练习的义项。可在目标词库的词汇编辑面板添加义项及例句，或等待已安排的复习到期。'}}</p>
   <div v-if="recognition" class="recognition-history"><button type="button" class="quiet" :disabled="busy" @click="loadRecognitionHistory">读取最近词块速览记录</button>
    <p v-if="recognitionHistory&&!recognitionHistory.length" class="sub">暂无已保存轮次。</p>
    <template v-if="recognitionHistory?.length"><p class="sub">最近10轮（全部词库范围），按服务器保存时间排列。</p><details v-for="row in recognitionHistory" :key="row.id"><summary>{{new Date(row.savedAt).toLocaleString()}} · {{row.items.filter(i=>i.known).length}} / {{row.items.length}} 能理解</summary><p v-for="item in row.items" :key="item.id"><strong lang="en">{{item.phrase}}</strong> · {{item.meaning}} · {{item.known?'能理解':'待巩固'}}</p></details></template>
   </div>
   <div class="row"><button type="button" :disabled="busy||exampleQueueOpen||!summary?.items.length" @click="start">{{recognition?'开始词块速览':mode==='collocation'?'开始搭配复习':'开始一轮义项复习'}}</button><button type="button" class="quiet" :disabled="busy||exampleQueueOpen" @click="refresh">刷新队列</button></div>
  </template>
  <template v-else>
   <div class="section-title"><span>{{recognition?'已速览 '+previewProgress.completed:'已保存 '+saved}} / {{session.length}}</span><button type="button" class="quiet" :disabled="busy" @click="finish">{{currentItem?'结束本轮':'返回队列'}}</button></div>
   <progress :value="recognition?previewProgress.completed:saved" :max="session.length" aria-label="本轮学习进度"/>
   <template v-if="currentItem">
    <template v-if="recognition"><h3 lang="en">{{currentItem.text}}</h3><p v-if="currentItem.example" class="context" lang="en">{{currentItem.example}}</p><p class="sub">先确认你理解的含义，再核对已收藏义项。</p></template><template v-else-if="mode==='collocation'"><h3>{{currentItem.meaning}}</h3><p class="sub">先主动回忆收藏的完整英文搭配，再查看目标表达并自评。</p></template><template v-else><h3>{{currentItem.text}} <small>{{currentItem.part}}</small></h3><p class="context">{{currentItem.example}}</p><p class="sub">回忆这个语境中的具体含义，再查看释义并自评。</p></template>
    <button v-if="!revealed" type="button" @click="revealed=true">{{recognition?'查看释义':mode==='collocation'?'查看英文搭配':'查看释义'}}</button>
    <template v-else>
     <p><strong>{{recognition?currentItem.meaning:mode==='collocation'?currentItem.text:currentItem.meaning}}</strong></p><p v-if="mode==='collocation'&&!recognition&&currentItem.example" class="context">{{currentItem.example}}</p>
     <div v-if="recognition" class="row rating-buttons"><button type="button" :disabled="busy" @click="recordRecognition(false)">待巩固</button><button type="button" :disabled="busy" @click="recordRecognition(true)">能理解</button></div><div v-else class="row rating-buttons"><button v-for="choice in choices" :key="choice.value" type="button" :disabled="busy||!!pending&&pending.rating!==choice.value" @click="submit(choice.value)">{{pending?.rating===choice.value?'重试 · ':''}}{{choice.label}}</button></div>
    </template>
   </template>
   <template v-else-if="recognition">
    <h3>本轮词块速览完成</h3>
    <div class="sense-counts"><div><strong>{{previewProgress.known}}</strong><span>能理解</span></div><div><strong>{{previewProgress.unfamiliar}}</strong><span>待巩固</span></div></div>
    <p v-if="roundSaved" role="status">本轮识别记录已保存至服务器。</p><p v-else class="sub">本轮记录尚未确认保存。完成提交前请保留页面。</p><button v-if="!roundSaved&&roundSubmission" type="button" :disabled="busy" @click="saveRecognition">保存 / 重试本轮记录</button>
    <p class="sub">自评记录与主动回忆计划独立；未完成的轮次不进入历史。</p>
    <details v-if="previewProgress.unfamiliar"><summary>待巩固词块（{{previewProgress.unfamiliar}}）</summary><p v-for="item in session.filter(row=>recognitionResults.some(result=>result.id===row.id&&!result.known))" :key="item.id"><strong lang="en">{{item.text}}</strong> · {{item.meaning}}</p></details>
   </template>
   <template v-else>
    <h3>本轮复习完成</h3>
    <p>已保存 {{saved}} 条自评及下一次复习计划。</p>
    <div class="sense-counts"><div v-for="choice in choices" :key="choice.value"><strong>{{ratings.filter(x=>x===choice.value).length}}</strong><span>{{choice.label}}</span></div></div>
    <p class="sub">本轮为回忆自评，星级及普通答题正确率保持独立。</p>
   </template>
  </template>
  <LoadingSkeleton v-if="busy" layout="lines" :rows="2" label="正在处理学习队列"/>
  <p v-if="error" role="alert">{{error}}</p>
 </section>
</template>
<style scoped>
.personal-practice{margin-top:18px;min-width:0}.scope{display:grid;gap:6px;margin:12px 0}.scope select{width:100%;max-width:480px;padding:8px;color:inherit;background:var(--surface,#fff);border:1px solid #8886;border-radius:8px}.sense-counts{display:grid;grid-template-columns:repeat(4,minmax(0,1fr));gap:8px;margin:16px 0}.sense-counts div{display:grid;gap:5px;border:1px solid #8884;border-radius:8px;padding:10px}.sense-counts strong{font-size:1.35rem;font-variant-numeric:tabular-nums}.sense-counts span{font-size:.8rem}.context{font-size:1.15rem;line-height:1.6}.row{flex-wrap:wrap}progress{width:100%}small{font-size:.8rem;font-weight:400}@media(max-width:600px){.sense-counts{grid-template-columns:repeat(2,minmax(0,1fr))}}
</style>
