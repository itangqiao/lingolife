<script setup lang="ts">
import {computed,ref} from 'vue';
import {useWordSpeech} from './use-word-speech';
type Kind='sense'|'collocation'|'phrase';
type Item={id:string;wordId:string;headword:string;text:string;meaning:string;part:string;example:string;kind:Kind;category:string;rank:number|null;senseId?:string;senseFingerprint?:string;fingerprint?:string;version?:number};
type Snapshot={id:string;unit:string;_count:{entries:number}};
const props=defineProps<{snapshots:Snapshot[];blocked:boolean}>();
const emit=defineEmits<{refresh:[]}>();
const open=ref(false),kind=ref<Kind>('sense'),category=ref('all'),multiOnly=ref(true),snapshotId=ref(''),band=ref(1),size=ref(30),rows=ref<Item[]>([]),total=ref(0),loaded=ref(false),busy=ref(false),error=ref(''),confirmed=ref(0),promoted=ref(0),skipped=ref(0);
const requests=new Map<string,string>();
const {supported,play,stop,playing,spokenText}=useWordSpeech();
const lemmas=computed(()=>props.snapshots.filter(s=>s.unit==='lemma'));
const maxBand=computed(()=>Math.min(10,Math.max(1,Math.ceil((lemmas.value.find(s=>s.id===snapshotId.value)?._count.entries??1000)/1000))));
const labels:Record<string,string>={collocation:'常见搭配',fixed:'固定表达',phrasal:'短语动词',pattern:'句型结构'};
async function api<T>(path:string,init?:RequestInit):Promise<T>{const res=await fetch('/api'+path,{...init,headers:{'Content-Type':'application/json'}});const body=await res.json();if(!res.ok)throw Error(Array.isArray(body.message)?body.message.join('；'):body.message||'请求失败');return body}
async function load(){
 if(busy.value||props.blocked)return;
 if(rows.value.length&&!window.confirm('更换当前专项批次？已保存的确认记录保留。'))return;
 busy.value=true;error.value='';stop();
 try{
  const q=new URLSearchParams({kind:kind.value,category:category.value,multiOnly:String(multiOnly.value),snapshotId:kind.value==='phrase'?'':snapshotId.value,band:String(band.value)});
  const result=await api<{total:number;items:Item[]}>('/vocabulary/breadth/expansion?'+q);
  rows.value=result.items.slice(0,size.value);total.value=result.total;confirmed.value=0;promoted.value=0;skipped.value=0;loaded.value=true;
 }catch(e){error.value=e instanceof Error?e.message:'读取失败'}finally{busy.value=false}
}
function toggle(){open.value=!open.value;if(open.value&&!loaded.value&&!snapshotId.value)snapshotId.value=lemmas.value[0]?.id??'';if(!open.value)stop()}
async function confirm(item:Item){
 if(busy.value||props.blocked||!rows.value.some(x=>x.id===item.id))return;
 busy.value=true;error.value='';
 try{
  let didPromote=false;
  if(item.kind==='phrase'){
   const id=requests.get(item.id)??crypto.randomUUID();requests.set(item.id,id);
   const result=await api<{decision:{before:string;after:string}}>('/words/'+encodeURIComponent(item.wordId)+'/breadth-decision',{method:'POST',body:JSON.stringify({id,action:'known'})});requests.delete(item.id);didPromote=result.decision.before==='NEW'&&result.decision.after==='PASSIVE';
  }else{const result=await api<{promoted:boolean}>('/vocabulary/breadth/expansion/'+item.kind+'/'+encodeURIComponent(item.id),{method:'PATCH',body:JSON.stringify({senseId:item.senseId,senseFingerprint:item.senseFingerprint,fingerprint:item.fingerprint,version:item.version})});didPromote=result.promoted}
  if(didPromote)promoted.value++;
  rows.value=rows.value.filter(x=>x.id!==item.id);confirmed.value++;stop();emit('refresh');
 }catch(e){error.value=e instanceof Error?e.message:'保存失败，请重试或跳过'}finally{busy.value=false}
}
defineExpose({isActive:()=>busy.value||rows.value.length>0,allowLeave:()=>!busy.value&&(!rows.value.length||window.confirm('离开专项速览？已确认的掌握状态保留，未完成的专项批次将结束。'))});
function skip(item:Item){if(busy.value)return;rows.value=rows.value.filter(x=>x.id!==item.id);skipped.value++;stop()}
</script>
<template>
<section class="panel expansion" data-breadth-detail>
 <div class="row"><h2>义项与词块专项速览</h2><button class="quiet" :disabled="busy" :aria-expanded="open" @click="toggle">{{open?'收起':'展开专项'}}</button></div>
 <template v-if="open">
  <p v-if="blocked" class="sub">请先结束当前词头批次，再开始专项学习。</p><p class="sub">直接浏览个人已建卡的具体释义与词块。确认理解只提升对应义项、搭配或独立短语的一星掌握度；跳过仅作用于本批。词头排名仅代表所属词头的频率。义项与搭配的自评保持独立，不改变 FSRS；独立短语沿用词汇学习记录。</p>
  <div class="row controls">
   <label>类型 <select v-model="kind" :disabled="busy||!!rows.length"><option value="sense">具体义项</option><option value="collocation">搭配与固定表达</option><option value="phrase">独立短语</option></select></label>
   <label v-if="kind==='sense'"><input v-model="multiOnly" type="checkbox" :disabled="busy||!!rows.length"> 仅多义词</label><label v-if="kind==='collocation'">搭配类别 <select v-model="category" :disabled="busy||!!rows.length"><option value="all">全部</option><option v-for="(name,key) in labels" :key="key" :value="key">{{name}}</option></select></label>
   <label v-if="kind!=='phrase'">来源 <select v-model="snapshotId" :disabled="busy||!!rows.length" @change="band=1"><option value="">全部个人词汇（字母顺序）</option><option v-for="s in lemmas" :key="s.id" :value="s.id">OANC 书面词头 · {{s.id.slice(-8)}}</option></select></label>
   <label v-if="kind!=='phrase'&&snapshotId">词头梯度 <select v-model.number="band" :disabled="busy||!!rows.length"><option v-for="n in maxBand" :key="n" :value="n">{{(n-1)*1000+1}}–{{n*1000}}</option></select></label>
   <label>每批 <select v-model.number="size" :disabled="busy||!!rows.length"><option v-for="n in [20,30,50,100]" :key="n" :value="n">{{n}}</option></select></label>
   <button :disabled="busy||blocked" @click="load">{{loaded?'重新取一批':'开始专项'}}</button><button v-if="rows.length" class="quiet" :disabled="busy" @click="rows=[];stop()">结束本批</button>
  </div>
  <p v-if="loaded" class="sub" aria-live="polite">批次开始时可学 {{total}} 项 · 本批确认 {{confirmed}} · 实际升星 {{promoted}} · 跳过 {{skipped}} · 剩余 {{rows.length}}</p>
  <p v-if="error" class="notice error" role="alert">{{error}}</p>
  <p v-if="loaded&&!rows.length" class="sub">本批已结束或暂无可学内容。可切换范围；缺少个人义项或搭配时请先在目标词库建卡。</p>
  <article v-for="item in rows" :key="item.id" class="expansion-row">
   <div><strong>{{item.text}}</strong> <span class="sub">{{item.kind==='collocation'?labels[item.category]||item.category:item.category}} · {{item.part}}</span> <button v-if="supported" class="quiet" type="button" @click="playing&&spokenText===item.text?stop():play(item.text)">朗读</button>
    <p>{{item.meaning}}</p><p v-if="item.example" class="sub">{{item.example}}</p>
    <p v-if="item.rank!==null" class="sub">词头 {{item.headword}} · 排名 #{{item.rank}}（词头词频）</p>
   </div><div class="row"><button class="quiet" :disabled="busy" @click="skip(item)">跳过</button><button :disabled="busy||blocked" @click="confirm(item)">确认理解 · 1 星</button></div>
  </article>
 </template>
</section>
</template>
<style scoped>.expansion{display:grid;gap:8px}.expansion h2,.expansion p{margin:0}.controls{flex-wrap:wrap;align-items:center}.controls label{display:flex;align-items:center;gap:5px}.expansion-row{display:flex;align-items:center;justify-content:space-between;gap:12px;flex-wrap:wrap;border-top:1px solid #8883;padding:9px 0}.expansion-row>div:first-child{flex:1;min-width:180px}.expansion-row p{margin:3px 0;overflow-wrap:anywhere}.expansion-row button{white-space:nowrap}</style>
