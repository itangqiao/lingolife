<script setup lang="ts">
import LoadingSkeleton from '../../../components/LoadingSkeleton.vue';
import { computed, onMounted, ref } from 'vue';
import SenseExampleLibrary from './SenseExampleLibrary.vue';
import SenseCollocationLibrary from './SenseCollocationLibrary.vue';
import CorpusCollocationReference from '../../collocations/components/CorpusCollocationReference.vue';
const props=defineProps<{wordId:string;wordText:string}>();
type Mastery='NEW'|'PASSIVE'|'LEARNING'|'ACTIVE';
type Sense={id:string;part:string;meaning:string;example:string;archivedAt:string|null;mastery:Mastery;reviewDueAt:string|null;reviewVersion:number};
const levels:{value:Mastery;label:string}[]=[{value:'NEW',label:'½ 星 · 生词'},{value:'PASSIVE',label:'1 星 · 能理解'},{value:'LEARNING',label:'2 星 · 正在运用'},{value:'ACTIVE',label:'3 星 · 主动使用'}];
const ratings=[{value:1,label:'忘记'},{value:2,label:'困难'},{value:3,label:'记得'},{value:4,label:'容易'}];
const dialog=ref<HTMLDialogElement|null>(null),review=ref<(Sense&{exampleId?:string|null})|null>(null),revealed=ref(false),reviewError=ref('');
const pending=ref<{id:string;version:number;rating:number;example:string;exampleId?:string}|null>(null);
function due(s:Sense){return !s.archivedAt&&!!s.example.trim()&&(!s.reviewDueAt||Date.parse(s.reviewDueAt)<=Date.now())}
function scheduleLabel(s:Sense){return !s.example.trim()?'待补语境例句':!s.reviewDueAt?'新卡 · 待学习':due(s)?'已到期':('下次 '+new Date(s.reviewDueAt).toLocaleString())}
function startReview(s:Sense){if(!due(s)||busy.value)return;void run(async()=>{
  const response=await fetch('/api/practice/personal-senses?limit=1&senseId='+encodeURIComponent(s.id));
  const data=await response.json().catch(()=>null);
  if(!response.ok)throw Error(data?.message||'无法读取复习语境');
  const item=data?.items?.[0] as (Sense&{exampleId?:string|null})|undefined;
  if(!item||item.id!==s.id)throw Error('义项状态已变化，请重新读取');
  review.value={...s,example:item.example,exampleId:item.exampleId,reviewVersion:item.reviewVersion,part:item.part,meaning:item.meaning};revealed.value=false;reviewError.value='';pending.value=null;dialog.value?.showModal();
})}
function endReview(){dialog.value?.close();review.value=null;pending.value=null;reviewError.value=''}
async function submitRating(rating:number){
  if(!review.value||!revealed.value||busy.value)return;
  const s=review.value;
  pending.value??={id:crypto.randomUUID(),version:s.reviewVersion,rating,example:s.example,...(s.exampleId?{exampleId:s.exampleId}:{})};
  busy.value=true;reviewError.value='';
  try{
    await request('/'+encodeURIComponent(s.id)+'/review',{method:'POST',body:JSON.stringify(pending.value)});
    await load();endReview();
  }catch(e){reviewError.value=e instanceof Error?e.message:'复习提交失败'}finally{busy.value=false}
}
function setMastery(s:Sense,event:Event){
  const mastery=(event.target as HTMLSelectElement).value;
  void run(async()=>{await request('/'+encodeURIComponent(s.id)+'/mastery',{method:'PATCH',body:JSON.stringify({mastery})});await load()});
}
const senses=ref<Sense[]>([]),busy=ref(false),error=ref(''),loaded=ref(false),showArchived=ref(false);
const editing=ref<string|null>(null);
const draft=ref({part:'',meaning:'',example:''});
type Reference={summary:{part:string;meaning:string;example:string};profiles:{headword:string;pos:string;cefr:string;sourceId:string}[];senses:{id:string;meaning:string;cefr:string|null;source:string|null;evidence:string|null;reviewed:boolean}[];sources:{id:string;title:string;version:string;sourceUrl:string;attribution:string}[]};
const reference=ref<Reference|null>(null),referenceBusy=ref(false),referenceError=ref(''),referenceOpen=ref(false);
async function loadReference(){
  referenceOpen.value=!referenceOpen.value;
  if(!referenceOpen.value||reference.value||referenceBusy.value)return;
  referenceBusy.value=true;referenceError.value='';
  try{
    const response=await fetch('/api/words/'+encodeURIComponent(props.wordId)+'/sense-reference');
    if(!response.ok)throw Error('无法读取参考词典');
    reference.value=await response.json() as Reference;
  }catch(e){referenceError.value=e instanceof Error?e.message:'读取失败'}finally{referenceBusy.value=false}
}
function sourceLabel(id:string){const s=reference.value?.sources.find(x=>x.id===id);return s?s.title+' '+s.version:id}
function safeSource(url:string|null){if(!url)return '';try{const parsed=new URL(url);return parsed.protocol==='https:'&&!parsed.username&&!parsed.password?parsed.href:''}catch{return ''}}
function fillReference(field:'part'|'meaning'|'example',value:string){
  if(editing.value)return;
  if(draft.value[field].trim()&&draft.value[field]!==value&&!window.confirm('替换当前草稿中的内容？'))return;
  draft.value[field]=value;
}

const visible=computed(()=>senses.value.filter(s=>showArchived.value||!s.archivedAt));
const base='/api/words/'+encodeURIComponent(props.wordId)+'/senses';
async function request<T>(path='',init?:RequestInit):Promise<T>{
  const response=await fetch(base+path,{...init,headers:{'Content-Type':'application/json'}});
  if(!response.ok){
    const body=await response.json().catch(()=>null);
    throw new Error(Array.isArray(body?.message)?body.message.join('；'):body?.message||'义项请求失败');
  }
  return response.json();
}
async function run(action:()=>Promise<void>){
  if(busy.value)return;
  busy.value=true;error.value='';
  try{await action()}catch(e){error.value=e instanceof Error?e.message:'操作失败'}finally{busy.value=false}
}
async function load(){senses.value=await request<Sense[]>();loaded.value=true}
function reset(){editing.value=null;draft.value={part:'',meaning:'',example:''}}
function edit(s:Sense){editing.value=s.id;draft.value={part:s.part,meaning:s.meaning,example:s.example}}
function save(){void run(async()=>{
  await request(editing.value?'/'+encodeURIComponent(editing.value):'',{
    method:editing.value?'PATCH':'POST',body:JSON.stringify(draft.value)
  });reset();await load();
})}
function archive(s:Sense){void run(async()=>{
  if(!s.archivedAt&&!window.confirm('归档此义项？可随时恢复。'))return;
  await request('/'+encodeURIComponent(s.id)+'/archive',{method:'PATCH',body:JSON.stringify({archived:!s.archivedAt})});
  if(editing.value===s.id)reset();await load();
})}
const exampleLibraries=ref<InstanceType<typeof SenseExampleLibrary>[]>([]);
const collocationLibraries=ref<InstanceType<typeof SenseCollocationLibrary>[]>([]);
const libraries=()=>[...exampleLibraries.value,...collocationLibraries.value];
function isLocked(){return busy.value||!!pending.value||libraries().some(child=>child.isStudioLocked())}
function hasDraft(){return !!review.value||!!editing.value||Object.values(draft.value).some(value=>value.trim())||libraries().some(child=>child.hasStudioDraft())}
function hasUnsavedWork(){return isLocked()||hasDraft()}
function allowLeave(){return !isLocked()&&(!hasDraft()||window.confirm('离开义项编辑？尚未提交的义项、例句、搭配和回忆内容将丢失。'))}
defineExpose({hasUnsavedWork,allowLeave});
onMounted(()=>void run(load));
</script>

<template>
  <section class="sense-panel" aria-label="个人义项">
    <CorpusCollocationReference :key="wordId" :word-id="wordId" :word-text="wordText" />
    <h3>个人义项 · 多词性</h3>
    <p class="sub">每条记录保存一个词性及具体释义。个人义项的自评星级与 FSRS 回忆计划独立保存，不改变整个词条的星级或审核词典。</p>
    <p v-if="error" role="alert">{{error}} <button type="button" class="quiet" :disabled="busy" @click="run(load)">重新读取</button></p>
    <template v-if="loaded">
      <div class="row"><span>{{senses.filter(s=>!s.archivedAt).length}} 条有效义项</span><label><input type="checkbox" v-model="showArchived"> 显示归档义项</label></div>
      <p v-if="!visible.length" class="sub">暂无义项，可以手动添加，例如 n. 书、v. 预订。</p>
      <article v-for="s in visible" :key="s.id" class="sense-entry">
        <div><strong>{{s.part}}</strong> {{s.meaning}} <span v-if="s.archivedAt" class="sub">（已归档）</span></div>
        <p v-if="s.example" class="sub">{{s.example}}</p>
        <SenseExampleLibrary ref="exampleLibraries" :key="s.id+':'+s.reviewVersion" :word-id="wordId" :word-text="wordText" :sense-id="s.id" :version="s.reviewVersion" :primary="s.example" :archived="!!s.archivedAt" @primary-changed="run(load)" />
        <SenseCollocationLibrary ref="collocationLibraries" :key="s.id+':'+s.reviewVersion" :word-id="wordId" :sense-id="s.id" :word-text="wordText" :archived="!!s.archivedAt" />
        <template v-if="!s.archivedAt">
          <div class="row"><label>义项掌握度 <select :value="s.mastery" :disabled="busy" @change="setMastery(s,$event)"><option v-for="level in levels" :key="level.value" :value="level.value">{{level.label}}</option></select></label><span class="sub">{{scheduleLabel(s)}}</span><button v-if="due(s)" type="button" :disabled="busy" @click="startReview(s)">回忆复习</button></div>
        </template>
        <div class="row"><button v-if="!s.archivedAt" type="button" class="quiet" :disabled="busy" @click="edit(s)">编辑义项</button><button type="button" class="quiet" :disabled="busy" @click="archive(s)">{{s.archivedAt?'恢复':'归档'}}</button></div>
      </article>
      <div class="sense-reference">
        <div class="row"><strong>数据库参考资料</strong><button type="button" class="quiet" :aria-expanded="referenceOpen" @click="loadReference">{{referenceOpen?'收起':'查看词性与义项参考'}}</button></div>
        <template v-if="referenceOpen">
          <p class="sub">词性、等级属于来源词表记录；具体义项须独立核对。点击填入仅修改新增草稿，保存后才写入个人义项。编辑已有义项时仅供查阅。</p>
          <LoadingSkeleton v-if="referenceBusy&&!reference" layout="lines" label="读取词表参考" /><p v-if="referenceError" role="alert">{{referenceError}}（收起后重新打开可重试）</p>
          <template v-if="reference">
            <h4>当前词条摘要</h4>
            <div v-for="field in (['part','meaning','example'] as const)" :key="field" class="row">
              <span>{{({part:'词性',meaning:'释义',example:'例句'})[field]}}：{{reference.summary[field]||'待补充'}}</span>
              <button v-if="reference.summary[field]" type="button" class="quiet" :disabled="!!editing||busy" @click="fillReference(field,reference.summary[field])">填入草稿</button>
            </div>
            <h4>参考词表 · 精确词头匹配</h4>
            <p v-if="!reference.profiles.length" class="sub">暂无已入库的精确词性参考。</p>
            <div v-for="p in reference.profiles" :key="JSON.stringify([p.sourceId,p.pos,p.cefr])" class="row">
              <strong>{{p.pos}}</strong><span>{{p.cefr}}</span><span class="sub">{{sourceLabel(p.sourceId)}}</span><button type="button" class="quiet" :disabled="!!editing||busy" @click="fillReference('part',p.pos)">填入词性</button>
            </div>
            <div v-for="s in reference.sources" :key="s.id" class="sub"><a v-if="safeSource(s.sourceUrl)" :href="safeSource(s.sourceUrl)" target="_blank" rel="noopener noreferrer">{{s.title}} {{s.version}}</a><span v-else>{{s.title}} {{s.version}}</span> · {{s.attribution}}</div>
            <h4>共享词典 · 具体义项</h4>
            <p v-if="!reference.senses.length" class="sub">暂无共享义项，需手动填写。</p>
            <article v-for="s in reference.senses" :key="s.id" class="sense-entry">
              <div><strong>{{s.meaning}}</strong><span class="sub"> · {{s.reviewed?'已审核':'待核实'}}<template v-if="s.cefr"> · {{s.cefr}}</template></span></div>
              <p v-if="s.evidence" class="sub">{{s.evidence}}</p>
              <div class="row"><a v-if="safeSource(s.source)" :href="safeSource(s.source)" target="_blank" rel="noopener noreferrer">查看出处</a><span v-else-if="s.source" class="sub">{{s.source}}</span><button type="button" class="quiet" :disabled="!!editing||busy" @click="fillReference('meaning',s.meaning)">填入释义</button></div>
            </article>
          </template>
        </template>
      </div>
      <form @submit.prevent="save">
        <h4>{{editing?'修改义项':'新增义项'}}</h4>
        <label>词性 <input v-model="draft.part" required maxlength="100" placeholder="n. / v. / adj."></label>
        <label>具体释义 <input v-model="draft.meaning" required maxlength="2000" placeholder="填写一个具体含义"></label>
        <label>语境例句 <textarea v-model="draft.example" rows="2" maxlength="4000"></textarea></label>
        <div class="row"><button :disabled="busy||!draft.part.trim()||!draft.meaning.trim()">{{editing?'保存修改':'添加义项'}}</button><button v-if="editing" type="button" class="quiet" :disabled="busy" @click="reset">取消编辑</button></div>
      </form>
    </template>
    <LoadingSkeleton v-else-if="busy" layout="list" :rows="3" label="正在读取个人义项" />
    <dialog ref="dialog" class="sense-review-dialog" @cancel.prevent="!busy&&endReview()">
      <template v-if="review">
        <h3>语境回忆 · {{wordText}}</h3>
        <p>{{review.part}} · {{review.example}}</p>
        <p class="sub">回忆例句中这个词的具体含义，再查看答案并自评。</p>
        <button v-if="!revealed" type="button" @click="revealed=true">查看释义</button>
        <template v-else>
          <p><strong>{{review.meaning}}</strong></p>
          <div class="row"><button v-for="rating in ratings" :key="rating.value" type="button" :disabled="busy||!!pending&&pending.rating!==rating.value" @click="submitRating(rating.value)">{{pending?.rating===rating.value?'重试 · ':''}}{{rating.label}}</button></div>
          <p class="sub">FSRS 根据你的回忆自评安排下次复习，星级由你单独维护。</p>
        </template>
        <p v-if="reviewError" role="alert">{{reviewError}}</p>
        <button type="button" class="quiet" :disabled="busy" @click="endReview()">关闭</button>
      </template>
    </dialog>
  </section>
</template>

<style scoped>
.sense-panel{border-top:1px solid #8884;margin-top:16px;padding-top:16px}
.sense-reference{border:1px solid #8884;border-radius:10px;padding:12px;margin-top:14px;overflow-wrap:anywhere}
.sense-reference h4{margin:14px 0 6px}
.sense-reference .row{margin:6px 0}
.sense-entry{border-bottom:1px solid #8884;padding:12px 0}
.sense-panel form{display:grid;gap:10px;margin-top:12px}
.sense-panel form label{display:grid;gap:4px}
.sense-panel form input,.sense-panel textarea{width:100%;box-sizing:border-box}
.sense-panel .row{flex-wrap:wrap}
.sense-review-dialog{max-width:min(520px,90vw);padding:24px;border:1px solid #8888;border-radius:12px;background:var(--surface,#fff);color:inherit}
.sense-review-dialog::backdrop{background:#151923eb}
</style>
