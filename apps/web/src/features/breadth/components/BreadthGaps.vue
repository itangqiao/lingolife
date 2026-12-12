<script setup lang="ts">
import LoadingSkeleton from '../../../components/LoadingSkeleton.vue';
import {computed,nextTick,onMounted,onBeforeUnmount,ref,watch} from 'vue';
import {starterSuggestions,starterPhraseSuggestions,type StarterSense} from '../model/breadth-starter-senses';
import {decodeGapDrafts,gapDraftKey,gapIdentity,upsertGapDraft,type BatchItem} from '../model/gap-draft-cache';
type Snapshot={id:string;unit:string;_count:{entries:number}};
type Gloss={part:string;meaning:string;snapshotId:string;sourceLine:string};
type Association={snapshotId:string;headword:string;pos:string;relation:string;partner:string;count:number;logDice:number};
type Row={id:string;text:string;meaning:string;rank:number;readingLookups:number;hasDictionary:boolean;hasCorpus:boolean;activeSenses:{id:string;part:string;meaning:string;mastery:string;fingerprint:string}[];unlearnedSenses:number;missingGlosses:number;missingAssociations:number;glosses:Gloss[];associations:Association[]};
type Quality={ranked:number;registered:number;known:number;withMeaning:number;withSenses:number;withExamples:number;withCollocations:number;withDictionary:number;withCorpus:number;activeSenses:number;sensesWithExamples:number;sensesWithCollocations:number};
type Result={total:number;quality:Quality;summary:{ranked:number;known:number;unbuilt:number;withGlossGaps:number;withAssociationGaps:number;withoutDictionary:number;withoutCorpus:number;unlearnedSenses:number;referenceCoverage:{wordsWithPairs:number;wordsWithoutPairs:number;candidates:number;active:number;archived:number;missing:number}};items:Row[]};
const props=defineProps<{snapshots:Snapshot[]}>();
const emit=defineEmits<{refresh:[]}>();
const open=ref(false),snapshotId=ref(''),band=ref(1),filter=ref('all'),sort=ref('rank'),minimum=ref(10),page=ref(1),busy=ref(false),error=ref(''),notice=ref(''),result=ref<Result|null>(null);
const qualityMetrics=computed(()=>{
 const q=result.value?.quality;if(!q)return [];
 return [{label:'已收录词头',count:q.registered},{label:'词头释义',count:q.withMeaning},{label:'有效个人义项',count:q.withSenses},{label:'义项主例句',count:q.withExamples},{label:'有效个人搭配',count:q.withCollocations},{label:'词典参考',count:q.withDictionary},{label:'语料参考',count:q.withCorpus}].map(m=>({...m,total:q.ranked}));
});
const lemmas=computed(()=>props.snapshots.filter(s=>s.unit==='lemma'));
const bands=computed(()=>Math.min(10,Math.max(1,Math.ceil((lemmas.value.find(s=>s.id===snapshotId.value)?._count.entries??1000)/1000))));
const staged=ref<BatchItem[]>([]),review=ref(false),cacheError=ref(''),cacheBlocked=ref(false);
const key=gapIdentity;
let lastRaw:string|null=null;
function restoreCache(){
 try{const raw=localStorage.getItem(gapDraftKey);const rows=decodeGapDrafts(raw);staged.value=rows;lastRaw=raw;cacheBlocked.value=false;cacheError.value='';review.value=false;if(rows.length)open.value=true}
 catch{cacheBlocked.value=true;cacheError.value='审核清单读取失败，原缓存保留。可重试读取或明确清除后继续。';open.value=true}
}
function persistCache(rows:BatchItem[]){
 if(cacheBlocked.value)return false;
 try{
  if(localStorage.getItem(gapDraftKey)!==lastRaw){cacheBlocked.value=true;cacheError.value='另一页面已修改审核清单。请重新读取；当前未保存清单保留在本页。';return false}
  const raw=rows.length?JSON.stringify({version:1,items:rows}):null;
  if(raw===null)localStorage.removeItem(gapDraftKey);else localStorage.setItem(gapDraftKey,raw);
  lastRaw=raw;cacheError.value='';return true;
 }catch{cacheError.value='浏览器存储不可用；当前清单仍在本页，离开可能丢失。';return false}
}
function updateStaged(rows:BatchItem[]){if(cacheBlocked.value)return;staged.value=rows;persistCache(rows);review.value=false}
function removeStaged(index:number){updateStaged(staged.value.filter((_,i)=>i!==index))}
function reloadCache(){if(busy.value||!window.confirm('重新读取浏览器缓存？当前页面的未保存修改可能丢失。'))return;restoreCache()}
function clearCache(){
 if(busy.value||!window.confirm('清除本机审核清单？已经保存到数据库的资料保留。'))return;
 try{localStorage.removeItem(gapDraftKey);lastRaw=null;cacheBlocked.value=false;cacheError.value='';staged.value=[];review.value=false}catch{cacheError.value='无法清除浏览器缓存。'}
}
function onStorage(e:StorageEvent){if(e.key===gapDraftKey||e.key===null){cacheBlocked.value=true;cacheError.value='另一页面已修改审核清单，请重新读取。';open.value=true}}
onMounted(()=>{restoreCache();window.addEventListener('storage',onStorage)});
onBeforeUnmount(()=>window.removeEventListener('storage',onStorage));
const draft=ref<{row:Row;gloss?:Gloss;association?:Association;part:string;meaning:string;example:string;senseId:string;phrase:string;adoptedPhrase?:{phrase:string;phraseMeaning:string}}|null>(null);
async function api<T>(path:string,body?:unknown):Promise<T>{const r=await fetch('/api'+path,body===undefined?undefined:{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify(body)});const data=await r.json();if(!r.ok)throw Error(Array.isArray(data.message)?data.message.join('；'):data.message||'请求失败');return data}
const starterChoices=computed(()=>draft.value?.gloss?starterSuggestions(draft.value.row.text,draft.value.gloss.part):[]);
const phraseChoices=computed(()=>{
 const d=draft.value;
 if(!d?.association)return [];
 const sense=d.row.activeSenses.find(s=>s.id===d.senseId);
 return sense?starterPhraseSuggestions(d.row.text,sense,d.association):[];
});
function applyStarterPhrase(s:{phrase:string;phraseMeaning:string}){
 if(!draft.value?.association||busy.value)return;
 draft.value.adoptedPhrase=s;
 draft.value.phrase=s.phrase;draft.value.meaning=s.phraseMeaning;
}
function changeAssociationSense(event:Event){
 const d=draft.value;if(!d?.association||busy.value)return;
 const senseId=(event.target as HTMLSelectElement).value;
 if(senseId===d.senseId)return;
 if(d.adoptedPhrase){
  if(d.phrase===d.adoptedPhrase.phrase)d.phrase='';
  if(d.meaning===d.adoptedPhrase.phraseMeaning)d.meaning='';
  d.adoptedPhrase=undefined;
 }
 d.senseId=senseId;
}
function applyStarter(s:StarterSense){if(!draft.value?.gloss||busy.value)return;draft.value.meaning=s.meaning;draft.value.example=s.example;}
async function showGap(kind:'unbuilt'|'sense'|'collocation'){
 if(busy.value||draft.value)return;
 filter.value=kind;await nextTick();await load(1);
}
async function load(next=1){
 if(busy.value||draft.value||!snapshotId.value)return;busy.value=true;error.value='';result.value=null;page.value=next;
 try{result.value=await api<Result>('/vocabulary/breadth/gaps?'+new URLSearchParams({snapshotId:snapshotId.value,band:String(band.value),filter:filter.value,minimum:String(minimum.value),page:String(next),sort:sort.value}))}catch(e){error.value=e instanceof Error?e.message:'读取失败'}finally{busy.value=false}
}
function toggle(){open.value=!open.value;if(open.value&&!snapshotId.value)snapshotId.value=lemmas.value[0]?.id??'';if(open.value&&!result.value)void load()}
watch([snapshotId,band,filter,minimum,sort],()=>{result.value=null;page.value=1});
function chooseGloss(row:Row,gloss:Gloss){draft.value={row,gloss,part:gloss.part,meaning:gloss.meaning,example:'',senseId:'',phrase:''};notice.value='';error.value=''}
function chooseAssociation(row:Row,association:Association){draft.value={row,association,part:'',meaning:'',example:'',senseId:row.activeSenses.length===1?row.activeSenses[0].id:'',phrase:''};notice.value='';error.value=''}
function stage(){
 const d=draft.value;if(!d||!d.meaning.trim()||cacheBlocked.value)return;
 let item:BatchItem;
 if(d.gloss&&d.part.trim())item={kind:'sense',wordId:d.row.id,expectedText:d.row.text,snapshotId:d.gloss.snapshotId,sourceLine:d.gloss.sourceLine,part:d.part,meaning:d.meaning,example:d.example};
 else if(d.association&&d.phrase.trim()&&d.meaning.length<=1000){const s=d.row.activeSenses.find(x=>x.id===d.senseId);if(!s)return;item={kind:'collocation',wordId:d.row.id,expectedText:d.row.text,snapshotId:d.association.snapshotId,pos:d.association.pos,relation:d.association.relation,partner:d.association.partner,senseId:s.id,senseFingerprint:s.fingerprint,phrase:d.phrase,meaning:d.meaning}}
 else return;
 try{updateStaged(upsertGapDraft(staged.value,item));draft.value=null;notice.value='已加入待确认清单。'}catch(e){error.value=e instanceof Error?e.message:'资料无效'}
}
async function saveBatch(){
 if(busy.value||draft.value||!staged.value.length||!review.value||cacheBlocked.value)return;
 if(!persistCache(staged.value))return;
 busy.value=true;error.value='';
 try{const result=await api<{senses:number;collocations:number;duplicates:number}>('/vocabulary/breadth/gaps/batch',{items:staged.value});staged.value=[];review.value=false;persistCache([]);notice.value='新增义项 '+result.senses+' · 新增搭配 '+result.collocations+' · 重复跳过 '+result.duplicates;emit('refresh')}catch(e){error.value=e instanceof Error?e.message:'批量保存失败，清单保留'}finally{busy.value=false}
 if(!staged.value.length)await load(1);
}
async function save(){
 const d=draft.value;if(!d||busy.value||!d.meaning.trim()||d.gloss&&!d.part.trim()||d.association&&(!d.senseId||!d.phrase.trim()))return;
 busy.value=true;error.value='';
 try{
  if(d.gloss)await api('/words/'+encodeURIComponent(d.row.id)+'/senses',{part:d.part,meaning:d.meaning,example:d.example});
  else if(d.association){
   const sense=d.row.activeSenses.find(s=>s.id===d.senseId);if(!sense)throw Error('请选择当前有效义项');
   const item:BatchItem={kind:'collocation',wordId:d.row.id,expectedText:d.row.text,snapshotId:d.association.snapshotId,pos:d.association.pos,relation:d.association.relation,partner:d.association.partner,senseId:sense.id,senseFingerprint:sense.fingerprint,phrase:d.phrase,meaning:d.meaning};
   const saved=await api<{collocations:number;duplicates:number}>('/vocabulary/breadth/gaps/batch',{items:[item]});
   draft.value=null;notice.value='新增搭配 '+saved.collocations+' · 重复跳过 '+saved.duplicates;emit('refresh');
  }
  if(d.gloss){draft.value=null;notice.value='已保存至个人词汇资料，待专项速览确认掌握。';emit('refresh');}
 }catch(e){error.value=e instanceof Error?e.message:'保存失败'}finally{busy.value=false}
 if(!draft.value)await load(1);
}
defineExpose({hasUnsavedWork:()=>busy.value||!!draft.value||!!cacheError.value,allowLeave:()=>!busy.value&&(!draft.value&&!cacheError.value||window.confirm('离开缺口审核？未加入清单的编辑或未保存缓存可能丢失。'))});
</script>
<template><section class="panel gap-panel" data-breadth-detail>
<div class="row"><h2>高频词汇缺口发现</h2><button class="quiet" :disabled="busy" @click="toggle">{{open?'收起':'展开缺口分析'}}</button></div>
<template v-if="open">
<p class="sub">优先检查已经认识的书面高频词头。词典释义组及语料关联为待核对候选，按词头频率排序；相同词性与释义、已归档记录及已收藏语料证据会被排除。语义近似或手工搭配仍需人工判断。来源未导入的词头单独统计。</p>
<p v-if="!lemmas.length" class="sub">请先导入 OANC 书面词头数据。</p>
<div v-else class="row gap-controls"><label>词频来源 <select v-model="snapshotId" :disabled="busy||!!draft" @change="band=1"><option v-for="s in lemmas" :key="s.id" :value="s.id">OANC · {{s.id.slice(-8)}}</option></select></label><label>词头梯度 <select v-model.number="band" :disabled="busy||!!draft"><option v-for="n in bands" :key="n" :value="n">{{(n-1)*1000+1}}–{{n*1000}}</option></select></label><label>缺口类型 <select v-model="filter" :disabled="busy||!!draft"><option value="all">全部</option><option value="sense">词典释义候选</option><option value="collocation">语料关联候选</option><option value="unbuilt">未建个人义项</option></select></label><label>最少共现 <select v-model.number="minimum" :disabled="busy||!!draft"><option v-for="n in [3,10,20]" :key="n" :value="n">{{n}} 次</option></select></label><label>排序 <select v-model="sort" :disabled="busy||!!draft"><option value="rank">高频词头优先</option><option value="reading">近30日阅读查词优先</option></select></label><button :disabled="busy||!!draft||!snapshotId" @click="load(1)">分析</button></div>
<LoadingSkeleton v-if="busy&&!result" layout="list" label="读取待补义项" /><p v-if="error" role="alert" class="notice error">{{error}}</p><p v-if="notice" role="status">{{notice}}</p>
<div v-if="cacheError" class="notice error" role="alert">{{cacheError}} <button class="quiet" :disabled="busy" @click="reloadCache">重新读取</button><button class="quiet" :disabled="busy" @click="clearCache">清除缓存</button><button v-if="!cacheBlocked" class="quiet" :disabled="busy" @click="persistCache(staged)">重试保存</button></div><div v-if="staged.length" class="gap-draft"><div class="row"><strong>跨页审核清单 · {{staged.length}} / 50 项</strong><span class="sub">本机自动保存 · 提交前重新核对</span><button type="button" :disabled="busy||!!draft" @click="review=!review">{{review?'收起确认清单':'预览并确认'}}</button></div><template v-if="review"><p class="sub">逐条核对已填写的释义、搭配与来源。本机缓存可在刷新后恢复；整批事务保存，精确重复跳过，词条或来源失效时整批退回。</p><div v-for="(i,index) in staged" :key="key(i)" class="row candidate"><span>{{i.expectedText}} · {{i.part||i.phrase}} · {{i.meaning}} <small class="sub">来源 {{i.snapshotId.slice(-8)}}<template v-if="i.example"> · {{i.example}}</template><template v-if="i.sourceLine"> · {{i.sourceLine}}</template><template v-if="i.partner"> · {{i.pos}} / {{i.relation}} / {{i.partner}}</template></small></span><button class="quiet" :disabled="busy||cacheBlocked" @click="removeStaged(index)">移除</button></div><button :disabled="busy||!!draft||cacheBlocked" @click="saveBatch">确认保存全部 {{staged.length}} 项</button></template></div>
<template v-if="result"><section v-if="result.quality" class="gap-quality-board" aria-label="词库内容质量"><div class="row"><strong>本词频梯度 · 内容质量</strong><span class="sub">已认识 {{result.quality.known}} / {{result.quality.ranked}} 个词头 · 未收录 {{result.quality.ranked-result.quality.registered}} 个</span></div><p class="sub">覆盖全部词频词头，包括未收录及生词；下方审核队列仍只针对已认识词头。词头覆盖表示至少有一项资料，不代表所有义项完整或已掌握。</p><div v-if="result.quality.ranked" class="quality-grid"><div v-for="m in qualityMetrics" :key="m.label" class="quality-metric"><div class="row"><span>{{m.label}}</span><strong>{{m.count}} / {{m.total}}</strong></div><progress :aria-label="m.label" :value="m.count" :max="m.total"></progress></div></div><p v-else class="sub">该梯度暂无词频记录。</p><p class="sub">有效个人义项 {{result.quality.activeSenses}} 项 · 已填主例句 {{result.quality.sensesWithExamples}} 项 · 有有效搭配 {{result.quality.sensesWithCollocations}} 项。归档或旧指纹搭配不计入。</p></section><div class="gap-metrics"><span>已认识 {{result.summary.known}} / {{result.summary.ranked}}</span><button type="button" class="quiet" :disabled="busy||!!draft" @click="showGap('unbuilt')">未建义项 {{result.summary.unbuilt}} →</button><button type="button" class="quiet" :disabled="busy||!!draft" @click="showGap('sense')">有释义候选 {{result.summary.withGlossGaps}} →</button><button type="button" class="quiet" :disabled="busy||!!draft" @click="showGap('collocation')">有搭配候选 {{result.summary.withAssociationGaps}} →</button><span>缺词典证据 {{result.summary.withoutDictionary}}</span><span>缺语料证据 {{result.summary.withoutCorpus}}</span><span>已建待学义项 {{result.summary.unlearnedSenses}}</span></div>
<details class="gap-quality"><summary>本词频梯度 · 词典义项覆盖详情</summary><p class="sub">全部已认识词头（本次取数，独立于缺口类型和分页） · 有明确词性与释义配对 {{result.summary.referenceCoverage.wordsWithPairs}} 个 · 有词典但无明确配对 {{result.summary.referenceCoverage.wordsWithoutPairs}} 个 · 缺词典 {{result.summary.withoutDictionary}} 个</p><p>参考配对 {{result.summary.referenceCoverage.candidates}} 项 · 有效义项匹配 {{result.summary.referenceCoverage.active}} 项 · 仅归档匹配 {{result.summary.referenceCoverage.archived}} 项 · 待人工审核 {{result.summary.referenceCoverage.missing}} 项</p><p class="sub">按各词头最新可用词典参考，沿用当前缺口规范化规则（忽略标点与空白等）；仅为资料匹配证据。无明确配对时无法评估义项覆盖，不代表已补齐。</p></details>
<p v-if="!result.total" class="sub">此范围暂无匹配缺口。</p>
<article v-for="row in result.items" :key="row.id" class="gap-row"><strong>#{{row.rank}} · {{row.text}}</strong><p class="sub">{{row.meaning||'词头未填释义'}} · 已建 {{row.activeSenses.length}} 个义项 · 待学 {{row.unlearnedSenses}} 个 · 近30日阅读查词 {{row.readingLookups}} 次</p><details v-if="row.activeSenses.length"><summary>已建义项</summary><p v-for="s in row.activeSenses" :key="s.id">{{s.part}} {{s.meaning}}</p></details>
<div v-if="row.glosses.length"><p class="sub">ECDICT 释义组候选 {{row.missingGlosses}} 项<span v-if="row.missingGlosses>row.glosses.length"> · 当前展示 {{row.glosses.length}} 项，保存后重新分析可查看后续候选</span></p><div v-for="g in row.glosses" :key="g.part+g.meaning" class="row candidate"><span>{{g.part}} {{g.meaning}} <small class="sub">· {{g.snapshotId.slice(-8)}}</small></span><button class="quiet" :disabled="busy||!!draft" @click="chooseGloss(row,g)">审核建卡</button></div></div>
<div v-if="row.associations.length"><p class="sub">OANC 关联候选 {{row.missingAssociations}} 项 · 展示共现次数最高的 3 项</p><div v-for="a in row.associations" :key="a.pos+a.relation+a.partner" class="row candidate"><span>{{a.headword}} · {{a.partner}} <small class="sub">{{a.pos}} / {{a.relation}} · {{a.count}} 次 · logDice {{a.logDice.toFixed(2)}}</small></span><button class="quiet" :disabled="busy||!!draft||!row.activeSenses.length" @click="chooseAssociation(row,a)">审核收藏</button></div><p v-if="!row.activeSenses.length" class="sub">先创建具体个人义项，再收藏相关搭配。</p></div>
<form v-if="draft?.row.id===row.id" class="gap-draft" @submit.prevent="save"><strong>人工确认 {{row.text}} 的学习资料</strong><p v-if="draft.gloss" class="sub">{{draft.gloss.sourceLine}} · 保留或手动调整释义组</p><template v-if="draft.gloss"><details v-if="starterChoices.length"><summary>项目原创补充资料 · {{starterChoices.length}} 项待核对</summary><p class="sub">按词头和词性提供参考，请核对是否符合当前词典释义组。采用后会替换本草稿的释义与例句，仍需人工确认保存。</p><div v-for="s in starterChoices" :key="s.meaning" class="starter-choice"><strong>{{s.meaning}}</strong><p>{{s.example}}</p><p class="sub">{{s.translation}}</p><p v-if="s.phrase" class="sub">常用表达参考：<strong>{{s.phrase}}</strong> · {{s.phraseMeaning}}</p><button type="button" class="quiet" :disabled="busy" @click="applyStarter(s)">采用到草稿</button></div></details><label>词性 <input v-model="draft.part" maxlength="100" required></label><label>例句（可稍后补充） <textarea v-model="draft.example" maxlength="4000"></textarea></label></template><template v-else><p class="sub">语料关联仅为参考，请自行输入实际搭配、词形及冠词。</p><label>所属义项 <select :value="draft.senseId" :disabled="busy" required @change="changeAssociationSense"><option value="">请选择</option><option v-for="s in row.activeSenses" :key="s.id" :value="s.id">{{s.part}} {{s.meaning}}</option></select></label><details v-if="phraseChoices.length" open><summary>项目常用表达参考 · {{phraseChoices.length}} 项</summary><p class="sub">词头、所选义项及语料关联词匹配；实际短语仍须人工核对，语料共现不证明句法结构。采用后可编辑，再加入批量清单。</p><div v-for="s in phraseChoices" :key="s.phrase" class="starter-choice"><strong>{{s.phrase}} · {{s.phraseMeaning}}</strong><p>{{s.example}}</p><button type="button" class="quiet" :disabled="busy" @click="applyStarterPhrase(s)">采用表达</button></div></details><label>真实搭配 <input v-model="draft.phrase" maxlength="200" required></label></template><label>中文释义 <textarea v-model="draft.meaning" :maxlength="draft.gloss?2000:1000" required></textarea></label><div class="row"><button type="button" :disabled="busy||cacheBlocked||!draft.meaning.trim()||(draft.gloss?!draft.part.trim():!draft.senseId||!draft.phrase.trim())" @click="stage">加入批量清单</button><button :disabled="busy">单项确认保存</button><button type="button" class="quiet" :disabled="busy" @click="draft=null">取消</button></div></form></article>
<div v-if="result.total>20" class="row"><button :disabled="busy||!!draft||page<=1" @click="load(page-1)">上一页</button><span>{{page}} / {{Math.ceil(result.total/20)}}</span><button :disabled="busy||!!draft||page*20>=result.total" @click="load(page+1)">下一页</button></div></template>
<p class="sub"><a href="https://github.com/skywind3000/ECDICT" target="_blank" rel="noopener noreferrer">ECDICT</a> · <a href="https://lingevo.com/resources/" target="_blank" rel="noopener noreferrer">Lingevo / OANC</a>。候选只反映资料缺口，不推断真实未知义项或自动升星。</p>
</template></section></template>
<style scoped>.gap-panel{display:grid;gap:10px}.gap-panel h2,.gap-panel p{margin:0}.gap-controls{flex-wrap:wrap}.gap-controls label{display:flex;align-items:center;gap:5px}.gap-metrics{display:flex;flex-wrap:wrap;gap:12px;font-size:.85rem}.gap-row{border-top:1px solid #8883;padding:12px 0;display:grid;gap:6px}.candidate{justify-content:space-between;flex-wrap:wrap;padding:4px 0}.gap-draft{display:grid;gap:8px;padding:12px;border:1px solid #8883;border-radius:8px}.gap-draft label{display:grid;gap:4px}.gap-draft input,.gap-draft textarea,.gap-draft select{width:100%;box-sizing:border-box}.gap-quality-board{display:grid;gap:10px;padding:12px;border:1px solid #8883;border-radius:8px}.quality-grid{display:grid;grid-template-columns:repeat(auto-fit,minmax(180px,1fr));gap:12px}.quality-metric{display:grid;gap:4px;font-size:.85rem}.quality-metric .row{justify-content:space-between;flex-wrap:wrap}.quality-metric progress{width:100%;height:8px}.starter-choice{display:grid;gap:4px;padding:8px 0;border-bottom:1px solid #8883}.starter-choice button{justify-self:start}</style>
