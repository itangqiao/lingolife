<script setup lang="ts">
import {computed,onMounted,reactive,ref} from 'vue';
import {expansionCheckpointKey,parseExpansionCheckpoint,restoreExpansionCheckpoint} from '../model/expansion-checkpoint';
import {useWordSpeech} from '../../../composables/useWordSpeech';
import {groupSenseBatch,orderSenseBatch,senseReadingSelection,type SenseContext} from '../../vocabulary/model/sense-batch';
import {collocationReadingLocation,expansionReadingSelection,type ExpansionReadingResult} from '../../collocations/model/collocation-reading';
type Kind='sense'|'collocation'|'phrase';
type Item={id:string;wordId:string;headword:string;text:string;meaning:string;part:string;example:string;kind:Kind;category:string;rank:number|null;familiarRanked?:boolean;senseId?:string;senseFingerprint?:string;fingerprint?:string;version?:number;dueAt?:string|null};
type Snapshot={id:string;unit:string;_count:{entries:number}};
const props=defineProps<{snapshots:Snapshot[];blocked:boolean}>();
const emit=defineEmits<{refresh:[]}>();
const open=ref(false),kind=ref<Kind>('sense'),category=ref('all'),multiOnly=ref(true),snapshotId=ref(''),band=ref(1),size=ref(30),rows=ref<Item[]>([]),total=ref(0),loaded=ref(false),busy=ref(false),error=ref(''),confirmed=ref(0),promoted=ref(0),skipped=ref(0),deferred=ref(0),checkpointError=ref(''),restoreNotice=ref(''),restoring=ref(true);
const requests=reactive(new Map<string,{id:string;action:'known'|'later'}>());
type GapSummary={headwords:number;senses:number;ready:number;cooling:number};
type ExpansionQueue={total:number;items:Item[];senseContexts?:SenseContext[];gapSummary?:GapSummary|null};
const knownOnly=ref(false),gapSummary=ref<GapSummary|null>(null);
const senseContexts=ref<SenseContext[]>([]),senseView=ref<'grouped'|'list'>('grouped');
const senseGroups=computed(()=>kind.value==='sense'?groupSenseBatch(rows.value,senseContexts.value):[]);
const currentSenseGroup=computed(()=>senseGroups.value[0]??null);
const visibleRows=computed(()=>kind.value==='sense'&&senseView.value==='grouped'?currentSenseGroup.value?.items??[]:rows.value);
const knownLabels:Record<string,string>={PASSIVE:'1 星 · 能理解',LEARNING:'2 星 · 正在运用',ACTIVE:'3 星 · 主动使用'};
const readingResults=ref<ExpansionReadingResult[]>([]);
const readingTerms=computed(()=>expansionReadingSelection(readingResults.value));
const readingLocation=computed(()=>collocationReadingLocation(readingTerms.value));
const senseReadingTerms=computed(()=>senseReadingSelection(readingResults.value));
const senseReadingLocation=computed(()=>senseReadingTerms.value.length?{name:'reading-lab',query:{targets:senseReadingTerms.value.join(', '),unopened:'1'}}:null);
const {supported,play,stop,playing,spokenText}=useWordSpeech();
const lemmas=computed(()=>props.snapshots.filter(s=>s.unit==='lemma'));
const maxBand=computed(()=>Math.min(10,Math.max(1,Math.ceil((lemmas.value.find(s=>s.id===snapshotId.value)?._count.entries??1000)/1000))));
const labels:Record<string,string>={collocation:'常见搭配',fixed:'固定表达',phrasal:'短语动词',pattern:'句型结构'};
async function api<T>(path:string,init?:RequestInit):Promise<T>{const res=await fetch('/api'+path,{...init,headers:{'Content-Type':'application/json'}});const body=await res.json();if(!res.ok)throw Error(Array.isArray(body.message)?body.message.join('；'):body.message||'请求失败');return body}
const query=()=>new URLSearchParams({kind:kind.value,category:category.value,multiOnly:String(multiOnly.value),knownOnly:String(kind.value==='sense'&&knownOnly.value),snapshotId:kind.value==='phrase'?'':snapshotId.value,band:String(band.value)});
function persist(){try{if(rows.value.length)localStorage.setItem(expansionCheckpointKey,JSON.stringify({version:1,kind:kind.value,category:category.value,multiOnly:multiOnly.value,knownOnly:kind.value==='sense'&&knownOnly.value,snapshotId:snapshotId.value,band:band.value,size:size.value,rows:rows.value.map(({id,kind,senseFingerprint,fingerprint,version})=>({id,kind,senseFingerprint,fingerprint,version})),total:total.value,confirmed:confirmed.value,promoted:promoted.value,skipped:skipped.value,deferred:deferred.value,requests:[...requests]}));else localStorage.removeItem(expansionCheckpointKey);checkpointError.value=''}catch{checkpointError.value='专项断点保存失败；已提交的学习状态仍保留。'}}
async function restore(){
 restoring.value=true;restoreNotice.value='';
 try{
  const raw=localStorage.getItem(expansionCheckpointKey);
  if(raw===null){checkpointError.value='';return}
  const data=parseExpansionCheckpoint(raw);if(!data)throw Error('断点无效');
  readingResults.value=[];
  kind.value=data.kind;category.value=data.category;multiOnly.value=data.multiOnly;knownOnly.value=data.knownOnly??false;gapSummary.value=null;snapshotId.value=data.snapshotId;band.value=data.band;size.value=data.size;
  const q=query();q.set('ids',data.rows.map(x=>x.id).join(','));
  const result=await api<ExpansionQueue>('/vocabulary/breadth/expansion?'+q);
  const restored=restoreExpansionCheckpoint(data,result.items);
  requests.clear();rows.value=kind.value==='sense'?orderSenseBatch(restored.rows):restored.rows;senseContexts.value=result.senseContexts??[];
  total.value=data.total;confirmed.value=data.confirmed;promoted.value=data.promoted;deferred.value=data.deferred;skipped.value=data.skipped+restored.removed;
  for(const [id,request] of restored.requests)requests.set(id,request);
  open.value=true;loaded.value=true;persist();
  if(restored.removed)restoreNotice.value='已恢复专项批次；'+restored.removed+' 项状态变化或未确认提交已跳过。请以数据库掌握度和复现时间为准。';
 }catch{checkpointError.value='专项断点恢复失败，原断点保留；可重试恢复或结束断点后新建批次。';open.value=true}finally{restoring.value=false}
}
onMounted(()=>void restore());
function endBatch(){if(busy.value||!window.confirm('结束专项批次？已保存记录保留。'))return;rows.value=[];senseContexts.value=[];gapSummary.value=null;readingResults.value=[];requests.clear();restoreNotice.value='';stop();persist()}
async function load(){
 if(busy.value||props.blocked||restoring.value)return;
 if((rows.value.length||checkpointError.value)&&!window.confirm('更换当前专项批次或覆盖原断点？已保存的确认记录保留。'))return;
 busy.value=true;error.value='';restoreNotice.value='';stop();
 try{
  const q=query();
  const result=await api<ExpansionQueue>('/vocabulary/breadth/expansion?'+q);
  const selected=result.items.slice(0,size.value);rows.value=kind.value==='sense'?orderSenseBatch(selected):selected;senseContexts.value=result.senseContexts??[];gapSummary.value=result.gapSummary??null;readingResults.value=[];total.value=result.total;confirmed.value=0;promoted.value=0;skipped.value=0;deferred.value=0;requests.clear();loaded.value=true;persist();
 }catch(e){error.value=e instanceof Error?e.message:'读取失败'}finally{busy.value=false}
}
async function startPlanned(target:'sense'|'collocation'){
 if(busy.value||props.blocked||restoring.value||rows.value.length||checkpointError.value)return;
 busy.value=true;error.value='';restoreNotice.value='';open.value=true;stop();
 try{const q=new URLSearchParams({kind:target,multiOnly:'false',scheduled:'true'});const result=await api<ExpansionQueue>('/vocabulary/breadth/expansion?'+q);
 kind.value=target;category.value='all';multiOnly.value=false;knownOnly.value=false;gapSummary.value=null;snapshotId.value='';band.value=1;rows.value=target==='sense'?orderSenseBatch(result.items):result.items;senseContexts.value=result.senseContexts??[];readingResults.value=[];total.value=result.total;confirmed.value=0;promoted.value=0;skipped.value=0;deferred.value=0;requests.clear();loaded.value=true;persist();if(!rows.value.length)error.value='当前专项建议已完成或暂无可学项目。';
 }catch(e){error.value=e instanceof Error?e.message:'计划读取失败'}finally{busy.value=false}
}
function toggle(){open.value=!open.value;if(open.value&&!loaded.value&&!snapshotId.value)snapshotId.value=lemmas.value[0]?.id??'';if(!open.value)stop()}
async function confirm(item:Item,action:'known'|'later'='known'){
 if(busy.value||props.blocked||!rows.value.some(x=>x.id===item.id))return;
 const prior=requests.get(item.id);if(prior&&prior.action!==action){error.value='上次请求尚未确认，请重试原操作或跳过。';return}
 const request=prior??{id:crypto.randomUUID(),action};requests.set(item.id,request);persist();busy.value=true;error.value='';
 try{
  let didPromote=false;
  if(item.kind==='phrase'){
   const id=request.id;
   const result=await api<{decision:{before:string;after:string}}>('/words/'+encodeURIComponent(item.wordId)+'/breadth-decision',{method:'POST',body:JSON.stringify({id,action})});didPromote=result.decision.before==='NEW'&&result.decision.after==='PASSIVE';
  }else if(action==='later'){await api('/vocabulary/breadth/expansion/'+item.kind+'/'+encodeURIComponent(item.id)+'/later',{method:'POST',body:JSON.stringify({senseId:item.senseId,senseFingerprint:item.senseFingerprint,fingerprint:item.fingerprint,version:item.version,requestId:request.id})})}else{const result=await api<{promoted:boolean}>('/vocabulary/breadth/expansion/'+item.kind+'/'+encodeURIComponent(item.id),{method:'PATCH',body:JSON.stringify({senseId:item.senseId,senseFingerprint:item.senseFingerprint,fingerprint:item.fingerprint,version:item.version})});didPromote=result.promoted}
  if(didPromote)promoted.value++;
  readingResults.value.push({kind:item.kind,text:item.kind==='sense'?item.headword:item.text,action});
  requests.delete(item.id);rows.value=rows.value.filter(x=>x.id!==item.id);if(action==='known')confirmed.value++;else deferred.value++;persist();stop();emit('refresh');
 }catch(e){error.value=e instanceof Error?e.message:'保存失败，请重试或跳过'}finally{busy.value=false}
}
defineExpose({startPlanned,hasUnsavedWork:()=>busy.value||restoring.value||!!(rows.value.length&&checkpointError.value),isActive:()=>restoring.value||busy.value||rows.value.length>0||!!checkpointError.value,allowLeave:()=>!restoring.value&&!busy.value&&(!rows.value.length||!checkpointError.value||window.confirm('专项断点可能无法保存，仍要离开？'))});
function skip(item:Item){if(busy.value||requests.has(item.id)&&!window.confirm('跳过未确认提交？已成功的数据库操作仍保留。'))return;requests.delete(item.id);rows.value=rows.value.filter(x=>x.id!==item.id);skipped.value++;persist();stop()}
</script>
<template>
<section class="panel expansion" data-breadth-detail>
 <div class="row"><h2>义项与词块专项速览</h2><button class="quiet" :disabled="busy" :aria-expanded="open" @click="toggle">{{open?'收起':'展开专项'}}</button></div>
 <template v-if="open">
  <p v-if="blocked" class="sub">请先结束当前词头批次，再开始专项学习。</p><p class="sub">直接浏览个人已建卡的具体释义与词块。确认理解只提升对应义项、搭配或独立短语的一星掌握度；暂缓按 1/3/7 天复现，跳过仅作用于本批。词头排名仅代表所属词头的频率。义项与搭配的自评保持独立，不改变 FSRS；独立短语沿用词汇学习记录。</p>
  <div class="row controls">
   <label>类型 <select v-model="kind" :disabled="restoring||busy||!!rows.length"><option value="sense">具体义项</option><option value="collocation">搭配与固定表达</option><option value="phrase">独立短语</option></select></label>
   <label v-if="kind==='sense'"><input v-model="multiOnly" type="checkbox" :disabled="restoring||busy||!!rows.length"> 仅多义词</label><label v-if="kind==='sense'"><input v-model="knownOnly" type="checkbox" :disabled="restoring||busy||!!rows.length"> 仅已认识词头</label><label v-if="kind==='collocation'">搭配类别 <select v-model="category" :disabled="restoring||busy||!!rows.length"><option value="all">全部</option><option v-for="(name,key) in labels" :key="key" :value="key">{{name}}</option></select></label>
   <label v-if="kind!=='phrase'">来源 <select v-model="snapshotId" :disabled="restoring||busy||!!rows.length" @change="band=1"><option value="">全部个人词汇（字母顺序）</option><option v-for="s in lemmas" :key="s.id" :value="s.id">OANC 书面词头 · {{s.id.slice(-8)}}</option></select></label>
   <label v-if="kind!=='phrase'&&snapshotId">词头梯度 <select v-model.number="band" :disabled="restoring||busy||!!rows.length"><option v-for="n in maxBand" :key="n" :value="n">{{(n-1)*1000+1}}–{{n*1000}}</option></select></label>
   <label>每批 <select v-model.number="size" :disabled="restoring||busy||!!rows.length"><option v-for="n in [20,30,50,100]" :key="n" :value="n">{{n}}</option></select></label>
   <button :disabled="busy||blocked||restoring" @click="load">{{loaded?'重新取一批':'开始专项'}}</button><button v-if="rows.length" class="quiet" :disabled="busy" @click="endBatch">结束本批</button>
  </div>
  <div v-if="kind==='sense'&&gapSummary" class="gap-summary">
   <strong>取批时 · 已认识词头的待学义项</strong>
   <p>{{gapSummary.headwords}} 个词头 · {{gapSummary.senses}} 个陌生义项（可学 {{gapSummary.ready}} · 暂缓中 {{gapSummary.cooling}}）</p>
   <p class="sub">按本次来源与多义词范围统计已建卡、未归档且有释义的 NEW 义项；词头星级至少1星。此处为取批时快照，重新取批更新。词频属于词头，未建卡义项和实际词义掌握不在统计内。</p>
  </div>
  <p v-if="loaded" class="sub" aria-live="polite">批次开始时可学 {{total}} 项 · 本批确认 {{confirmed}} · 实际升星 {{promoted}} · 暂缓 {{deferred}} · 跳过 {{skipped}} · 剩余 {{rows.length}}</p>
  <p v-if="restoreNotice" class="sub" role="status">{{restoreNotice}}</p><p v-if="checkpointError" class="notice error" role="alert">{{checkpointError}} <button v-if="!rows.length" class="quiet" :disabled="busy||restoring" @click="restore()">重试恢复</button><button v-if="!rows.length" class="quiet" :disabled="busy||restoring" @click="endBatch">清除断点</button></p>
  <p v-if="error" class="notice error" role="alert">{{error}}</p>
  <p v-if="loaded&&!rows.length" class="sub">本批已结束或暂无可学内容。可切换范围；缺少个人义项或搭配时请先在目标词库建卡。</p>
  <section v-if="loaded&&!rows.length&&!busy&&!blocked&&!restoring&&!checkpointError&&readingLocation" class="reading-next"><strong>本批词块 · 新语境阅读</strong><p lang="en">{{readingTerms.join(' · ')}}</p><p class="sub">仅依据本次页面内已成功保存的确认或暂缓操作，优先选择暂缓词块。最多8项，匹配任一短语；可替代一次普通阅读，不追加学习配额。刷新后只保留原专项断点及已保存的学习状态。</p><RouterLink :to="readingLocation">寻找尚未开启的文章 →</RouterLink></section>
  <section v-if="loaded&&!rows.length&&!busy&&!blocked&&!restoring&&!checkpointError&&senseReadingLocation" class="reading-next"><strong>本批义项 · 新语境阅读</strong><p lang="en">{{senseReadingTerms.join(' · ')}}</p><p class="sub">依据本次页面内成功保存的义项确认或暂缓记录，优先暂缓词头，最多8项，匹配任一精确词形。进入文章后核对具体含义；词头出现仅提供语境线索。可替代一次普通阅读，不追加专项配额；刷新后临时推荐集合清空。</p><RouterLink :to="senseReadingLocation">寻找尚未开启的文章 →</RouterLink></section>
  <div v-if="kind==='sense'&&rows.length" class="row sense-view">
   <label>显示方式 <select v-model="senseView" :disabled="busy||restoring"><option value="grouped">按词头集中速览</option><option value="list">全部待学义项</option></select></label><span class="sub">本批剩余 {{senseGroups.length}} 个词头 · {{rows.length}} 个义项</span>
  </div>
  <section v-if="kind==='sense'&&senseView==='grouped'&&currentSenseGroup" class="sense-group">
   <div class="row"><h3 lang="en">{{currentSenseGroup.headword}}</h3><span class="sub">{{currentSenseGroup.items.length}} 项待处理 · <template v-if="currentSenseGroup.context">{{currentSenseGroup.context.knownCount}} 项取批时已标记理解及以上</template><template v-else>已理解义项资料未返回</template></span></div>
   <p class="sub">集中学习本批中同一词头的义项，逐项确认或暂缓；处理完自动切换至下一个词头。批次配额仍按义项计数。</p>
   <details v-if="currentSenseGroup.context?.known.length" open>
    <summary class="sub">已标记理解的义项对照（{{currentSenseGroup.context.known.length}} / {{currentSenseGroup.context.knownCount}}）</summary>
    <div v-for="known in currentSenseGroup.context.known" :key="known.id" class="known-sense"><span class="sub">{{known.part}} · {{knownLabels[known.mastery]||known.mastery}}</span><p>{{known.meaning}}</p><p v-if="known.example" class="sub" lang="en">{{known.example}}</p></div>
    <p class="sub">以上为取批时数据库中的自评状态，最多显示6项；仅作对照。归档、未入批及冷却中的待学义项不在此处展示。</p>
   </details>
  </section>
  <article v-for="item in visibleRows" :key="item.id" class="expansion-row">
   <div><strong>{{item.text}}</strong> <span class="sub">{{item.kind==='collocation'?labels[item.category]||item.category:item.category}} · {{item.part}}</span> <button v-if="supported" class="quiet" type="button" @click="playing&&spokenText===item.text?stop():play(item.text)">朗读</button>
    <p>{{item.meaning}}</p><p v-if="requests.has(item.id)" class="sub">上次提交尚未确认，请重试{{requests.get(item.id)?.action==='later'?'暂缓':'确认理解'}}。</p><p v-if="item.example" class="sub">{{item.example}}</p>
    <p v-if="item.dueAt" class="sub">到期复现</p><p v-else-if="item.kind==='sense'&&item.familiarRanked" class="sub">已认识词头 · 词频前一万 · 待学义项</p><p v-if="item.rank!==null" class="sub">词头 {{item.headword}} · 排名 #{{item.rank}}（词头词频）</p>
   </div><div class="row"><button class="quiet" :disabled="busy" @click="skip(item)">跳过</button><button class="quiet" :disabled="busy||blocked||requests.get(item.id)?.action==='known'" @click="confirm(item,'later')">暂缓</button><button :disabled="busy||blocked||requests.get(item.id)?.action==='later'" @click="confirm(item)">确认理解 · 1 星</button></div>
  </article>
 </template>
</section>
</template>
<style scoped>.expansion{display:grid;gap:8px}.expansion h2,.expansion p{margin:0}.controls{flex-wrap:wrap;align-items:center}.controls label{display:flex;align-items:center;gap:5px}.expansion-row{display:flex;align-items:center;justify-content:space-between;gap:12px;flex-wrap:wrap;border-top:1px solid #8883;padding:9px 0}.expansion-row>div:first-child{flex:1;min-width:180px}.expansion-row p{margin:3px 0;overflow-wrap:anywhere}.expansion-row button{white-space:nowrap}.reading-next{display:grid;gap:6px;border-top:1px solid #8883;padding:10px 0;overflow-wrap:anywhere}.reading-next a{justify-self:start}.sense-view{flex-wrap:wrap}.sense-view label{display:flex;align-items:center;gap:6px}.sense-group{display:grid;gap:8px;padding:10px 0;border-top:1px solid #8883}.sense-group h3{margin:0;font-size:1.35rem;overflow-wrap:anywhere}.sense-group .row{flex-wrap:wrap}.known-sense{padding:6px 0;border-top:1px solid #8882}.known-sense p{margin:3px 0;overflow-wrap:anywhere}.gap-summary{display:grid;gap:5px;border-top:1px solid #8883;padding:8px 0}</style>
