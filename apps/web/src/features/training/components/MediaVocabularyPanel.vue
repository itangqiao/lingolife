<script setup lang="ts">
import {computed,onMounted,onUnmounted,ref,watch} from 'vue';
import {containsMediaTerm,mediaTokens,validMediaTerm,mediaCoverage,mediaIndex} from '../model/media-vocabulary';
import {formatMediaTime,type SubtitleCue} from '../model/local-subtitles';
import {formLookup,formCandidates,type LemmaHint} from '../model/media-forms';
type Word={id:string;text:string;meaning:string;part:string;mastery:string;bankIds:string[];forms?:string[]};
type Bank={id:string;name:string;writable:boolean};
const props=defineProps<{cue:SubtitleCue;cues:SubtitleCue[];mediaName:string;subtitleName:string;targetBankId:string|null}>();
const emit=defineEmits<{saved:[];busy:[value:boolean]}>();
const words=ref<Word[]>([]),banks=ref<Bank[]>([]),scope=ref('all'),bankId=ref(''),term=ref(''),meaning=ref(''),part=ref(''),title=ref(''),existingId=ref(''),busy=ref(false),error=ref(''),notice=ref(''),ready=ref(false),analysis=ref(false);
let active=true;
const hints=ref<LemmaHint[]>([]),analyzing=ref(false);
let hintEpoch=0;
const lookup=computed(()=>formLookup(words.value));
const matchLabels={exact:'精确词形',recorded:'已记录词形',inferred:'语境推断'};
const suggested=computed(()=>[...new Set(mediaTokens(props.cue.text))].flatMap(surface=>formCandidates(lookup.value,surface,hints.value).filter(c=>c.kind!=='exact'&&(scope.value==='all'||c.word.bankIds.includes(scope.value))).map(c=>({...c,surface}))).slice(0,40));
const byId=computed(()=>new Map(words.value.map(w=>[w.id,w])));
const scoped=computed(()=>scope.value==='all'?words.value:words.value.filter(w=>w.bankIds.includes(scope.value)));
const scan=computed(()=>mediaIndex(scoped.value));
const currentHits=computed(()=>[...scan.value(props.cue.text)].map(([id,count])=>({word:byId.value.get(id)!,count})).filter(x=>!!x.word));
const tokens=computed(()=>[...new Set(mediaTokens(props.cue.text))]);
const matches=computed(()=>formCandidates(lookup.value,term.value,hints.value));
const existing=computed(()=>matches.value.find(c=>c.word.id===existingId.value)?.word);
const coverage=computed(()=>analysis.value?mediaCoverage(props.cues,scoped.value):null);
const top=computed(()=>coverage.value?[...coverage.value.hits].sort((a,b)=>b[1].occurrences-a[1].occurrences).slice(0,20).map(([id,c])=>({word:byId.value.get(id)!,...c})).filter(x=>!!x.word):[]);
const valid=computed(()=>ready.value&&validMediaTerm(term.value)&&containsMediaTerm(props.cue.text,term.value)&&!!title.value.trim()&&title.value.length<=200&&(matches.value.length===0||!!existing.value));
async function api<T>(path:string,body?:unknown):Promise<T>{const r=await fetch('/api/practice/media-vocabulary'+path,body===undefined?{}:{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify(body)});const d=await r.json();if(!r.ok)throw Error(Array.isArray(d.message)?d.message.join('；'):d.message||'请求失败');return d}
async function load(){const data=await api<{words:Word[];banks:Bank[]}>('/catalog');if(!active)return;words.value=data.words;banks.value=data.banks;if(!ready.value&&props.targetBankId&&banks.value.some(b=>b.id===props.targetBankId))scope.value=props.targetBankId;ready.value=true}
function select(text:string,id=''){term.value=text;existingId.value=id;part.value='';meaning.value='';notice.value=''}
watch(term,()=>{if(!matches.value.some(c=>c.word.id===existingId.value)){const exact=matches.value.filter(c=>c.kind==='exact');existingId.value=exact.length===1?exact[0].word.id:''}});
watch(()=>props.cue.id,()=>{hintEpoch++;hints.value=[];analyzing.value=false;term.value='';existingId.value='';part.value='';meaning.value='';notice.value='';error.value=''});
watch(()=>props.mediaName,()=>{title.value=(props.mediaName||props.subtitleName).slice(0,200)});
watch(busy,value=>emit('busy',value),{flush:'sync'});
onMounted(()=>{title.value=(props.mediaName||props.subtitleName).slice(0,200);void load().catch(e=>error.value=e.message)});
onUnmounted(()=>{active=false;hintEpoch++;emit('busy',false)});
async function infer(){
 if(analyzing.value||busy.value||!ready.value)return;
 if(!window.confirm('将当前字幕片段发送给 LingoLife 服务端的词形分析器？完整字幕和媒体不会上传，分析结果不会自动保存。'))return;
 const token=++hintEpoch;analyzing.value=true;error.value='';
 try{const rows=await api<LemmaHint[]>('/morphology',{context:props.cue.text});if(active&&token===hintEpoch)hints.value=rows}
 catch(e){if(active&&token===hintEpoch)error.value=e instanceof Error?e.message:'词形分析失败'}finally{if(active&&token===hintEpoch)analyzing.value=false}
}
async function save(){
 if(!valid.value||busy.value)return;
 if(!window.confirm('保存选中的词条、字幕片段和来源信息到 LingoLife 数据库？媒体文件及完整字幕不会上传。'))return;
 busy.value=true;notice.value='';error.value='';
 try{
  const saved=await api<{wordId:string;created:boolean}>('/captures',{text:term.value,context:props.cue.text,title:title.value,subtitleName:props.subtitleName.slice(0,250),startMs:Math.round(props.cue.start*1000),endMs:Math.round(props.cue.end*1000),...(existing.value?{wordId:existing.value.id}:{}),...(bankId.value?{bankId:bankId.value}:{}),part:part.value,meaning:meaning.value});
  if(!active)return;
  notice.value=saved.created?'语境已收藏。':'该语境已有收藏记录。';emit('saved');
  try{await load();existingId.value=saved.wordId}catch{notice.value+=' 词库刷新失败，可重新打开。'}
  savedForm.value=formKey();
 }catch(e){if(active)error.value=e instanceof Error?e.message:'保存失败'}finally{busy.value=false}
}
const savedForm=ref('');
function formKey(){return JSON.stringify([term.value,meaning.value,part.value,title.value,existingId.value,bankId.value])}
function hasUnsavedWork(){return busy.value||!!((term.value.trim()||meaning.value.trim()||part.value.trim()||title.value!==(props.mediaName||props.subtitleName).slice(0,200))&&formKey()!==savedForm.value)}
function allowLeave(){return !busy.value&&(!hasUnsavedWork()||window.confirm('放弃尚未收藏的词汇和语境？'))}
defineExpose({hasUnsavedWork,allowLeave});
</script>
<template>
<section class="media-vocab" aria-label="字幕词汇收藏">
 <h4>从当前字幕收藏词汇</h4><p class="sub">精确匹配与数据库词形关联分开显示；可选语境分析提供原形建议，具体义项及熟练度仍需确认。只在确认收藏时保存选中的字幕语境。</p>
 <p v-if="error" role="alert" class="error">{{error}}</p><p v-if="notice" role="status">{{notice}}</p>
 <label>命中范围 <select v-model="scope" :disabled="busy"><option value="all">全部个人词汇</option><option v-for="bank in banks" :key="bank.id" :value="bank.id">{{bank.name}}</option></select></label>
 <p class="sub">当前片段命中 {{currentHits.length}} 个词条</p>
 <div class="row tokens"><button v-for="hit in currentHits" :key="hit.word.id" type="button" class="quiet" :disabled="busy" @click="select(hit.word.text,hit.word.id)"><strong>{{hit.word.text}}</strong> · {{hit.word.meaning||'待补释义'}} · {{hit.count}} 次</button></div>
 <div class="row tokens"><button type="button" class="quiet" :disabled="!ready||analyzing||busy" @click="infer">{{analyzing?'分析中…':'分析当前字幕原形（可选）'}}</button><button v-for="candidate in suggested" :key="candidate.surface+candidate.word.id" type="button" class="quiet" :disabled="busy" @click="select(candidate.surface,candidate.word.id)">{{candidate.surface}} → {{candidate.word.text}} · {{matchLabels[candidate.kind]}}</button></div>
 <div class="row tokens"><button v-for="token in tokens" :key="token" type="button" class="quiet" :disabled="busy" @click="select(token)">{{token}}</button></div>
 <label>词形 / 连续短语<input v-model="term" maxlength="200" :disabled="busy" placeholder="选择词或输入字幕中的连续短语"></label>
 <p v-if="term&&!containsMediaTerm(cue.text,term)" class="sub">请输入当前字幕中实际出现的词形。</p>
 <label v-if="matches.length">已有词条<select v-model="existingId" :disabled="busy"><option value="">请选择匹配词条</option><option v-for="candidate in matches" :key="candidate.word.id" :value="candidate.word.id">{{candidate.word.text}} · {{matchLabels[candidate.kind]}} · {{candidate.word.part}} {{candidate.word.meaning||'待补释义'}}</option></select></label>
 <template v-else><label>词性（可留空）<input v-model="part" maxlength="100" :disabled="busy"></label><label>释义（可留空）<input v-model="meaning" maxlength="2000" :disabled="busy"></label></template>
 <p v-if="existing" class="sub">已有词条保留原词性、释义、例句和星级；本次只新增语境。原形建议存在多义和词性歧义，请人工确认。</p>
 <label>素材名称<input v-model="title" maxlength="200" :disabled="busy"></label><p class="sub">{{formatMediaTime(cue.start)}} – {{formatMediaTime(cue.end)}} · {{subtitleName}}</p>
 <label>收藏至<select v-model="bankId" :disabled="busy"><option value="">我的词汇库（全局）</option><option v-for="bank in banks.filter(b=>b.writable)" :key="bank.id" :value="bank.id">{{bank.name}}</option></select></label>
 <button type="button" :disabled="!valid||busy" @click="save">{{busy?'保存中…':'收藏词汇和语境'}}</button>
 <div class="analysis"><button type="button" class="quiet" :disabled="!ready||busy" @click="analysis=!analysis">{{analysis?'收起全片分析':'分析全部字幕命中'}}</button><template v-if="coverage"><p>命中 {{coverage.hits.size}} 个不同词条 · {{coverage.matchedCues}} / {{coverage.totalCues}} 个字幕片段含命中</p><p class="sub">按精确词形出现次数排序（前 20），词条与短语重叠分别计数。收录关系不代表已掌握。</p><div v-for="item in top" :key="item.word.id" class="row hit"><strong>{{item.word.text}}</strong><span>{{item.occurrences}} 次 / {{item.cues}} 片段</span></div></template></div>
</section>
</template>
<style scoped>
.media-vocab{border-top:1px solid #8884;padding-top:12px;margin-top:16px}.media-vocab label{display:grid;gap:5px;margin:8px 0}.media-vocab input,.media-vocab select{width:100%;box-sizing:border-box}.tokens{flex-wrap:wrap;margin:8px 0;gap:5px}.tokens button{white-space:normal;text-align:left}.analysis{border-top:1px solid #8884;margin-top:12px;padding-top:10px}.hit{justify-content:space-between;flex-wrap:wrap;font-size:.85rem}.error{color:#b42318}
</style>
