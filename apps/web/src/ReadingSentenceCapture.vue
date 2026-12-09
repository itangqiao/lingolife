<script setup lang="ts">
import {computed,onUnmounted,ref,watch} from 'vue';
import {captureCandidates,paragraphNumberAt,type SentenceCandidate} from './reading-sentence-capture';
type Evidence={id:string;total:number;recognized:number;newTokens:number;inferredNew:number;inferredRecognized:number;unassessed:number;unrecorded:number;conflicting:number;review:{text:string;kind:'new'|'inferred-new'|'unassessed'|'unrecorded'|'conflicting';count:number;lemma:string|null}[];long:boolean};
type Saved={id:string;sentence:string;source:string;version:number;archivedAt:string|null};
const props=defineProps<{text:string;title:string;source:string;from?:number;to?:number}>();
const expanded=ref(false),busy=ref(false),error=ref(''),notice=ref(''),filter=ref('');
const saved=ref<Record<string,Saved>>({});
const evidence=ref<Record<string,Evidence>>({}),ranked=ref<string[]>([]),analyzing=ref(false),analysisError=ref(''),sortBy=ref<'source'|'priority'>('source');
const candidates=computed(()=>expanded.value?captureCandidates(props.text,props.from??0,props.to??props.text.length):{items:[],total:0,heuristic:false});
const visible=computed(()=>{const items=candidates.value.items.filter(x=>x.text.toLowerCase().includes(filter.value.trim().toLowerCase()));if(sortBy.value==='source')return items;const order=new Map(ranked.value.map((id,i)=>[id,i]));return [...items].sort((a,b)=>(order.get(key(a))??999)-(order.get(key(b))??999))});
const paragraphSummaries=computed(()=>{
 const groups=new Map<number,{paragraph:number;sentences:number;analyzed:number;newTokens:number;inferredNew:number;unassessed:number;unrecorded:number;conflicting:number;long:number}>();
 for(const item of candidates.value.items){
  const paragraph=paragraphNumberAt(props.text,item.start),row=groups.get(paragraph)||{paragraph,sentences:0,analyzed:0,newTokens:0,inferredNew:0,unassessed:0,unrecorded:0,conflicting:0,long:0};row.sentences++;
  const e=evidence.value[key(item)];if(e){row.analyzed++;row.newTokens+=e.newTokens;row.inferredNew+=e.inferredNew;row.unassessed+=e.unassessed;row.unrecorded+=e.unrecorded;row.conflicting+=e.conflicting;row.long+=Number(e.long)}groups.set(paragraph,row);
 }
 return [...groups.values()].sort((a,b)=>b.newTokens-a.newTokens||b.inferredNew-a.inferredNew||b.long-a.long||a.paragraph-b.paragraph);
});
let epoch=0;
const key=(item:SentenceCandidate)=>item.start+':'+item.end;
watch(()=>[props.text,props.title,props.source,props.from,props.to],()=>{epoch++;busy.value=false;expanded.value=false;saved.value={};filter.value='';error.value='';notice.value='';evidence.value={};ranked.value=[];analyzing.value=false;analysisError.value='';sortBy.value='source'});
onUnmounted(()=>epoch++);
async function analyze(){
 if(analyzing.value||!candidates.value.items.length)return;
 const token=epoch;analyzing.value=true;analysisError.value='';
 let chars=0;const items:{id:string;text:string}[]=[];
 for(const item of candidates.value.items){if(chars+item.text.length>24000)break;chars+=item.text.length;items.push({id:key(item),text:item.text})}
 try{
  const r=await fetch('/api/reading-obstacles/analyze',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({items})});
  const data=await r.json() as {items:Evidence[];message?:string|string[]};
  if(!r.ok)throw Error(Array.isArray(data.message)?data.message.join('；'):data.message||'分析失败');
  if(token!==epoch)return;
  evidence.value=Object.fromEntries(data.items.map(row=>[row.id,row]));ranked.value=data.items.map(row=>row.id);sortBy.value='priority';
 }catch(e){if(token===epoch)analysisError.value=e instanceof Error?e.message:'分析失败'}finally{if(token===epoch)analyzing.value=false}
}
async function save(item:SentenceCandidate){
 if(busy.value||props.text.slice(item.start,item.end)!==item.text)return;
 const token=epoch;busy.value=true;notice.value='';error.value='';
 const location=' · 字符 '+(item.start+1)+'–'+item.end;
 // Preserve the locator even for a very long imported filename.
 const source=props.source.slice(0,500-location.length)+location;
 try{
  const r=await fetch('/api/personal-sentences',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({sentence:item.text,title:props.title.slice(0,120),source})});
  const row=await r.json() as Saved&{message?:string|string[]};
  if(!r.ok)throw Error(Array.isArray(row.message)?row.message.join('；'):row.message||'收藏失败');
  if(token!==epoch)return;
  if(row.sentence!==item.text)throw Error('返回原句与当前候选不一致，请核对句库');
  saved.value={...saved.value,[key(item)]:row};
  notice.value=row.archivedAt?'句库中已有归档记录，原资料保留；可在个人句库恢复。':row.version?'句库已有解析版本，原资料已保留。':'已保存至个人长难句收藏，待解析。';
 }catch(e){if(token===epoch)error.value=e instanceof Error?e.message:'收藏失败'}finally{if(token===epoch)busy.value=false}
}
</script>
<template>
 <section class="sentence-capture" aria-label="从阅读收藏长难句">
  <button type="button" class="quiet" :aria-expanded="expanded" :disabled="busy" @click="expanded=!expanded">{{expanded?'收起句子收藏':'收藏长难句'}}</button>
  <template v-if="expanded">
   <p class="sub">从原文候选句中选择；收藏保留原句和来源位置。同句已有记录时保留原资料与解析。</p>
   <p v-if="candidates.heuristic" class="sub">当前浏览器使用简化断句，请核对句子边界。</p>
   <p v-if="candidates.total>150" class="sub">本范围共有 {{candidates.total}} 个候选，仅展示前 150 个。</p>
   <input v-if="candidates.items.length>5" v-model="filter" :disabled="busy" aria-label="筛选候选句" placeholder="筛选原文关键词">
   <div class="sentence-actions"><button type="button" class="quiet" :disabled="analyzing||busy||!candidates.items.length" @click="analyze">{{analyzing?'正在分析…':ranked.length?'刷新个人词汇分析':'按我的词汇推荐精读'}}</button><label v-if="ranked.length">顺序 <select v-model="sortBy"><option value="priority">精读优先</option><option value="source">原文顺序</option></select></label></div><p v-if="analysisError" role="alert" class="capture-error">{{analysisError}}</p><p v-if="ranked.length" class="sub">已分析 {{ranked.length}} / {{candidates.items.length}} 个候选。精确生词优先，其次推断生词与长句；未收录、空释义与冲突记录分开显示，均不计为生词。25 词以上仅提示句长，不能证明句法难度。</p>
   <div v-if="ranked.length&&paragraphSummaries.length" class="paragraph-evidence"><strong>段落诊断</strong><p class="sub">按段落汇总当前阅读范围；精读排序依据真实生词、推断生词和句长，未收录词单独展示。</p><article v-for="p in paragraphSummaries" :key="p.paragraph"><strong>段落 {{p.paragraph}}</strong><span>{{p.analyzed}} / {{p.sentences}} 句已分析 · 精确生词 {{p.newTokens}} · 推断生词 {{p.inferredNew}} · 长句 {{p.long}}</span><small>释义待评估 {{p.unassessed}} · 个人词库未收录 {{p.unrecorded}} · 状态冲突 {{p.conflicting}}</small></article></div>
   <p v-if="!visible.length" class="sub">暂无匹配的可收藏句子。超长或截断的片段不列入候选。</p>
   <div class="sentence-options">
    <article v-for="item in visible" :key="key(item)" class="sentence-option">
     <div class="sentence-text"><p lang="en">{{item.text}}</p><template v-if="evidence[key(item)]"><p class="sub">词次 {{evidence[key(item)].total}} · 精确认识 {{evidence[key(item)].recognized}} · 精确生词 {{evidence[key(item)].newTokens}} · 推断生词 {{evidence[key(item)].inferredNew}} · 释义待评估 {{evidence[key(item)].unassessed}} · 词库未收录 {{evidence[key(item)].unrecorded}}<span v-if="evidence[key(item)].inferredRecognized"> · 推断认识 {{evidence[key(item)].inferredRecognized}}</span><span v-if="evidence[key(item)].conflicting"> · 记录冲突 {{evidence[key(item)].conflicting}}</span><span v-if="evidence[key(item)].long"> · 长句</span></p><div v-if="evidence[key(item)].review.length" class="sentence-targets"><span v-for="term in evidence[key(item)].review" :key="term.text+term.kind+term.lemma">{{term.text}} · {{term.kind==='new'?'已标生词':term.kind==='inferred-new'?'推断生词 '+(term.lemma||''):term.kind==='unassessed'?'释义待评估':term.kind==='unrecorded'?'个人词库未收录':'词条状态冲突'}}<span v-if="term.count>1"> ×{{term.count}}</span></span></div></template></div>
     <button type="button" class="quiet" :disabled="busy||!!saved[key(item)]" @click="save(item)">{{saved[key(item)]?(saved[key(item)].archivedAt?'已有归档':saved[key(item)].version?'已有解析':'已收藏'):'加入个人句库'}}</button>
    </article>
   </div>
   <p v-if="notice" role="status" class="sub">{{notice}}</p><p v-if="error" role="alert" class="capture-error">{{error}}</p>
   <p class="sub">在练习中心的长难句解析工作台进入个人句库，可继续手动或主动启用 AI 解析。</p>
  </template>
 </section>
</template>
<style scoped>
.sentence-capture{margin:8px 0 16px;min-width:0}.sentence-capture>input{max-width:100%;margin:6px 0}.sentence-options{display:grid;gap:6px;max-height:440px;overflow:auto}.sentence-option{display:flex;align-items:flex-start;justify-content:space-between;gap:10px;border:1px solid #8884;border-radius:8px;padding:9px;min-width:0}.sentence-option p{margin:0;white-space:pre-wrap;overflow-wrap:anywhere;min-width:0;line-height:1.6}.sentence-option button{flex:none;font-size:12px}.paragraph-evidence{display:grid;gap:7px;margin:12px 0}.paragraph-evidence>strong{font-size:13px}.paragraph-evidence article{display:grid;gap:3px;padding:8px 10px;border:1px solid #8884;border-radius:8px;font-size:12px}.paragraph-evidence article span,.paragraph-evidence article small{color:var(--muted,#687386)}.sentence-actions,.sentence-targets{display:flex;align-items:center;flex-wrap:wrap;gap:7px;margin:8px 0}.sentence-targets span{font-size:12px;border:1px solid #8884;border-radius:5px;padding:3px 5px}.sentence-text{min-width:0;flex:1}.sentence-text .sub{font-size:12px;margin-top:6px}.capture-error{color:#b42318}@media(max-width:600px){.sentence-option{flex-direction:column}}
</style>
