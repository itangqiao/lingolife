<script setup lang="ts">
import { computed, ref, watch } from 'vue';
type Bank={id:string;name:string;words:unknown[]};
type Profile={headword:string;pos:string;cefr:string;sourceId:string;source:{title:string;version:string;sourceUrl:string;attribution:string}};
type ReferenceSense={id:string;meaning:string;cefr:string|null;source:string|null;evidence:string|null;reviewedAt:string|null;reviewed:boolean};
type ExistingSense={id:string;part:string;meaning:string;example:string;archivedAt:string|null};
type Candidate={word:{id:string;text:string;part:string;meaning:string;phonetic:string;example:string;mastery:string};profiles:Profile[];senses:ReferenceSense[];existingSenses:ExistingSense[]};
type CurationFilter='all'|'unbuilt'|'built'|'part'|'meaning'|'phonetic'|'example';
type Result={bankId:string;offset:number;limit:number;filter:CurationFilter;total:number;matchedTotal:number;wordsWithSenses:number;wordsWithoutSenses:number;activeSenses:number;missing:{part:number;meaning:number;phonetic:number;example:number};items:Candidate[]};
type Draft={part:string;meaning:string;example:string;selected:boolean};
const props=defineProps<{banks:Bank[];currentBankId:string|null}>();
const emit=defineEmits<{saved:[]}>();
const expanded=ref(false),bankId=ref(props.currentBankId||props.banks[0]?.id||''),userPickedBank=ref(false);
const result=ref<Result|null>(null),drafts=ref<Record<string,Draft[]>>({});
const offset=ref(0),limit=50,query=ref(''),appliedQuery=ref('');
const loading=ref(false),saving=ref(false),error=ref(''),notice=ref('');
const filter=ref<CurationFilter>('all');
const filterOptions:{value:CurationFilter;label:string}[]=[{value:'all',label:'全部词条'},{value:'unbuilt',label:'待建卡（无有效个人义项）'},{value:'built',label:'已有有效个人义项'},{value:'part',label:'原词条缺词性'},{value:'meaning',label:'原词条缺释义'},{value:'phonetic',label:'原词条缺音标'},{value:'example',label:'原词条缺例句'}];
const batchLimit=100;
const initialDrafts=ref('');
const dirty=computed(()=>JSON.stringify(drafts.value)!==initialDrafts.value);
let loadVersion=0;
function clearPage(){result.value=null;drafts.value={};initialDrafts.value=JSON.stringify(drafts.value)}
function canLeavePage(){return !loading.value&&!saving.value&&(!dirty.value||window.confirm('当前页面有未保存的义项草稿，确定放弃并继续？'))}
clearPage();
const pageCount=computed(()=>Math.max(1,Math.ceil((result.value?.matchedTotal||0)/limit)));
const page=computed(()=>Math.floor(offset.value/limit)+1);
const selectedItems=computed(()=>result.value?.items.flatMap(item=>(drafts.value[item.word.id]||[]).filter(d=>d.selected).map(d=>({wordId:item.word.id,part:d.part.trim(),meaning:d.meaning.trim(),example:d.example.trim()})))||[]);
const invalidCount=computed(()=>result.value?.items.reduce((count,item)=>(drafts.value[item.word.id]||[]).reduce((n,d,index)=>n+(d.selected&&(!d.part.trim()||!d.meaning.trim()||isDuplicate(item,d,index))?1:0),count),0)||0);
watch(()=>[props.currentBankId,props.banks[0]?.id] as const,([current,first])=>{
  const value=current||first;
  if(userPickedBank.value||!value||value===bankId.value)return;
  if(dirty.value||saving.value){userPickedBank.value=true;return}
  bankId.value=value;offset.value=0;clearPage();if(expanded.value)void load();
});

async function request<T>(path:string,init?:RequestInit):Promise<T>{
  const response=await fetch('/api'+path,{...init,headers:{'Content-Type':'application/json',...init?.headers}});
  if(!response.ok){const body=await response.json().catch(()=>null);throw new Error(Array.isArray(body?.message)?body.message.join('；'):body?.message||'请求失败')}
  return response.json();
}
function profileChoices(item:Candidate){
  const map=new Map<string,{pos:string;details:string[]}>();
  for(const p of item.profiles){const entry=map.get(p.pos)||{pos:p.pos,details:[]};const detail=p.cefr+' · '+p.source.title+' '+p.source.version;if(!entry.details.includes(detail))entry.details.push(detail);map.set(p.pos,entry)}
  return [...map.values()].sort((a,b)=>a.pos.localeCompare(b.pos));
}
function sourceUrl(value:string|null){if(!value)return '';try{const url=new URL(value);return url.protocol==='https:'&&!url.username&&!url.password?url.href:''}catch{return ''}}
function isDuplicate(item:Candidate,draft:Draft,index:number){const part=draft.part.trim(),meaning=draft.meaning.trim();if(!part||!meaning)return false;return item.existingSenses.some(s=>s.part.trim()===part&&s.meaning.trim()===meaning)||(drafts.value[item.word.id]||[]).some((other,i)=>i!==index&&other.selected&&other.part.trim()===part&&other.meaning.trim()===meaning)}
function initDrafts(items:Candidate[]){
  const next:Record<string,Draft[]>={};
  for(const item of items){
    const parts=[...new Set(profileChoices(item).map(p=>p.pos))];
    const summaryParts=item.word.part.split(/[;；,，、\n]+/u).map(x=>x.trim()).filter(Boolean);
    const part=parts.length===1?parts[0]:summaryParts.length===1?summaryParts[0]:'';
    const meanings=[...new Set(item.senses.map(s=>s.meaning.trim()).filter(Boolean))];
    const meaning=meanings.length===1?meanings[0]:'';
    next[item.word.id]=[{part,meaning,example:'',selected:false}];
  }
  drafts.value=next;
  initialDrafts.value=JSON.stringify(next);
}
async function load(preserveNotice=false):Promise<void>{
  const version=++loadVersion;
  if(!bankId.value){clearPage();loading.value=false;return}
  const requestedBank=bankId.value,requestedFilter=filter.value;
  loading.value=true;error.value='';if(!preserveNotice)notice.value='';
  clearPage();
  try{
    const params=new URLSearchParams({offset:String(offset.value),limit:String(limit),filter:requestedFilter});
    if(appliedQuery.value)params.set('q',appliedQuery.value);
    const next=await request<Result>('/banks/'+encodeURIComponent(requestedBank)+'/sense-curation?'+params.toString());
    if(version!==loadVersion||requestedBank!==bankId.value)return;
    if(next.bankId!==requestedBank||next.filter!==requestedFilter)throw new Error('词库筛选响应不匹配，请重新加载');
    if(offset.value>0&&offset.value>=next.matchedTotal){offset.value=Math.max(0,Math.floor((next.matchedTotal-1)/limit)*limit);await load(preserveNotice);return}
    result.value=next;initDrafts(next.items);
  }catch(e){if(version===loadVersion)error.value=e instanceof Error?e.message:'加载失败'}finally{if(version===loadVersion)loading.value=false}
}
async function toggle(){
  expanded.value=!expanded.value;
  if(expanded.value&&!result.value)await load();
}
function changeBank(event:Event){
  const select=event.target as HTMLSelectElement,value=select.value;
  if(value===bankId.value)return;
  if(!canLeavePage()){select.value=bankId.value;return}
  bankId.value=value;userPickedBank.value=true;offset.value=0;if(expanded.value)void load();
}
function changeFilter(event:Event){
  const select=event.target as HTMLSelectElement,value=select.value as CurationFilter;
  if(value===filter.value)return;
  if(!canLeavePage()){select.value=filter.value;return}
  filter.value=value;offset.value=0;void load();
}
function search(){if(!canLeavePage())return;appliedQuery.value=query.value.trim();offset.value=0;void load()}
function changePage(value:number){if(value<1||value>pageCount.value||!canLeavePage())return;offset.value=(value-1)*limit;void load()}
function addDraft(item:Candidate){drafts.value[item.word.id].push({part:'',meaning:'',example:'',selected:false})}
function removeDraft(item:Candidate,index:number){if(drafts.value[item.word.id].length>1)drafts.value[item.word.id].splice(index,1)}
async function save(){
  if(!selectedItems.value.length||selectedItems.value.length>batchLimit||invalidCount.value||loading.value||saving.value||result.value?.bankId!==bankId.value)return;
  if(!window.confirm('将 '+selectedItems.value.length+' 条个人义项写入数据库？已有同词性、同释义记录会自动跳过。'))return;
  saving.value=true;error.value='';notice.value='';
  try{
    const saved=await request<{created:number;duplicates:number;updatedWords:number}>('/banks/'+encodeURIComponent(bankId.value)+'/sense-curation',{method:'POST',body:JSON.stringify({items:selectedItems.value})});
    notice.value='已保存 '+saved.created+' 条义项；重复跳过 '+saved.duplicates+' 条；同步词条词性摘要 '+saved.updatedWords+' 个。';
    if(filter.value!=='all')offset.value=0;
    clearPage();emit('saved');await load(true);
  }catch(e){error.value=e instanceof Error?e.message:'保存失败'}finally{saving.value=false}
}
</script>

<template>
  <section class="panel curation-panel" aria-label="批量义项建卡">
    <div class="section-title">
      <div><h2>批量义项建卡</h2><p class="sub">从已入库词典提取精确词头的词性与义项参考，逐条核对后批量保存个人义项。</p></div>
      <button type="button" class="quiet" :aria-expanded="expanded" @click="toggle">{{expanded?'收起工作台':'打开工作台'}}</button>
    </div>
    <template v-if="expanded">
      <div class="curation-controls">
        <label>目标词库
          <select :value="bankId" :disabled="loading||saving" @change="changeBank">
            <option v-for="bank in banks" :key="bank.id" :value="bank.id">{{bank.name}}</option>
          </select>
        </label>
        <label>整理队列
          <select :value="filter" :disabled="loading||saving" @change="changeFilter">
            <option v-for="option in filterOptions" :key="option.value" :value="option.value">{{option.label}}</option>
          </select>
        </label>
        <form class="curation-search" @submit.prevent="search"><input v-model="query" maxlength="100" placeholder="搜索单词或释义"><button type="submit" :disabled="loading||saving">搜索</button></form>
      </div>
      <div v-if="result" class="curation-metrics">
        <div><span>词库单词</span><strong>{{result.total}}</strong></div>
        <div><span>已有个人义项</span><strong>{{result.wordsWithSenses}}</strong></div>
        <div><span>待建卡词条</span><strong>{{result.wordsWithoutSenses}}</strong></div>
        <div><span>个人义项总数</span><strong>{{result.activeSenses}}</strong></div>
      </div>
      <div v-if="result" class="curation-gaps">
        <span>词条资料待补：词性 {{result.missing.part}} · 释义 {{result.missing.meaning}} · 音标 {{result.missing.phonetic}} · 例句 {{result.missing.example}}</span>
      </div>
      <p class="sub">每条义项单独选择词性和释义。来源词表的词性与共享词典的释义各自展示，系统保留它们的来源关系；你确认组合后才写入个人义项。审核状态和来源资料不会自动继承为个人审核结论。</p>
      <p v-if="error" class="error" role="alert">{{error}}</p>
      <p v-if="notice" class="success" role="status">{{notice}}</p>
      <p v-if="loading" class="sub" aria-live="polite">正在读取词库资料…</p>
      <p v-if="result" class="sub" aria-live="polite">当前队列：{{filterOptions.find(option=>option.value===filter)?.label}} · 匹配 {{result.matchedTotal}} / {{result.total}} 词。原词条资料与个人义项分别维护，原词条释义、音标和例句可在全量词汇列表中编辑。</p>
      <div v-if="result&&!loading&&!result.items.length" class="empty">当前筛选范围没有待整理词条。</div>
      <fieldset class="curation-fields" :disabled="loading||saving">
      <article v-for="item in result?.items||[]" :key="item.word.id" class="curation-word">
        <div class="curation-word-heading">
          <div><strong>{{item.word.text}}</strong><span class="sub"> · {{item.existingSenses.filter(s=>!s.archivedAt).length}} 条有效个人义项</span><p class="sub">{{item.word.part||'待补词性'}} · {{item.word.meaning||'待补释义'}} · {{item.word.phonetic||'待补音标'}}</p></div>
          <button type="button" class="quiet" :disabled="saving" @click="addDraft(item)">＋ 增加一个义项</button>
        </div>
        <div v-if="item.existingSenses.length" class="existing-senses">
          <span v-for="sense in item.existingSenses" :key="sense.id">{{sense.part}} {{sense.meaning}}{{sense.archivedAt?'（已归档）':''}}</span>
        </div>
        <div v-for="(draft,index) in drafts[item.word.id]" :key="index" class="curation-draft">
          <div class="curation-draft-heading"><strong>个人义项 {{index+1}}</strong><div class="row"><label class="curation-check"><input v-model="draft.selected" type="checkbox" :disabled="isDuplicate(item,draft,index)">加入本次批量保存</label><button v-if="drafts[item.word.id].length>1" type="button" class="quiet" :disabled="saving" @click="removeDraft(item,index)">移除此草稿</button></div></div>
          <div class="curation-grid">
            <label>个人义项词性
              <select v-model="draft.part">
                <option value="">选择参考词性或手动输入</option>
                <option v-for="p in profileChoices(item)" :key="p.pos" :value="p.pos">{{p.pos}} · {{p.details.join(' / ')}}</option>
              </select>
              <input v-model="draft.part" maxlength="100" placeholder="手动输入词性，例如 n. / v.">
            </label>
            <label>具体释义
              <select v-model="draft.meaning">
                <option value="">选择共享词典义项或手动输入</option>
                <option v-for="sense in item.senses" :key="sense.id" :value="sense.meaning">{{sense.meaning}} · {{sense.reviewed?'已审核':'待核实'}}{{sense.cefr?' · '+sense.cefr:''}}</option>
              </select>
              <textarea v-model="draft.meaning" rows="2" maxlength="2000" placeholder="填写一个具体释义"></textarea>
            </label>
            <label class="curation-example">语境例句（可稍后补充）
              <textarea v-model="draft.example" rows="2" maxlength="4000" placeholder="输入能体现该义项的真实语境例句"></textarea>
            </label>
          </div>
          <p v-if="isDuplicate(item,draft,index)" class="sub">该词性与释义已存在，重复记录会跳过。</p>
        </div>
        <div v-if="item.profiles.length" class="reference-line">
          <strong>词性来源：</strong><span v-for="p in item.profiles" :key="p.sourceId+p.pos+p.cefr">{{p.pos}} · {{p.cefr}} · {{p.source.title}} {{p.source.version}}；<a v-if="sourceUrl(p.source.sourceUrl)" :href="sourceUrl(p.source.sourceUrl)" target="_blank" rel="noopener noreferrer">来源</a></span>
        </div>
        <div v-if="item.senses.length" class="reference-line">
          <strong>义项来源：</strong><span v-for="sense in item.senses" :key="sense.id">{{sense.meaning}}（{{sense.reviewed?'已审核':'待核实'}}<template v-if="sense.cefr"> · {{sense.cefr}}</template>）<template v-if="sense.evidence"> · {{sense.evidence}}</template></span>
          <a v-for="sense in item.senses.filter(s=>sourceUrl(s.source))" :key="sense.id+'-source'" :href="sourceUrl(sense.source)" target="_blank" rel="noopener noreferrer">查看出处</a>
        </div>
      </article>
      </fieldset>
      <div v-if="result&&result.matchedTotal" class="curation-footer">
        <div class="row"><button class="quiet" type="button" :disabled="loading||saving||page===1" @click="changePage(page-1)">上一页</button><span class="sub">第 {{page}} / {{pageCount}} 页 · 当前匹配 {{result.matchedTotal}} 词 · 每页 {{limit}} 词</span><button class="quiet" type="button" :disabled="loading||saving||page===pageCount" @click="changePage(page+1)">下一页</button></div>
        <div class="row"><span class="sub">已选择 {{selectedItems.length}} / {{batchLimit}} 条 · 待补词性或释义 {{invalidCount}} 条</span><button type="button" :disabled="saving||loading||!selectedItems.length||selectedItems.length>batchLimit||invalidCount>0" @click="save">{{saving?'正在保存…':'确认批量保存'}}</button></div>
      </div>
    </template>
  </section>
</template>

<style scoped>
.curation-panel{min-width:0}
.curation-fields{border:0;padding:0;margin:0;min-width:0}
.curation-controls{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:12px;margin:14px 0}
.curation-controls label{display:grid;gap:6px;font-size:.88rem}
.curation-controls select,.curation-search input,.curation-word input,.curation-word select,.curation-word textarea{box-sizing:border-box;width:100%;min-width:0;font:inherit;padding:8px 10px;border:1px solid #cbd5e1;border-radius:8px;background:var(--surface,#fff);color:inherit}
.curation-search{display:flex;gap:8px;align-items:end;grid-column:1/-1}
.curation-search button{flex:none}
.curation-metrics{display:grid;grid-template-columns:repeat(4,minmax(0,1fr));gap:8px;margin:14px 0}
.curation-metrics>div{display:grid;gap:5px;padding:10px;border:1px solid #8884;border-radius:9px;min-width:0}
.curation-metrics span,.curation-gaps,.sub{font-size:.82rem;color:var(--muted,#777)}
.curation-metrics strong{font-size:1.3rem;font-variant-numeric:tabular-nums}
.curation-gaps{padding:10px 12px;background:var(--surface-secondary,#8881);border-radius:8px}
.curation-word{border-top:1px solid #8884;padding:16px 0}
.curation-draft{border:1px solid #8884;border-radius:9px;padding:12px;margin:10px 0}
.curation-draft-heading{display:flex;align-items:center;justify-content:space-between;gap:10px;flex-wrap:wrap}
.curation-word-heading{display:flex;justify-content:space-between;align-items:flex-start;gap:12px}
.curation-check{display:flex;align-items:center;gap:6px;white-space:nowrap;font-size:.84rem}
.existing-senses{display:flex;flex-wrap:wrap;gap:6px;margin:8px 0}
.existing-senses span{font-size:.78rem;padding:4px 7px;border-radius:6px;background:var(--surface-secondary,#8881)}
.curation-grid{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:10px;margin:12px 0}
.curation-grid label{display:grid;gap:6px;min-width:0;font-size:.85rem}
.curation-grid textarea{resize:vertical}
.curation-example{grid-column:1/-1}
.reference-line{font-size:.78rem;color:var(--muted,#777);overflow-wrap:anywhere;margin-top:6px}
.reference-line a{margin-left:8px}
.curation-footer{position:sticky;bottom:0;background:var(--surface,#fff);border-top:1px solid #8885;padding:12px 0;display:grid;gap:10px}
.curation-footer .row{justify-content:space-between;align-items:center;flex-wrap:wrap}
.error{color:#b42318}.success{color:#16804a}
@media(max-width:680px){.curation-controls,.curation-grid{grid-template-columns:1fr}.curation-example{grid-column:auto}.curation-metrics{grid-template-columns:repeat(2,minmax(0,1fr))}.curation-word-heading{flex-direction:column}}
</style>
