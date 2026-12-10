<script setup lang="ts">
import { computed, onMounted, ref } from 'vue';
import { bankLabel } from './vocabulary-tags';
import SenseExampleQueue from './SenseExampleQueue.vue';
const props=defineProps<{banks:{id:string;name:string}[];current:string|null;limit?:number;senseId?:string}>();
type Item={id:string;wordId?:string;version?:number;text:string;part:string;meaning:string;example:string;exampleId?:string|null;reviewDueAt:string|null;reviewVersion:number};
type Queue={due:number;newCount:number;upcoming:number;missingExample:number;nextDueAt:string|null;items:Item[]};
const mode=ref<'sense'|'collocation'>('sense');
const scope=ref(props.current??''),summary=ref<Queue|null>(null),session=ref<Item[]>([]),index=ref(0),ratings=ref<number[]>([]),started=ref(false),revealed=ref(false),busy=ref(false),error=ref('');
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
 summary.value=await api<Queue>((mode.value==='collocation'?'/practice/collocation-reviews?':'/practice/personal-senses?')+query);
}
function refresh(){void run(async()=>{summary.value=null;await load()})}
function start(){void run(async()=>{
 await load();
 if(!summary.value?.items.length)return;
 session.value=summary.value.items;index.value=0;ratings.value=[];pending.value=null;revealed.value=false;started.value=true;
})}
function submit(rating:number){void run(async()=>{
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
 if(currentItem.value&&!pending.value&&!window.confirm('结束本轮？已保存的复习记录将保留。'))return;
 started.value=false;session.value=[];pending.value=null;refresh();
}
onMounted(refresh);
const exampleQueue=ref<InstanceType<typeof SenseExampleQueue>|null>(null);
function hasUnsavedWork(){return busy.value||!!pending.value||(started.value&&!!currentItem.value)||!!exampleQueue.value?.hasUnsavedWork()}
function allowLeave(){return !busy.value&&(exampleQueue.value?.allowLeave()??true)&&(!(pending.value||started.value&&currentItem.value)||window.confirm('离开未完成的义项复习？已提交的评分将保留。'))}
defineExpose({allowLeave,hasUnsavedWork});
</script>
<template>
 <section class="personal-practice panel" aria-label="个人义项复习">
  <div class="section-title"><div><h2>{{mode==='collocation'?'搭配复习 · FSRS':'义项复习 · FSRS'}}</h2><p class="sub">{{mode==='collocation'?'根据中文含义主动回忆完整词块；自评后独立安排下次复习。':'按不同语境回忆同一义项；优先近期未练习的例句，保留同一 FSRS 卡片。'}}</p></div></div>
  <template v-if="!started">
   <label class="scope">复习对象 <select v-model="mode" :disabled="busy||exampleQueueOpen" @change="refresh"><option value="sense">个人义项</option><option value="collocation">搭配与固定短语</option></select></label>
   <label class="scope">练习范围 <select v-model="scope" :disabled="busy||!!props.senseId||exampleQueueOpen" @change="refresh"><option value="">全部词库及个人词汇</option><option v-for="bank in banks" :key="bank.id" :value="bank.id">{{bankLabel(bank.name)}}</option></select></label>
   <div v-if="summary" class="sense-counts">
    <div><strong>{{summary.due}}</strong><span>已到期</span></div>
    <div><strong>{{summary.newCount}}</strong><span>待学习</span></div>
    <div><strong>{{summary.upcoming}}</strong><span>未来复习</span></div>
    <div v-if="mode==='sense'"><strong>{{summary.missingExample}}</strong><span>待补例句</span></div>
   </div>
   <p v-if="props.senseId" class="sub">指定义项复习 · 仅加载当前义项，遵守 FSRS 到期规则。</p><p v-if="summary" class="sub">每轮最多 {{props.limit??10}} {{mode==='collocation'?'条搭配':'个义项'}}，优先最早到期的卡片，再加入新卡；归档记录不参与。</p>
   <p v-if="summary?.nextDueAt" class="sub">下一次计划复习：{{new Date(summary.nextDueAt).toLocaleString()}}</p>
   <SenseExampleQueue ref="exampleQueue" v-if="mode==='sense'&&summary&&(summary.missingExample>0||exampleQueueOpen)" :key="scope+':'+(props.senseId||'')" :bank-id="scope" :sense-id="props.senseId" @saved="run(load)" @open-change="exampleQueueOpen=$event" />
   <p v-if="summary&&!summary.items.length" class="sub">{{mode==='collocation'?'当前暂无到期或新搭配。可在义项搭配库新增词块，或等待复习到期。':'当前范围暂无可练习的义项。可在目标词库的词汇编辑面板添加义项及例句，或等待已安排的复习到期。'}}</p>
   <div class="row"><button type="button" :disabled="busy||exampleQueueOpen||!summary?.items.length" @click="start">{{mode==='collocation'?'开始搭配复习':'开始一轮义项复习'}}</button><button type="button" class="quiet" :disabled="busy||exampleQueueOpen" @click="refresh">刷新队列</button></div>
  </template>
  <template v-else>
   <div class="section-title"><span>已保存 {{saved}} / {{session.length}}</span><button type="button" class="quiet" :disabled="busy" @click="finish">{{currentItem?'结束本轮':'返回队列'}}</button></div>
   <progress :value="saved" :max="session.length" aria-label="本轮已保存进度"/>
   <template v-if="currentItem">
    <template v-if="mode==='collocation'"><h3>{{currentItem.meaning}}</h3><p class="sub">先主动回忆收藏的完整英文搭配，再查看目标表达并自评。</p></template><template v-else><h3>{{currentItem.text}} <small>{{currentItem.part}}</small></h3><p class="context">{{currentItem.example}}</p><p class="sub">回忆这个语境中的具体含义，再查看释义并自评。</p></template>
    <button v-if="!revealed" type="button" @click="revealed=true">{{mode==='collocation'?'查看英文搭配':'查看释义'}}</button>
    <template v-else>
     <p><strong>{{mode==='collocation'?currentItem.text:currentItem.meaning}}</strong></p><p v-if="mode==='collocation'&&currentItem.example" class="context">{{currentItem.example}}</p>
     <div class="row rating-buttons"><button v-for="choice in choices" :key="choice.value" type="button" :disabled="busy||!!pending&&pending.rating!==choice.value" @click="submit(choice.value)">{{pending?.rating===choice.value?'重试 · ':''}}{{choice.label}}</button></div>
    </template>
   </template>
   <template v-else>
    <h3>本轮复习完成</h3>
    <p>已保存 {{saved}} 条自评及下一次复习计划。</p>
    <div class="sense-counts"><div v-for="choice in choices" :key="choice.value"><strong>{{ratings.filter(x=>x===choice.value).length}}</strong><span>{{choice.label}}</span></div></div>
    <p class="sub">本轮为回忆自评，星级及普通答题正确率保持独立。</p>
   </template>
  </template>
  <p v-if="busy" class="sub" aria-live="polite">正在处理…</p>
  <p v-if="error" role="alert">{{error}}</p>
 </section>
</template>
<style scoped>
.personal-practice{margin-top:18px;min-width:0}.scope{display:grid;gap:6px;margin:12px 0}.scope select{width:100%;max-width:480px;padding:8px;color:inherit;background:var(--surface,#fff);border:1px solid #8886;border-radius:8px}.sense-counts{display:grid;grid-template-columns:repeat(4,minmax(0,1fr));gap:8px;margin:16px 0}.sense-counts div{display:grid;gap:5px;border:1px solid #8884;border-radius:8px;padding:10px}.sense-counts strong{font-size:1.35rem;font-variant-numeric:tabular-nums}.sense-counts span{font-size:.8rem}.context{font-size:1.15rem;line-height:1.6}.row{flex-wrap:wrap}progress{width:100%}small{font-size:.8rem;font-weight:400}@media(max-width:600px){.sense-counts{grid-template-columns:repeat(2,minmax(0,1fr))}}
</style>
