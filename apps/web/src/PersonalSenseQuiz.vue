<script setup lang="ts">
import { computed, ref } from 'vue';
import { bankLabel } from './vocabulary-tags';
const props=defineProps<{banks:{id:string;name:string}[];current:string|null;limit?:number;senseId?:string;initialMode?:'meaning'|'blank'|'mixed'}>();
type Mode='meaning'|'blank'|'mixed';
type Item={id:string;kind:'meaning'|'blank';prompt:string;options:string[];part:string;wordText?:string;clue?:string};
type Result={correct:boolean;answer:string;wordText:string;meaning:string;example:string;part:string};
const scope=ref(props.current??''),mode=ref<Mode>(props.initialMode??'mixed'),items=ref<Item[]>([]),results=ref<Result[]>([]),index=ref(0),answer=ref(''),pending=ref(''),feedback=ref<Result|null>(null),started=ref(false),busy=ref(false),error=ref('');
const item=computed(()=>items.value[index.value]);
const correctCount=computed(()=>results.value.filter(r=>r.correct).length);
async function api<T>(path:string,data:unknown):Promise<T>{
  const r=await fetch('/api/practice/personal-sense-quiz'+path,{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify(data)});
  const body=await r.json().catch(()=>null);
  if(!r.ok)throw Error(Array.isArray(body?.message)?body.message.join('；'):body?.message||'请求失败');
  return body;
}
async function run(action:()=>Promise<void>){
  if(busy.value)return;busy.value=true;error.value='';
  try{await action()}catch(e){error.value=e instanceof Error?e.message:'操作失败'}finally{busy.value=false}
}
function start(){void run(async()=>{
  const response=await api<{items:Item[]}>('',{mode:mode.value,limit:props.limit??10,...(props.senseId?{senseId:props.senseId}:{}),...(scope.value?{bankId:scope.value}:{})});
  if(!response.items.length){error.value='当前范围没有符合条件的题目，请添加含词条原形的例句；辨析题需要同一词条至少两个不同释义及语境。';return}
  items.value=response.items;results.value=[];index.value=0;answer.value='';pending.value='';feedback.value=null;started.value=true;
})}
function submit(value:string){void run(async()=>{
  if(!item.value||feedback.value||!value.trim())return;
  pending.value ||= value.trim();
  const result=await api<Result>('/'+encodeURIComponent(item.value.id)+'/answer',{answer:pending.value});
  feedback.value=result;results.value.push(result);pending.value='';
})}
function next(){index.value++;answer.value='';feedback.value=null;pending.value='';error.value=''}
function finish(){
  if(busy.value)return;
  if(item.value&&!window.confirm('结束练习？已提交的答题记录会保留。'))return;
  started.value=false;items.value=[];pending.value='';error.value='';
}
</script>

<template>
 <section class="panel personal-quiz" aria-label="义项辨析和语境填空">
  <h2>义项实战</h2>
  <p class="sub">使用主例句与有效辅助语境轮换生成客观题；独立判分，不改变星级和 FSRS。</p>
  <template v-if="!started">
   <div class="quiz-fields">
    <label>词库范围 <select v-model="scope" :disabled="busy||!!props.senseId"><option value="">全部词库及个人词汇</option><option v-for="bank in banks" :key="bank.id" :value="bank.id">{{bankLabel(bank.name)}}</option></select></label>
    <label>练习方式 <select v-model="mode" :disabled="busy"><option value="mixed">混合训练</option><option value="meaning">同词多义辨析</option><option value="blank">语境原形填空</option></select></label>
   </div>
   <p v-if="props.senseId" class="sub">指定义项实战 · 同词其他义项仍可用于辨析选项。</p><p class="sub">每轮最多 {{props.limit??10}} 题；优先最近 500 条答题记录中该题型最后答错的义项，其次安排未见记录。同一义项、题型优先选择近期未答过的语境，再选择最久未练习的语境。每轮每个义项最多一题。个人例句和释义仍需人工核对。</p>
   <button type="button" :disabled="busy" @click="start">开始实战</button>
  </template>
  <template v-else>
   <div class="row"><span>已保存 {{results.length}} / {{items.length}}</span><button type="button" class="quiet" :disabled="busy" @click="finish">{{item?'退出':'返回'}}</button></div>
   <progress :value="results.length" :max="items.length" aria-label="已保存题数"/>
   <template v-if="item">
    <h3>{{item.kind==='meaning'?'选择语境中的义项':'填入词条原形'}}</h3>
    <p v-if="item.kind==='meaning'"><strong>{{item.wordText}}</strong> · {{item.part}}</p>
    <p class="prompt">{{item.prompt}}</p>
    <div v-if="item.kind==='meaning'" class="options"><button v-for="option in item.options" :key="option" type="button" class="quiet" :disabled="busy||!!feedback||!!pending&&pending!==option" @click="submit(option)">{{option}}</button></div>
    <template v-else>
     <p class="sub">提示：{{item.part}} · {{item.clue}}。请填写原词条，大小写不计。</p>
     <form class="row" @submit.prevent="submit(answer)"><input v-model="answer" aria-label="填空答案" autocomplete="off" :disabled="busy||!!feedback||!!pending"><button :disabled="busy||!!feedback||!answer.trim()">提交</button></form>
    </template>
    <div v-if="feedback" role="status">
     <p><strong>{{feedback.correct?'回答正确':'再辨析一次'}}</strong> · {{feedback.answer}}</p>
     <p>{{feedback.example}}</p><p>{{feedback.part}} {{feedback.meaning}}</p>
     <button type="button" @click="next">{{index+1===items.length?'查看结果':'下一题'}}</button>
    </div>
   </template>
   <template v-else><h3>本轮完成</h3><p>答对 {{correctCount}} / {{results.length}} 题 · 正确率 {{results.length?Math.round(correctCount/results.length*100):0}}%</p><p class="sub">错题记录已保存，可在下轮练习中再次出现。</p><button type="button" @click="finish">返回练习</button></template>
  </template>
  <p v-if="busy" class="sub" aria-live="polite">正在处理…</p><p v-if="error" role="alert">{{error}}</p>
  <button v-if="pending&&!busy&&!feedback" type="button" class="quiet" @click="submit(pending)">重试原答案</button>
 </section>
</template>
<style scoped>
.personal-quiz{margin-top:18px;min-width:0}.quiz-fields,.options{display:grid;gap:10px;margin:12px 0}.quiz-fields{grid-template-columns:repeat(auto-fit,minmax(160px,1fr))}.quiz-fields label{display:grid;gap:5px}.quiz-fields select{width:100%;padding:8px;color:inherit;background:var(--surface,#fff);border:1px solid #8886;border-radius:8px}.options button{text-align:left;white-space:normal}.prompt{font-size:1.15rem;line-height:1.7}.row{flex-wrap:wrap}progress{width:100%;margin:10px 0}
</style>
