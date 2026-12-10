<script setup lang="ts">
import MasteryRating from './MasteryRating.vue';
import { computed, nextTick, onMounted, onUnmounted, ref, shallowRef, watch } from 'vue';
import { useRoute, useRouter, type LocationQueryRaw } from 'vue-router';
import { bankFilterKeys, bankFilterQuery, readBankFilters } from './bank-filter-route';
import { api, useVocabulary, type Bank, type Word, type Mastery } from './vocabulary-state';
import { ProgressIndicator, ProgressRoot } from 'reka-ui';
import WordSensesPanel from './WordSensesPanel.vue';
import SenseCurationPanel from './SenseCurationPanel.vue';
import ReferenceBackfillPanel from './ReferenceBackfillPanel.vue';
import PronunciationReference from './PronunciationReference.vue';
import VocabularyTags from './VocabularyTags.vue';
import { buildVocabularyTags, bankLabel } from './vocabulary-tags';
import { overviewWords, masteryCounts, filterOverview, qualityCounts, qualityByBank, missingQualityFields, qualityFields, filterQuality, vocabularyReviewExport, posFacets, posCounts, filterPos, type PosFacet, type QualityField, type QualityFilter } from './bank-overview';
defineOptions({name:'BanksPanel'});
const route=useRoute(),router=useRouter();
const {banks,current,allWords,busy,error,message,loaded,refresh:refreshVocabulary,run}=useVocabulary();
type Entry = { text:string; meaning?:string; part?:string; phonetic?:string; example?:string };
const name=ref(''),source=ref(''),format=ref('txt'),preview=ref<Entry[]>([]),search=ref('');
const tagIndex=computed(()=>buildVocabularyTags(banks.value));
const selected=computed(()=>banks.value.find(x=>x.id===current.value));
const browseScope=ref('all'), masteryFilter=ref<Mastery|'all'>('all');
const overview=computed(()=>browseScope.value==='all'?overviewWords([{id:'all',words:allWords.value}],'all',tagIndex.value):overviewWords(banks.value,browseScope.value,tagIndex.value));
const partFilter=ref(''),missingPart=ref(false),partPreview=ref<{missing:number;fillable:number;remaining:number}|null>(null);
const qualityFilter=ref<QualityFilter>('all');
const qualityLabels:Record<QualityField,string>={part:'词性',meaning:'释义',phonetic:'音标',example:'例句'};
const bankQuality=computed(()=>qualityByBank(banks.value).map(row=>({...row,name:bankLabel(banks.value.find(bank=>bank.id===row.id)?.name||'')})));
function openQuality(field:QualityFilter,scope=browseScope.value){
  browseScope.value=scope;masteryFilter.value='all';search.value='';partFilter.value='';missingPart.value=false;posFilter.value='all';qualityFilter.value=field;bankPage.value=1;
}
function inspectQuality(field:QualityFilter,scope:string){openQuality(field,scope);requestAnimationFrame(()=>document.getElementById('quality-results')?.scrollIntoView({block:'start'}))}
const posFilter=ref<PosFacet|'all'>('all');
const partCounts=computed(()=>posCounts(overview.value));
const quality=computed(()=>qualityCounts(overview.value));
const missingPartCount=computed(()=>quality.value.missing.part);
function exportVocabularyReview(){
  if(!visible.value.length)return;
  const data=vocabularyReviewExport(visible.value,browseScope.value,tagIndex.value);
  const url=URL.createObjectURL(new Blob([JSON.stringify(data,null,2)],{type:'application/json'}));
  const link=document.createElement('a');link.href=url;link.download='lingolife-vocabulary-review.json';
  document.body.appendChild(link);link.click();link.remove();window.setTimeout(()=>URL.revokeObjectURL(url),1000);
}
function snapshotBank(bank:Bank){return / \[(?:[a-f0-9]{40}|[a-f0-9]{64})\]$/.test(bank.name)}
const customBanks=computed(()=>banks.value.filter(b=>!snapshotBank(b)));
const browseBankRecord=computed(()=>banks.value.find(b=>'bank:'+b.id===browseScope.value));
const overviewCounts=computed(()=>masteryCounts(overview.value));
const visible=computed(()=>filterQuality(filterPos(filterOverview(overview.value,masteryFilter.value,search.value),posFilter.value).filter(w=>(!missingPart.value||!w.part.trim())&&w.part.toLowerCase().includes(partFilter.value.trim().toLowerCase())),qualityFilter.value));
const bankPage=ref(1);
const bankPageCount=computed(()=>Math.max(1,Math.ceil(visible.value.length/100)));
const bankPaged=computed(()=>visible.value.slice((bankPage.value-1)*100,bankPage.value*100));
let hydratingFilters=false;
const filterRefs=[browseScope,masteryFilter,search,partFilter,missingPart,qualityFilter,posFilter] as const;
watch(filterRefs,()=>{if(!hydratingFilters)bankPage.value=1},{flush:'sync'});
watch(bankPageCount,n=>{if(loaded.value)bankPage.value=Math.min(bankPage.value,n)});
const counts=computed(()=>{const words=selected.value?.words||[];return {total:words.length,unknown:words.filter(w=>w.mastery==='NEW').length,known:words.filter(w=>w.mastery!=='NEW').length,active:words.filter(w=>w.mastery==='ACTIVE').length}});
const editing=ref<Word|null>(null), addBankId=ref(''), memberBankId=ref('');
const editingBanks=computed(()=>editing.value?banks.value.filter(b=>b.words.some(w=>w.id===editing.value?.id)):[]);
function showEditor(word?:Word){editing.value=word?{...word}:{id:'',text:'',meaning:'',part:'',phonetic:'',example:'',mastery:'NEW'};addBankId.value=browseBankRecord.value&&!snapshotBank(browseBankRecord.value)?browseBankRecord.value.id:'';memberBankId.value='';requestAnimationFrame(()=>document.getElementById('word-editor')?.scrollIntoView({block:'start'}))}
const legacy=shallowRef<unknown>(null), legacyPreview=ref<{words:number;banks:number;existingWords:number;existingBanks:number;hasReading:boolean;alreadyImported:boolean}|null>(null), legacyFiles=ref<{id:string;importedAt:string}[]>([]);
const levels: {value:Mastery; label:string}[]=[{value:'NEW',label:'0 星 · 生词'},{value:'PASSIVE',label:'1 星 · 认识'},{value:'LEARNING',label:'2 星 · 正在运用'},{value:'ACTIVE',label:'3 星 · 主动使用'}];
async function refresh(){partPreview.value=null;await refreshVocabulary()}
watch(allWords,()=>{partPreview.value=null});
function csvRows(s:string){let rows:string[][]=[],row:string[]=[],field='',quoted=false;for(let i=0;i<s.length;i++){const c=s[i];if(quoted){if(c==='"'&&s[i+1]==='"'){field+='"';i++}else if(c==='"')quoted=false;else field+=c}else if(c==='"')quoted=true;else if(c===','){row.push(field);field=''}else if(c==='\n'){row.push(field.replace(/\r$/, ''));rows.push(row);row=[];field=''}else field+=c}if(quoted)throw new Error('CSV 引号未闭合');if(field||row.length){row.push(field.replace(/\r$/, ''));rows.push(row)}return rows}
function entriesFromRows(rows:string[][]){const aliases={word:['word','text','term','vocabulary','单词','词汇','英文','词条'],meaning:['meaning','definition','translation','释义','中文','意思'],example:['example','sentence','例句','示例'],part:['part','pos','part of speech','词性'],phonetic:['phonetic','ipa','pronunciation','音标']};const header=rows[0]?.map(x=>x.trim().toLowerCase())||[];const indexes={word:header.findIndex(x=>aliases.word.includes(x)),meaning:header.findIndex(x=>aliases.meaning.includes(x)),example:header.findIndex(x=>aliases.example.includes(x)),part:header.findIndex(x=>aliases.part.includes(x)),phonetic:header.findIndex(x=>aliases.phonetic.includes(x))};const hasHeader=Object.values(indexes).some(i=>i>=0);return (hasHeader?rows.slice(1):rows).map(r=>({text:r[indexes.word>=0?indexes.word:0]||'',meaning:r[indexes.meaning>=0?indexes.meaning:(hasHeader?-1:1)]||'',example:r[indexes.example>=0?indexes.example:(hasHeader?-1:2)]||'',part:r[indexes.part]||'',phonetic:r[indexes.phonetic]||''}))}
function normalizeEntries(arr:Entry[]){const seen=new Set<string>();return arr.map(x=>({...x,text:String(x.text||'').trim().replace(/\s+/gu,' ')})).filter(x=>{const k=x.text.toLowerCase();if(!k||seen.has(k))return false;seen.add(k);return true})}
function parse(){let text=source.value.replace(/^\uFEFF/,'').trim();if(!text)throw new Error('请先选择文件或粘贴词表');let arr:Entry[]=[];if(format.value==='json'){const data=JSON.parse(text);const list=Array.isArray(data)?data:data.words;if(!Array.isArray(list))throw new Error('JSON 须为数组或包含 words 数组');arr=list.map((x:unknown)=>{if(typeof x==='string')return {text:x};if(x&&typeof x==='object'){const o=x as Record<string,unknown>;return {text:String(o.word??o.text??o.term??o['单词']??''),meaning:String(o.meaning??o['释义']??''),example:String(o.example??o['例句']??''),part:String(o.part??o.pos??o['词性']??''),phonetic:String(o.phonetic??o.ipa??o['音标']??'')}}return {text:''}})}else if(format.value==='csv')arr=entriesFromRows(csvRows(text));else arr=text.split(/\r?\n/).map(x=>({text:x}));return normalizeEntries(arr)}
function makePreview(){error.value='';try{preview.value=parse();if(!preview.value.length)throw new Error('没有有效词汇');if(preview.value.length>5000)throw new Error('单次最多导入 5000 词，请分批导入')}catch(e){preview.value=[];error.value=e instanceof Error?e.message:'无法解析'}}
async function loadFile(e:Event){const input=e.target as HTMLInputElement,file=input.files?.[0];if(!file)return;error.value='';preview.value=[];try{const ext=file.name.split('.').pop()?.toLowerCase();if(ext==='xlsx'||ext==='xls'){if(file.size>20*1024*1024)throw new Error('Excel 文件超过 20 MB，请拆分后导入');const XLSX=await import('xlsx');const workbook=XLSX.read(await file.arrayBuffer(),{type:'array',cellDates:false});const sheet=workbook.Sheets[workbook.SheetNames[0]];if(!sheet)throw new Error('Excel 文件中没有可读取的工作表');const rows=XLSX.utils.sheet_to_json<unknown[]>(sheet,{header:1,defval:'',raw:false});preview.value=normalizeEntries(entriesFromRows(rows.map(row=>row.map(value=>String(value??'')))));if(!preview.value.length)throw new Error('首个工作表中没有识别到词汇');if(preview.value.length>5000)throw new Error('单次最多导入 5000 词，请分批导入');source.value='';format.value='xlsx';return}if(ext==='txt'||ext==='csv'||ext==='json')format.value=ext;else throw new Error('暂不支持此文件类型，请选择 TXT、CSV、JSON 或 Excel 文件');source.value=await file.text();makePreview()}catch(e){preview.value=[];error.value=e instanceof Error?e.message:'无法读取文件'}finally{input.value=''}}
function createBank(){void run(async()=>{const b=await api<{id:string}>('/banks',{method:'POST',body:JSON.stringify({name:name.value})});name.value='';await api(`/banks/${b.id}/select`,{method:'POST'});await refresh();message.value='词库已创建'})}
function browseBank(id:string){browseScope.value='bank:'+id;masteryFilter.value='all';search.value='';partFilter.value='';missingPart.value=false;qualityFilter.value='all';posFilter.value='all';bankPage.value=1;document.getElementById('bank-overview')?.scrollIntoView({block:'start'})}
function selectBank(id:string){void run(async()=>{await api(`/banks/${id}/select`,{method:'POST'});await refresh()})}
function importWords(){void run(async()=>{if(!selected.value)throw new Error('请先选择词库');const entries=format.value==='xlsx'?preview.value:parse();if(!entries.length||entries.length>5000)throw new Error('请输入 1 至 5000 个有效词汇');const result=await api<{added:number;existing:number}>(`/banks/${selected.value.id}/words`,{method:'POST',body:JSON.stringify({words:entries})});await refresh();message.value=`导入完成：新增 ${result.added} 个，已有 ${result.existing} 个`;source.value='';preview.value=[]})}
function setMastery(w:Word,level:Mastery){void run(async()=>{await api(`/words/${w.id}/mastery`,{method:'PATCH',body:JSON.stringify({mastery:level})});await refresh();message.value='星级已同步到所有词库'})}
function saveEdit(){void run(async()=>{if(!editing.value)return;const {id,text,meaning,part,phonetic,example}=editing.value;const data={text,meaning,part,phonetic,example};if(id){await api('/words/'+encodeURIComponent(id),{method:'PATCH',body:JSON.stringify({spelling:text,meaning,part,phonetic,example})})}else if(addBankId.value){await api('/banks/'+encodeURIComponent(addBankId.value)+'/words',{method:'POST',body:JSON.stringify({words:[data]})});browseScope.value='bank:'+addBankId.value}else{await api('/words',{method:'POST',body:JSON.stringify({...data,mastery:'NEW'})});browseScope.value='all'}editing.value=null;await refresh();message.value='词汇资料已保存'})}
function addMembership(){void run(async()=>{if(!editing.value?.id||!memberBankId.value)return;await api('/banks/'+encodeURIComponent(memberBankId.value)+'/members',{method:'POST',body:JSON.stringify({wordId:editing.value.id})});memberBankId.value='';await refresh();message.value='已加入自定义词库'})}
function removeMembership(bank:Bank,word:Word){if(!window.confirm('从「'+bankLabel(bank.name)+'」移出 '+word.text+'？词条及学习历史将保留。'))return;void run(async()=>{await api('/banks/'+encodeURIComponent(bank.id)+'/members/'+encodeURIComponent(word.id),{method:'DELETE'});await refresh();message.value='已移出词库，学习记录保留'})}
function previewParts(){void run(async()=>{partPreview.value=await api('/words/parts/preview')})}
function applyParts(){if(!partPreview.value?.fillable||!window.confirm('根据数据库已导入的参考词表补齐精确匹配的缺失词性？已有词性保留。'))return;void run(async()=>{const result=await api<{updated:number;remaining:number}>('/words/parts/backfill',{method:'POST'});partPreview.value=null;await refresh();message.value=`已补充 ${result.updated} 词，仍缺失 ${result.remaining} 词`})}
function deletePersonalWord(word:Word){if(!window.confirm('永久删除个人词条 '+word.text+'？仅允许没有词库关联和学习记录的生词。'))return;void run(async()=>{await api('/words/'+encodeURIComponent(word.id),{method:'DELETE'});editing.value=null;await refresh();message.value='个人词条已删除'})}
const restoredHistory=ref<string|null>(null);
async function refreshArchives(){const [files,status]=await Promise.all([api<typeof legacyFiles.value>('/legacy/backups'),api<{history:{backupId:string}|null}>('/legacy/history')]);legacyFiles.value=files;restoredHistory.value=status.history?.backupId??null}
function restoreHistory(id:string){if(!window.confirm('恢复这份备份的学习历史？已有新版计划、个人造句和剧情优先保留；历史汇总仅允许选择一份备份，建议选择最新且最完整的一份。'))return;void run(async()=>{const result=await api<{alreadyRestored:boolean;schedules:number;missions:number;journey:number}>('/legacy/backups/'+encodeURIComponent(id)+'/restore-history',{method:'POST'});await refreshArchives();message.value=result.alreadyRestored?'这份历史已经恢复。':`历史恢复完成：新增 ${result.schedules} 份复习计划、${result.missions} 条造句，${result.journey?'已恢复剧情与方位进度':'已有剧情进度保持不变'}；旧练习汇总已计入。`})}
async function prepareLegacy(event:Event){const input=event.target as HTMLInputElement;const file=input.files?.[0];legacy.value=null;legacyPreview.value=null;if(!file)return;await run(async()=>{if(file.size>12*1024*1024)throw new Error('备份文件超过 12 MB，请先保留原始备份并联系开发者');const payload:unknown=JSON.parse(await file.text());const result=await api<NonNullable<typeof legacyPreview.value>>('/legacy/preview',{method:'POST',body:JSON.stringify(payload)});legacy.value=payload;legacyPreview.value=result});input.value=''}
function importLegacy(){void run(async()=>{if(!legacy.value||!legacyPreview.value||legacyPreview.value.alreadyImported)throw new Error('请先预览未导入的备份');const result=await api<{createdWords:number;createdBanks:number;addedLinks:number}>('/legacy/import',{method:'POST',body:JSON.stringify(legacy.value)});legacy.value=null;legacyPreview.value=null;await Promise.all([refresh(),refreshArchives()]);message.value=`迁移完成：新增 ${result.createdWords} 词、${result.createdBanks} 个词库，建立 ${result.addedLinks} 条关联；原始备份已保存。`})}
function managePersonalGaps(){browseScope.value=current.value?'bank:'+current.value:'all';masteryFilter.value='all';search.value='';partFilter.value='';missingPart.value=false;qualityFilter.value='all';posFilter.value='all';bankPage.value=1}
const pendingFilterPaths=new Set<string>();
const managementView=ref<'banks'|'import'|'history'>('banks');
function openManagement(){const target=document.getElementById('bank-management');if(target instanceof HTMLDetailsElement)target.open=true}
function syncFilters(){
  if(route.name!=='banks'||!loaded.value)return;
  const query:LocationQueryRaw={...route.query};
  for(const key of bankFilterKeys)delete query[key];
  delete query.gaps;
  Object.assign(query,bankFilterQuery({
    scope:browseScope.value,mastery:masteryFilter.value,search:search.value,
    part:partFilter.value,missing:missingPart.value,pos:posFilter.value,
    quality:qualityFilter.value,page:bankPage.value,
  }));
  const target={name:'banks',query,hash:route.hash};
  const path=router.resolve(target).fullPath;
  if(path===route.fullPath||pendingFilterPaths.has(path))return;
  pendingFilterPaths.add(path);
  void router.replace(target).catch(()=>{}).finally(()=>pendingFilterPaths.delete(path));
}
function hydrateFilters(){
  if(route.name!=='banks')return;
  hydratingFilters=true;
  try{
    if(route.query.gaps==='1'&&loaded.value){managePersonalGaps()}
    else {
      const f=readBankFilters(route.query);
      browseScope.value=f.scope;masteryFilter.value=f.mastery;search.value=f.search;
      partFilter.value=f.part;missingPart.value=f.missing;posFilter.value=f.pos;qualityFilter.value=f.quality;
      bankPage.value=f.page;
    }
    if(loaded.value){
      if(browseScope.value.startsWith('bank:')&&!banks.value.some(b=>'bank:'+b.id===browseScope.value))browseScope.value='all';
      bankPage.value=Math.min(bankPage.value,bankPageCount.value);
    }
  }finally{hydratingFilters=false}
  void nextTick(syncFilters);
}
watch(()=>[route.name,route.query],()=>{
  // A replace initiated by the local filters must not overwrite newer input.
  if(route.name==='banks'&&pendingFilterPaths.has(route.fullPath)){void nextTick(syncFilters);return}
  hydrateFilters();
},{immediate:true,flush:'sync'});
watch(loaded,()=>{if(!loaded.value||route.name!=='banks')return;if(route.query.gaps==='1')hydrateFilters();else{
  if(browseScope.value.startsWith('bank:')&&!banks.value.some(b=>'bank:'+b.id===browseScope.value))browseScope.value='all';
  bankPage.value=Math.min(bankPage.value,bankPageCount.value);void nextTick(syncFilters);
}});
watch([...filterRefs,bankPage],syncFilters,{flush:'post'});
watch(()=>[route.name,route.hash],()=>{if(route.name==='banks'&&route.hash==='#bank-management')void nextTick(openManagement)},{immediate:true,flush:'post'});
onMounted(()=>void run(refreshArchives));
function fillPronunciation(value:string){if(editing.value)editing.value.phonetic=value}
const curationPanel=ref<{allowLeave:()=>boolean;hasUnsavedWork:()=>boolean}|null>(null);
function allowLeave(){return !busy.value&&(curationPanel.value?.allowLeave()??true)}
function hasUnsavedWork(){return busy.value||!!editing.value||!!source.value.trim()||!!preview.value.length||!!legacyPreview.value||(curationPanel.value?.hasUnsavedWork()??false)}
function guardCachedBank(event:BeforeUnloadEvent){if(hasUnsavedWork()){event.preventDefault();event.returnValue=''}}
onMounted(()=>window.addEventListener('beforeunload',guardCachedBank));
onUnmounted(()=>window.removeEventListener('beforeunload',guardCachedBank));
defineExpose({allowLeave,hasUnsavedWork});
</script>
<template>
<main id="banks" class="banks-page"><header class="bank-page-header"><h1>目标词库</h1><div class="row"><span v-if="message" class="bank-status" role="status">{{message}}</span><button type="button" :disabled="busy" @click="showEditor()">＋ 手动添加</button><a href="#bank-management" class="quiet management-link" @click="openManagement">管理与导入</a></div></header>
<div v-if="error" class="notice error" role="alert">{{error}}<span v-if="error.includes('fetch')">：请确认数据库和服务已启动。</span></div>
<section v-if="editing" id="word-editor" class="panel"><h2>{{editing.id?'编辑词汇：'+editing.text:'手动添加词汇'}}</h2><form @submit.prevent="saveEdit"><p><label>单词或短语 <input v-model="editing.text" maxlength="200" required :readonly="editingBanks.some(snapshotBank)"></label></p><p v-if="editingBanks.some(snapshotBank)" class="sub">原始来源词表的拼写受保护，词性、释义等资料可以编辑。</p><p><label>词性（支持多个） <input v-model="editing.part" maxlength="100" placeholder="例如 n.; v."></label></p><p><label>音标 <input v-model="editing.phonetic" maxlength="200"></label></p><PronunciationReference v-if="editing.id" :key="editing.id" :word-id="editing.id" :word-text="editing.text" :current-value="editing.phonetic" @fill="fillPronunciation" /><p><label>释义 <input v-model="editing.meaning" maxlength="2000"></label></p><p><label>例句 <textarea v-model="editing.example" maxlength="4000" rows="3"></textarea></label></p><p v-if="!editing.id"><label>加入词库 <select v-model="addBankId"><option value="">个人词汇（暂不加入词库）</option><option v-for="bank in customBanks" :key="bank.id" :value="bank.id">{{bankLabel(bank.name)}}</option></select></label></p><p v-if="!editing.id&&addBankId" class="sub">已有同名词汇将复用，保留原有掌握状态及已填写资料。</p><div class="row"><button :disabled="busy">保存</button><button type="button" class="quiet" @click="editing=null">取消</button></div></form><template v-if="editing.id"><WordSensesPanel :key="editing.id" :word-id="editing.id" :word-text="editing.text"/><h3>词库关联</h3><p v-if="!editingBanks.length" class="sub">尚未加入词库</p><div v-for="bank in editingBanks" :key="bank.id" class="row"><span>{{bankLabel(bank.name)}}</span><button v-if="!snapshotBank(bank)" type="button" class="quiet" :disabled="busy" @click="removeMembership(bank,editing)">移出</button><span v-else class="sub">来源快照</span></div><div class="row"><select v-model="memberBankId" aria-label="选择自定义词库"><option value="">选择自定义词库</option><option v-for="bank in customBanks.filter(b=>!editingBanks.some(e=>e.id===b.id))" :key="bank.id" :value="bank.id">{{bankLabel(bank.name)}}</option></select><button type="button" :disabled="busy||!memberBankId" @click="addMembership">加入词库</button></div><div v-if="!editingBanks.length" class="row"><button type="button" class="quiet" :disabled="busy" @click="deletePersonalWord(editing)">删除个人词条</button><span class="sub">仅允许删除无词库关联、无个人义项、无学习历史的生词。</span></div></template></section>
<section id="bank-overview" class="panel bank-overview" aria-label="词库掌握总览">
<div class="overview-controls">
<label>浏览范围 <select v-model="browseScope" aria-label="浏览范围"><option value="all">全部词汇（去重）</option><optgroup label="考试分类"><option value="exam:考研">考研 · 全部来源</option><option value="exam:雅思">雅思 · 全部来源</option></optgroup><optgroup label="具体词表"><option v-for="bank in banks" :key="bank.id" :value="'bank:'+bank.id">{{bankLabel(bank.name)}} · {{bank.words.length}} 词</option></optgroup></select></label>
<label>搜索 <input v-model="search" placeholder="搜索词汇或释义" aria-label="搜索词汇"></label>
<details class="bank-extra-filters"><summary>更多筛选<span v-if="posFilter!=='all'||partFilter.trim()" class="sub"> · 词性筛选已启用</span></summary><div class="bank-extra-grid"><label>词性分类 <select v-model="posFilter" aria-label="按词性分类"><option value="all">全部词性</option><option v-for="facet in posFacets" :key="facet.id" :value="facet.id">{{facet.label}}（{{partCounts[facet.id]}}）</option></select></label><label>原始词性搜索 <input v-model="partFilter" placeholder="例如 vt.、verb" aria-label="搜索原始词性"></label></div></details>
</div>
<div class="overview-metrics"><button type="button" class="quiet overview-stat" :aria-pressed="masteryFilter==='all'" @click="masteryFilter='all'"><span>全部词汇</span><strong>{{loaded?overview.length.toLocaleString():'—'}}</strong></button><button v-for="level in levels" :key="level.value" type="button" class="quiet overview-stat" :aria-pressed="masteryFilter===level.value" @click="masteryFilter=masteryFilter===level.value?'all':level.value"><span>{{level.label}}</span><strong v-if="loaded&&overviewCounts[level.value]">{{overviewCounts[level.value].toLocaleString()}} <small>{{Math.round(overviewCounts[level.value]/overview.length*100)}}%</small></strong><span v-else-if="!loaded" class="sub">—</span></button></div>
<details class="bank-maintenance"><summary>资料维护 <span class="sub">待补词性 {{missingPartCount}} 词<span v-if="qualityFilter!=='all'||missingPart"> · 筛选已启用</span></span></summary><p class="sub">词性分类保留原始记录；一词可归属多个类别。同一词跨词库共享星级。</p><div class="row"><button class="quiet" type="button" :aria-pressed="missingPart" @click="missingPart=!missingPart;partFilter='';posFilter='all'">{{missingPart?'取消待补词性筛选':'仅查看待补词性'}}</button><button type="button" class="quiet" :disabled="busy" @click="previewParts">检查全库可补词性</button></div><div v-if="partPreview" class="row"><span class="sub">全库缺失 {{partPreview.missing}} 词 · 参考词表精确匹配 {{partPreview.fillable}} 词 · 待人工补充 {{partPreview.remaining}} 词</span><button type="button" :disabled="busy||!partPreview.fillable" @click="applyParts">确认补齐</button><button type="button" class="quiet" @click="partPreview=null">关闭</button></div>
<section class="quality-center" aria-label="词汇质量中心">
<div class="section-title"><div><h3>词汇质量中心</h3><p class="sub">当前浏览范围 · 点击指标定位待维护词条。资料完整度仅检查字段是否为空。</p></div><strong class="quality-percent">{{overview.length?Math.round(quality.complete/overview.length*100):0}}% <small>四项齐全</small></strong></div>
<div class="quality-progress" role="progressbar" aria-label="词汇资料完整度" :aria-valuenow="overview.length?Math.round(quality.complete/overview.length*100):0" aria-valuemin="0" aria-valuemax="100"><span :style="{width:(overview.length?quality.complete/overview.length*100:0)+'%'}"></span></div>
<div class="quality-metrics"><button type="button" class="quiet overview-stat" :aria-pressed="qualityFilter==='complete'" @click="inspectQuality('complete',browseScope)"><span>四项齐全</span><strong>{{quality.complete}}</strong></button><button type="button" class="quiet overview-stat" :aria-pressed="qualityFilter==='incomplete'" @click="inspectQuality('incomplete',browseScope)"><span>待维护词条</span><strong>{{quality.incomplete}}</strong></button><button v-for="field in qualityFields" :key="field" type="button" class="quiet overview-stat" :aria-pressed="qualityFilter===field" @click="inspectQuality(field,browseScope)"><span>缺{{qualityLabels[field]}}</span><strong>{{quality.missing[field]}}</strong></button></div>
<details v-if="bankQuality.length" class="quality-bank-details"><summary>各词库资料完整度（{{bankQuality.length}} 个）</summary><p class="sub">跨词库共享词条会分别计入所属词库；全库总览按唯一词条计数。</p><div class="quality-table-wrap"><table class="quality-table"><thead><tr><th scope="col">词库</th><th scope="col">齐全 / 总数</th><th scope="col">待维护</th><th v-for="field in qualityFields" :key="field" scope="col">缺{{qualityLabels[field]}}</th></tr></thead><tbody><tr v-for="row in bankQuality" :key="row.id"><th scope="row">{{row.name}}</th><td>{{row.complete}} / {{row.total}}</td><td><button type="button" class="quiet" :aria-label="row.name+' 待维护词条 '+row.incomplete" @click="inspectQuality('incomplete','bank:'+row.id)">{{row.incomplete}}</button></td><td v-for="field in qualityFields" :key="field"><button type="button" class="quiet" :aria-label="row.name+' 缺'+qualityLabels[field]+' '+row.missing[field]" @click="inspectQuality(field,'bank:'+row.id)">{{row.missing[field]}}</button></td></tr></tbody></table></div></details>
<div class="row"><label>资料筛选 <select v-model="qualityFilter" aria-label="筛选资料完整度"><option value="all">全部</option><option value="complete">四项齐全（{{quality.complete}}）</option><option value="incomplete">任一资料待补（{{quality.incomplete}}）</option><option v-for="field in qualityFields" :key="field" :value="field">待补{{qualityLabels[field]}}（{{quality.missing[field]}}）</option></select></label><button type="button" class="quiet" @click="openQuality('all')">清除筛选</button><button type="button" class="quiet" :disabled="busy||!visible.length" @click="exportVocabularyReview">导出筛选结果 JSON（{{visible.length}} 词）</button></div>
</section></details>
<div id="quality-results" class="section-title"><h3>全量词汇列表</h3><span aria-live="polite">{{visible.length}} / {{overview.length}} 词<span v-if="visible.length"> · 第 {{(bankPage-1)*100+1}}–{{Math.min(bankPage*100,visible.length)}} 条</span></span></div>
<div v-if="!visible.length" class="empty">{{busy?'正在读取词汇…':!banks.length?'还没有词库，请在下方创建并导入。':!overview.length?'该范围暂无已收录词汇。':'暂无匹配词汇，请调整筛选或搜索。'}}</div><div v-if="bankPaged.length" class="bank-table-wrap"><table class="bank-table"><thead><tr><th scope="col">词汇</th><th scope="col">词性与释义</th><th scope="col">掌握程度</th><th scope="col">操作</th></tr></thead><tbody><tr v-for="word in bankPaged" :key="word.id"><th scope="row"><strong>{{word.text}}</strong><span v-if="word.phonetic" class="sub word-phonetic">{{word.phonetic}}</span><VocabularyTags :tags="tagIndex.get(word.id)"/></th><td><span v-if="word.part" class="word-part">{{word.part}}</span> <span :class="{sub:!word.meaning}">{{word.meaning||'待补释义'}}</span><span v-if="missingQualityFields(word).length" class="sub word-quality" :title="missingQualityFields(word).map(field=>qualityLabels[field]).join('、')">待补 {{missingQualityFields(word).length}} 项</span></td><td><MasteryRating :word="word.text" :model-value="word.mastery" :disabled="busy" @update:model-value="setMastery(word,$event)" /></td><td><div class="row table-actions"><button type="button" class="quiet" :disabled="busy" @click="showEditor(word)">编辑</button><button v-if="browseBankRecord&&!snapshotBank(browseBankRecord)" type="button" class="quiet" :disabled="busy" @click="removeMembership(browseBankRecord,word)">移出</button></div></td></tr></tbody></table></div><div v-if="bankPageCount>1" class="row"><button class="quiet" :disabled="bankPage===1" @click="bankPage--">上一页</button><label class="sub">页码 <select v-model.number="bankPage" aria-label="跳转词汇页"><option v-for="page in bankPageCount" :key="page" :value="page">{{page}} / {{bankPageCount}}</option></select></label><button class="quiet" :disabled="bankPage===bankPageCount" @click="bankPage++">下一页</button></div></section>
<details class="panel bank-fold"><summary>个人义项维护</summary><SenseCurationPanel ref="curationPanel" :banks="banks" :current-bank-id="current" @saved="refresh" /></details>
<details class="panel bank-fold"><summary>参考词表补全</summary><ReferenceBackfillPanel :banks="banks" @saved="refresh" /></details>
<details class="panel bank-fold"><summary>原型功能及历史数据</summary><section class="prototype-entry" aria-label="原有功能"><div><h2>原有学习功能</h2><p class="sub">数据库版已加入阅读、练习、方位闯关和人生模拟。</p><p class="sub">这些功能目前使用原型自己的本地数据，尚未与下方数据库词库实时同步。如果曾直接打开本地 HTML，请先在原文件中导出备份，再在原型中恢复。</p></div><a class="prototype-link" href="/prototype/lingolife_demo.html">打开原有功能 ↗</a></section></details><details id="bank-management" class="panel bank-fold"><summary>管理与导入词库</summary><div class="bank-management-switch" role="group" aria-label="词库管理视图"><button v-for="item in ([{id:'banks',label:'词库管理'},{id:'import',label:'导入词汇'},{id:'history',label:'历史备份'}] as const)" :key="item.id" type="button" :aria-pressed="managementView===item.id" @click="managementView=item.id">{{item.label}}</button></div><div class="bank-management-views"><section v-show="managementView==='banks'" class="panel"><div class="section-title"><h2>我的词库</h2><span>{{banks.length}} 个</span></div><form class="row" @submit.prevent="createBank"><input v-model="name" maxlength="120" placeholder="新词库名称，例如雅思" aria-label="新词库名称" required><button :disabled="busy">创建词库</button></form><div v-if="!banks.length" class="empty">还没有词库，先创建一个开始吧。</div><div v-for="bank in banks" :key="bank.id" class="bank-row"><div><strong>{{bankLabel(bank.name)}}</strong><div class="sub">{{bank.words.length}} 词 <span v-if="bank.id===current">· 当前目标</span></div></div><div class="row"><button type="button" class="quiet" @click="browseBank(bank.id)">查看词表</button><button class="quiet" :disabled="busy||bank.id===current" @click="selectBank(bank.id)">{{bank.id===current?'已选择':'设为目标'}}</button></div></div></section>
<section v-show="managementView==='import'" class="panel"><div class="section-title"><div><h2>导入词汇</h2><p class="sub">导入到：{{selected?bankLabel(selected.name):'请先选择词库'}}</p></div></div><p class="sub">自动识别 TXT、CSV、JSON 和 Excel；支持单词、释义、词性、音标和例句的常见中英文列名，Excel 默认读取首个工作表。</p><div class="row"><label class="file">选择文件<input type="file" :disabled="busy" accept=".txt,.csv,.json,.xlsx,.xls" @change="loadFile"></label></div><textarea v-model="source" :disabled="busy" rows="7" placeholder="粘贴词表，或选择文件" @input="preview=[];format='txt'"></textarea><div class="row"><button class="quiet" @click="makePreview">预览</button><button :disabled="busy||!selected||!preview.length" @click="importWords">导入 {{preview.length||''}} 个词</button></div><p v-if="preview.length" class="sub">{{format==='xlsx'?'已读取 Excel · ':''}}去重后 {{preview.length}} 个词 · {{preview.slice(0,6).map(w=>w.text).join('、')}}{{preview.length>6?'……':''}}</p></section>
<section v-show="managementView==='history'" class="panel"><div class="section-title"><h2>迁移原型备份</h2></div><p class="sub">在原型的「学习进度」下载 JSON 备份，选择后先预览。词库和词汇会合并；已有词汇的星级和资料不会被覆盖。</p><label class="file">选择原型备份<input type="file" accept=".json,application/json" :disabled="busy" @change="prepareLegacy"></label><div v-if="legacyPreview" class="migration-preview"><p><strong>备份内容</strong> · {{legacyPreview.words}} 词 · {{legacyPreview.banks}} 个词库</p><p class="sub">其中 {{legacyPreview.existingWords}} 个词、{{legacyPreview.existingBanks}} 个词库已存在；同名词库合并，已有词汇保持不变。</p><p class="sub">阅读材料可在故事阅读中恢复；归档后可在下方恢复一份历史学习记录。{{legacyPreview.hasReading?'备份中含阅读材料。':''}}</p><p v-if="legacyPreview.alreadyImported" class="sub">这份备份已导入过。</p><button :disabled="busy||legacyPreview.alreadyImported" @click="importLegacy">确认导入并保存原始备份</button></div><div v-if="legacyFiles.length" style="margin-top:18px"><strong>已保存的原型备份</strong><div v-for="item in legacyFiles" :key="item.id" class="row" style="margin-top:8px"><a class="sub" :href="'/api/legacy/backups/'+item.id" download>下载原始备份 · {{new Date(item.importedAt).toLocaleString()}}</a><button class="quiet" :disabled="busy||!!restoredHistory" @click="restoreHistory(item.id)">{{restoredHistory===item.id?'历史已恢复':'恢复历史记录'}}</button></div><p class="sub">历史汇总仅恢复一次，请选最新且最完整的备份。已有新版复习、造句和剧情优先保留。</p></div></section><section v-show="managementView==='banks'" class="panel summary"><h2>当前目标</h2><template v-if="selected"><h3>{{bankLabel(selected.name)}}</h3><div class="large">{{counts.unknown}} <small>/ {{counts.total}} 词</small></div><p class="sub">剩余生词</p><ProgressRoot class="bar" :model-value="counts.unknown" :max="Math.max(counts.total,1)" :get-value-label="() => '剩余生词'" :get-value-text="() => `共 ${counts.total} 词，剩余 ${counts.unknown} 个生词`"><ProgressIndicator as="i" :style="{width:(counts.total?counts.unknown/counts.total*100:0)+'%'}" /></ProgressRoot><div class="metrics"><span>已认识 <b>{{counts.known}}</b></span><span>能主动使用 <b>{{counts.active}}</b></span></div><p class="sub">同一个词在不同词库共享星级；点击 0 或星形按钮调整掌握状态。</p></template><p v-else class="empty">创建并选择词库后查看进度。</p></section>
</div></details></main>
</template>

<style scoped>
.banks-page{align-self:flex-start}
.bank-page-header{align-items:center;gap:12px;flex-wrap:wrap}
.bank-status{font-size:12px;color:#17664d;max-width:48ch}
.management-link{text-decoration:none;font-weight:600}
.bank-overview{padding:16px}
.bank-overview .overview-controls{margin:0 0 12px;gap:8px}
.bank-overview .overview-stat{padding:8px 10px;gap:3px;border-radius:7px}
.bank-overview .overview-stat strong{font-size:1.1rem}
.bank-maintenance{margin:12px 0;border-bottom:1px solid #e3e7ee;padding:8px 0}
.bank-maintenance>summary,.bank-fold>summary{cursor:pointer;font-weight:600}
.bank-maintenance>summary .sub{margin-left:8px;font-weight:400}
.bank-fold{padding:12px 16px}
.bank-fold[open]>summary{margin-bottom:12px}
.bank-management-layout{grid-template-columns:minmax(0,1.1fr) minmax(0,.9fr)}
.bank-table-wrap{overflow-x:auto;margin-bottom:12px}
.bank-table{width:100%;border-collapse:collapse;font-size:14px;text-align:left}
.bank-table th,.bank-table td{border-bottom:1px solid #edf0f3;padding:8px 10px;vertical-align:middle}
.bank-table thead th{background:#f5f6f9;color:#59677a;font-size:12px;font-weight:600;white-space:nowrap}
.bank-table tbody th{font-weight:400;min-width:150px;overflow-wrap:anywhere}
.bank-table tbody tr:hover{background:#f8f9fc}
.bank-table td:nth-child(2){width:45%;min-width:170px;overflow-wrap:anywhere}
.word-phonetic,.word-quality{display:block;font-size:11px;line-height:1.3}
.word-part{color:#59677a;font-size:12px;font-weight:600}
.table-actions{flex-wrap:nowrap;gap:4px}
.table-actions button{font-size:12px;padding:5px 8px;white-space:nowrap}
#quality-results{margin:12px 0 8px}
@media(max-width:800px){.bank-management-layout{grid-template-columns:1fr}.bank-page-header{display:flex}}

.overview-controls{display:grid;grid-template-columns:repeat(auto-fit,minmax(160px,1fr));gap:12px;margin:16px 0}
.overview-controls label{display:grid;gap:6px;min-width:0;font-size:.85rem}
.overview-controls select,.overview-controls input{width:100%;min-width:0;box-sizing:border-box}
.overview-controls select,.bank-overview select{font:inherit;padding:8px 10px;border:1px solid #cbd5e1;border-radius:8px;background:var(--surface,#fff);color:inherit}
.overview-metrics{display:grid;grid-template-columns:repeat(5,minmax(0,1fr));gap:8px}
.overview-stat{display:flex;flex-direction:column;align-items:flex-start;gap:6px;text-align:left;white-space:normal;min-width:0}
.overview-stat strong{font-size:1.25rem;font-variant-numeric:tabular-nums}
.overview-stat small{font-size:.75rem;font-weight:400}
.overview-stat[aria-pressed="true"]{outline:2px solid currentColor;outline-offset:-2px}
.quality-center{margin-top:24px;padding-top:16px;border-top:1px solid #8884}
.quality-percent{font-size:1.4rem;white-space:nowrap;font-variant-numeric:tabular-nums}
.quality-percent small{font-size:.75rem;font-weight:400}
.quality-progress{height:6px;border-radius:9px;background:#8883;margin:10px 0 14px;overflow:hidden}
.quality-progress span{display:block;height:100%;background:currentColor;opacity:.7}
.quality-metrics{display:grid;grid-template-columns:repeat(auto-fit,minmax(105px,1fr));gap:8px;margin-bottom:12px}
.quality-bank-details{margin:12px 0;padding:10px 0;border-bottom:1px solid #8884}
.quality-bank-details summary{cursor:pointer;font-size:.88rem;font-weight:600}
.quality-table-wrap{overflow-x:auto;margin:8px 0}
.quality-table{border-collapse:collapse;width:100%;font-size:.82rem}
.quality-table th,.quality-table td{padding:8px;border-bottom:1px solid #8883;text-align:right;white-space:nowrap;font-variant-numeric:tabular-nums}
.quality-table th:first-child{text-align:left;white-space:normal;min-width:120px}
.quality-table button{font-size:inherit;padding:3px 8px;min-width:34px}
.quality-tags{display:flex;flex-wrap:wrap;gap:5px;margin-top:5px}
.quality-tags span{font-size:.7rem;background:#8882;border-radius:4px;padding:2px 6px}
#quality-results{scroll-margin-top:16px}
@media(max-width:760px){.overview-controls{grid-template-columns:1fr}.overview-metrics{grid-template-columns:repeat(2,minmax(0,1fr))}}
.bank-overview .overview-controls{grid-template-columns:minmax(180px,.8fr) minmax(200px,1.2fr);gap:8px;margin-bottom:8px}.bank-extra-filters{grid-column:1/-1;font-size:13px;color:#59677a}.bank-extra-filters>summary{cursor:pointer;font-weight:600;padding:5px 0}.bank-extra-grid{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:8px;padding:6px 0}.overview-metrics{display:flex;flex-wrap:wrap;gap:3px;background:#edf0f5;border:1px solid #e3e7ee;border-radius:9px;padding:3px}.bank-overview .overview-metrics>.overview-stat{flex:1 1 auto;display:flex;flex-direction:row;align-items:center;justify-content:center;gap:6px;white-space:nowrap;background:transparent;border:1px solid transparent;padding:8px 10px;color:#59677a}.bank-overview .overview-metrics>.overview-stat[aria-pressed="true"]{outline:none;background:white;color:#344dbb;box-shadow:0 1px 3px #27344a18}.bank-overview .overview-metrics>.overview-stat:focus-visible,.bank-extra-filters>summary:focus-visible{outline:2px solid #344dbb;outline-offset:1px}.bank-overview .overview-metrics>.overview-stat strong{font-size:13px}.bank-overview .overview-metrics>.overview-stat small{font-size:11px}.bank-table th,.bank-table td{padding:6px 8px}@media(max-width:760px){.bank-overview .overview-controls,.bank-extra-grid{grid-template-columns:1fr}.bank-overview .overview-metrics>.overview-stat{padding:7px 6px}}
.bank-management-switch{display:flex;flex-wrap:wrap;gap:3px;background:#edf0f5;border:1px solid #e3e7ee;border-radius:9px;padding:3px;margin-bottom:12px}.bank-management-switch button{flex:1 1 auto;background:transparent;color:#59677a;padding:8px 10px;font-size:13px;border:0;border-radius:6px}.bank-management-switch button[aria-pressed="true"]{background:white;color:#344dbb;box-shadow:0 1px 3px #27344a18}.bank-management-switch button:focus-visible{outline:2px solid #344dbb;outline-offset:1px}.bank-management-views{display:grid;gap:10px;min-width:0}.bank-management-views>.panel{margin:0;min-width:0}
</style>
