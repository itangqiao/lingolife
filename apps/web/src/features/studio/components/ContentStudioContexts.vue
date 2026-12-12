<script setup lang="ts">
import LoadingSkeleton from '../../../components/LoadingSkeleton.vue';
import {computed,ref,onMounted,onBeforeUnmount} from 'vue';
import { useVocabulary } from '../../vocabulary/store/vocabulary-state';
import { api } from '../../../api/client';
import {bankLabel} from '../../vocabulary/model/vocabulary-tags';
import SenseExampleQueue from '../../vocabulary/components/SenseExampleQueue.vue';
import SenseExampleLibrary from '../../vocabulary/components/SenseExampleLibrary.vue';
import SenseCollocationLibrary from '../../vocabulary/components/SenseCollocationLibrary.vue';
const props=defineProps<{initialBankId:string|null}>();
const emit=defineEmits<{saved:[]}>();
const vocabulary=useVocabulary();
const {banks,allWords,current,loaded,busy:bankBusy,error:bankError}=vocabulary;
type Sense={id:string;part:string;meaning:string;example:string;archivedAt:string|null;reviewVersion:number};
const bankId=ref(props.initialBankId||current.value||''),query=ref(''),mode=ref<'queue'|'examples'|'collocations'>('queue');
const wordId=ref(''),senseId=ref(''),senses=ref<Sense[]>([]),loading=ref(false),error=ref(''),page=ref(1);
const queue=ref<InstanceType<typeof SenseExampleQueue>|null>(null),examples=ref<InstanceType<typeof SenseExampleLibrary>|null>(null),collocations=ref<InstanceType<typeof SenseCollocationLibrary>|null>(null);
const child=computed(()=>queue.value||examples.value||collocations.value);
function isStudioLocked(){return loading.value||!!child.value?.isStudioLocked()}
function hasDraft(){return !!child.value?.hasStudioDraft()}
function allowStudioLeave(){return !isStudioLocked()&&(!hasDraft()||window.confirm('离开将放弃当前未保存的语境草稿，继续？'))}
defineExpose({isStudioLocked,allowStudioLeave,hasUnsavedWork:()=>isStudioLocked()||hasDraft()});
function beforeUnload(event:BeforeUnloadEvent){if(isStudioLocked()||hasDraft()){event.preventDefault();event.returnValue=''}}
onMounted(()=>{window.addEventListener('beforeunload',beforeUnload);if(!loaded.value)void vocabulary.run(vocabulary.refresh)});
onBeforeUnmount(()=>window.removeEventListener('beforeunload',beforeUnload));
const scoped=computed(()=>bankId.value?banks.value.find(b=>b.id===bankId.value)?.words||[]:allWords.value);
const filtered=computed(()=>scoped.value.filter(w=>[w.text,w.meaning].join(' ').toLowerCase().includes(query.value.trim().toLowerCase())));
const pageCount=computed(()=>Math.max(1,Math.ceil(filtered.value.length/50)));
const visible=computed(()=>filtered.value.slice((Math.min(page.value,pageCount.value)-1)*50,Math.min(page.value,pageCount.value)*50));
const word=computed(()=>scoped.value.find(w=>w.id===wordId.value));
const sense=computed(()=>senses.value.find(s=>s.id===senseId.value&&!s.archivedAt));
function changeBank(event:Event){const el=event.target as HTMLSelectElement;if(!allowStudioLeave()){el.value=bankId.value;return}bankId.value=el.value;wordId.value='';senseId.value='';senses.value=[];page.value=1;error.value=''}
function changeMode(next:typeof mode.value){if(next!==mode.value&&allowStudioLeave())mode.value=next}
async function loadSenses(id:string){loading.value=true;error.value='';try{const rows=await api<Sense[]>('/words/'+encodeURIComponent(id)+'/senses');senses.value=rows;if(!rows.some(s=>s.id===senseId.value&&!s.archivedAt))senseId.value=rows.find(s=>!s.archivedAt)?.id||''}catch(e){error.value=e instanceof Error?e.message:'读取义项失败'}finally{loading.value=false}}
function pickWord(id:string){if(id===wordId.value||!allowStudioLeave())return;wordId.value=id;senseId.value='';senses.value=[];void loadSenses(id)}
function pickSense(event:Event){const el=event.target as HTMLSelectElement;if(!allowStudioLeave()){el.value=senseId.value;return}senseId.value=el.value}
async function primaryChanged(){if(wordId.value)await loadSenses(wordId.value);emit('saved')}
</script>
<template>
 <section class="panel context-studio">
  <div class="section-title"><div><h2>搭配与例句管理</h2><p class="sub">按词库与具体个人义项维护例句、固定搭配和原文出处。</p></div></div>
  <p v-if="bankError" role="alert">{{bankError}}</p>
  <LoadingSkeleton v-if="!loaded&&bankBusy" layout="list" label="正在读取词库" /><p v-else-if="!loaded" class="sub">词库尚未加载。</p>
  <button v-if="!loaded" type="button" class="quiet" :disabled="bankBusy" @click="vocabulary.run(vocabulary.refresh)">刷新词库</button>
  <template v-else>
   <div class="row context-controls"><label>词库 <select :value="bankId" :disabled="isStudioLocked()" @change="changeBank"><option value="">全部个人词条</option><option v-for="b in banks" :key="b.id" :value="b.id">{{bankLabel(b.name)}}</option></select></label></div>
   <div class="row context-tabs"><button v-for="item in ([['queue','待补例句'],['examples','例句库'],['collocations','搭配库']] as const)" :key="item[0]" type="button" class="quiet" :class="{active:mode===item[0]}" :disabled="isStudioLocked()" @click="changeMode(item[0])">{{item[1]}}</button></div>
   <SenseExampleQueue v-if="mode==='queue'" :key="bankId" ref="queue" :bank-id="bankId" @saved="emit('saved')"/>
   <div v-else class="context-workspace">
    <section class="context-index" aria-label="词条目录">
     <input v-model="query" aria-label="搜索词条" placeholder="搜索词条或释义" @input="page=1">
     <p class="sub">{{filtered.length}} 个匹配词条</p>
     <button v-for="w in visible" :key="w.id" type="button" class="quiet context-word" :class="{selected:wordId===w.id}" :disabled="isStudioLocked()" @click="pickWord(w.id)"><strong>{{w.text}}</strong><small>{{w.part}} {{w.meaning}}</small></button>
     <div class="row"><button type="button" class="quiet" :disabled="page<=1" @click="page--">上一页</button><span class="sub">{{Math.min(page,pageCount)}} / {{pageCount}}</span><button type="button" class="quiet" :disabled="page>=pageCount" @click="page++">下一页</button></div>
    </section>
    <section class="context-detail">
     <p v-if="error" role="alert">{{error}} <button v-if="wordId" type="button" class="quiet" :disabled="loading" @click="loadSenses(wordId)">重试</button></p>
     <LoadingSkeleton v-if="loading" layout="list" :rows="3" label="读取义项" />
     <p v-else-if="!word" class="sub">选择词条查看语境资源。</p>
     <template v-else><h3>{{word.text}}</h3><label>具体义项<select :value="senseId" :disabled="isStudioLocked()" @change="pickSense"><option v-if="!sense" value="">暂无有效个人义项</option><option v-for="s in senses.filter(s=>!s.archivedAt)" :key="s.id" :value="s.id">{{s.part}} {{s.meaning}}</option></select></label>
      <p v-if="!sense" class="sub">先在批量建卡或个人义项维护中建立有效义项。</p>
      <SenseExampleLibrary v-else-if="mode==='examples'" :key="sense.id+':'+sense.reviewVersion" ref="examples" :word-id="word.id" :word-text="word.text" :sense-id="sense.id" :version="sense.reviewVersion" :primary="sense.example" :archived="false" management-only @primary-changed="primaryChanged"/>
      <SenseCollocationLibrary v-else :key="sense.id+':'+sense.reviewVersion" ref="collocations" :word-id="word.id" :word-text="word.text" :sense-id="sense.id" :archived="false" management-only/>
     </template>
    </section>
   </div>
  </template>
 </section>
</template>
<style scoped>
.context-studio{min-width:0}.context-controls,.context-tabs{flex-wrap:wrap;margin:12px 0}.context-controls label{display:flex;align-items:center;gap:8px}.context-controls select{max-width:100%}.context-tabs .active{background:#5268d8;color:white}.context-workspace{display:grid;grid-template-columns:minmax(180px,260px) minmax(0,1fr);gap:16px;align-items:start}.context-index{max-height:680px;overflow:auto}.context-index input{width:100%;box-sizing:border-box}.context-word.quiet{display:grid;gap:4px;width:100%;text-align:left;white-space:normal;overflow-wrap:anywhere;background:transparent;color:inherit;padding:10px;border-bottom:1px solid #8883}.context-word.selected{background:#5268d815;color:#4056bd}.context-word small{font-weight:400;opacity:.75}.context-detail{min-width:0;overflow-wrap:anywhere}.context-detail select{width:100%}.context-index .row{flex-wrap:wrap;margin-top:8px}@media(max-width:850px){.context-workspace{grid-template-columns:1fr}.context-index{max-height:300px}}
</style>
