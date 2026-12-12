<script setup lang="ts">
import {computed,onMounted,onUnmounted,ref,watch} from 'vue';
import {bankLabel} from '../model/vocabulary-tags';
type Word={id:string;text:string;normalized:string;part:string;meaning:string;mastery:string};
type Summary={lessonId:string;affix:string;kind:string;from:string;to:string;rule:string;words:number;pairs:number;explicit:number;pending:number;latest:boolean|null;passed:boolean;firstTransfer:boolean|null};
type Row={lessonId:string;base:string;derived:string;source:'course'|'transfer'|'candidate';word:Word;baseWord:Word|null;reviewStatus:'explicit'|'pending'|'accepted'|'rejected';familyId:string|null;fingerprint:string;reviewBlocker:string};
type Report={totalWords:number;matchedWords:number;matchedPairs:number;summaries:Summary[];filtered:number;page:number;pageSize:number;rows:Row[];reviewCounts:{pending:number;accepted:number;rejected:number}};
type Bank={id:string;name:string;_count:{words:number}};
const emit=defineEmits<{back:[];practice:[lessonId:string]}>();
const banks=ref<Bank[]>([]),bank=ref(''),lesson=ref(''),source=ref('all'),search=ref(''),query=ref(''),page=ref(1),report=ref<Report|null>(null),loading=ref(false),error=ref('');
const review=ref('pending'),selected=ref<string[]>([]),saving=ref(false),notice=ref('');
const rowKey=(r:Row)=>JSON.stringify([r.lessonId,r.base,r.derived]);
const chosen=computed(()=>report.value?.rows.filter(r=>selected.value.includes(rowKey(r)))||[]);
const canAccept=computed(()=>chosen.value.length>0&&chosen.value.every(r=>r.reviewStatus==='pending'&&!r.reviewBlocker));
const canReject=computed(()=>chosen.value.length>0&&chosen.value.every(r=>r.reviewStatus==='pending'));
const canReopen=computed(()=>chosen.value.length>0&&chosen.value.every(r=>r.reviewStatus==='rejected'));
const selectable=computed(()=>report.value?.rows.filter(r=>r.reviewStatus==='pending'||r.reviewStatus==='rejected')||[]);
function toggleRow(row:Row,checked:boolean){if(saving.value||loading.value)return;const key=rowKey(row);selected.value=checked?[...new Set([...selected.value,key])]:selected.value.filter(x=>x!==key)}
function selectPage(status:'pending'|'rejected'){if(saving.value||loading.value)return;selected.value=selectable.value.filter(r=>r.reviewStatus===status).map(rowKey)}
const pages=computed(()=>Math.max(1,Math.ceil((report.value?.filtered||0)/(report.value?.pageSize||30))));
const summary=computed(()=>report.value?.summaries.find(s=>s.lessonId===lesson.value));
const mastery:Record<string,string>={NEW:'½ 星',PASSIVE:'1 星',LEARNING:'2 星',ACTIVE:'3 星'};
const parts:Record<string,string>={noun:'名词',verb:'动词',adjective:'形容词',adverb:'副词'};
const labels={course:'课程明确示例',transfer:'已答迁移示例',candidate:'拼写候选 · 待核对'};
let active=true,epoch=0;
async function get<T>(url:string):Promise<T>{const r=await fetch('/api/word-formation/'+url);if(!r.ok){const d=await r.json();throw Error(d.message||'读取失败')}return r.json()}
async function load(){
 const token=++epoch;loading.value=true;error.value='';selected.value=[];
 const params=new URLSearchParams({page:String(page.value),source:source.value,review:review.value});if(bank.value)params.set('bankId',bank.value);if(lesson.value)params.set('lessonId',lesson.value);if(query.value)params.set('q',query.value);
 try{const data=await get<Report>('vocabulary?'+params.toString());if(!active||token!==epoch)return;report.value=data;const max=Math.max(1,Math.ceil(data.filtered/data.pageSize));if(page.value>max){page.value=max}}
 catch(e){if(active&&token===epoch){report.value=null;error.value=e instanceof Error?e.message:'读取失败'}}finally{if(active&&token===epoch)loading.value=false}
}
watch([bank,lesson,source,query,review],()=>{if(page.value!==1)page.value=1;else void load()});
watch(page,()=>void load());
async function submitReview(action:'accept'|'reject'|'reopen'){
 if(saving.value||loading.value||!(action==='accept'?canAccept.value:action==='reject'?canReject.value:canReopen.value))return;
 const rows=chosen.value.map(({lessonId,base,derived,fingerprint})=>({lessonId,base,derived,fingerprint}));
 const message=action==='accept'?'确认这 '+rows.length+' 条实际派生关系？请核对双方词义；将按词基创建或补充词族，已确认关系暂不可撤销。':action==='reject'?'拒绝所选 '+rows.length+' 条候选？之后可以恢复。':'恢复所选 '+rows.length+' 条候选为待审核？';
 if(!window.confirm(message))return;
 saving.value=true;error.value='';notice.value='';
 try{const response=await fetch('/api/word-formation/vocabulary/reviews',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({action,items:rows})});const data=await response.json();if(!response.ok)throw Error(Array.isArray(data.message)?data.message.join('；'):data.message||'审核失败');if(!active)return;notice.value='已处理 '+data.changed+' 条关系。';await load()}
 catch(e){if(active)error.value=e instanceof Error?e.message:'审核失败，请刷新重试'}finally{if(active)saving.value=false}
}
function searchNow(){query.value=search.value.trim()}
function practiceStatus(s:Summary){return s.firstTransfer===false?'首次迁移答错':s.latest===false?'最近专项答错':!s.passed?'尚无专项正确记录':s.firstTransfer===null?'可尝试迁移':'已有首次正确迁移记录'}
onMounted(async()=>{try{const rows=await get<Bank[]>('vocabulary/banks');if(active)banks.value=rows}catch(e){if(active)error.value='词库列表暂不可用'}if(active)void load()});
onUnmounted(()=>{active=false;epoch++});
</script>
<template>
<section class="analysis" aria-label="个人词汇构词分析">
 <div class="section-title"><div><h2>个人词汇构词分析</h2><p class="sub">从目标词库发现可复习的构词规律。</p></div><button type="button" class="quiet" :disabled="saving" @click="emit('back')">返回构词法</button></div>
 <p class="sub">课程明确示例与拼写候选分别标注。候选要求词基已收录，仍可能是同形词、比较级或偶然拼写重合；请结合双方词性、释义核对。词基可来自全部个人词汇，派生词必须属于所选词库。未答首次迁移题的目标词暂不展示。</p>
 <div class="row controls"><label>目标词库<select v-model="bank" :disabled="saving"><option value="">全部个人词汇</option><option v-for="b in banks" :key="b.id" :value="b.id">{{bankLabel(b.name)}} · {{b._count.words}} 词</option></select></label><button type="button" class="quiet" :disabled="loading||saving" @click="load">刷新</button></div>
 <p v-if="error" class="error" role="alert">{{error}}</p><p v-if="notice" class="sub" role="status">{{notice}}</p><p v-if="loading" class="sub" role="status">正在分析…</p>
 <template v-if="report">
  <div class="metrics"><article><small>范围词条</small><strong>{{report.totalWords}}</strong></article><article><small>匹配词条（去重）</small><strong>{{report.matchedWords}}</strong></article><article><small>候选与示例关系数</small><strong>{{report.matchedPairs}}</strong></article></div>
  <p class="sub">按首次迁移错误、最近专项错误、未获得正确记录及待学词数量推荐规律。</p>
  <div class="rule-grid"><button type="button" class="quiet" :disabled="saving" :aria-pressed="!lesson" @click="lesson=''">全部规律</button><button v-for="s in report.summaries" :key="s.lessonId" class="quiet" type="button" :disabled="saving" :aria-pressed="lesson===s.lessonId" @click="lesson=s.lessonId"><strong>{{s.affix}}</strong><small>{{s.words}} 词 · {{s.pending}} 待学</small><small>{{practiceStatus(s)}}</small></button></div>
  <article v-if="summary" class="rule-detail"><strong>{{summary.affix}} · {{parts[summary.from]}} → {{parts[summary.to]}}</strong><p>{{summary.rule}}</p><p class="sub">{{summary.explicit}} 条明确示例关系 · {{summary.pairs-summary.explicit}} 条拼写候选关系</p><button type="button" :disabled="loading||saving" @click="emit('practice',summary.lessonId)">专项练习此规律</button></article>
  <div class="row controls"><label>关系类型<select v-model="source" :disabled="saving"><option value="all">全部</option><option value="explicit">明确示例</option><option value="candidate">拼写候选</option></select></label><label>审核状态<select v-model="review" :disabled="saving"><option value="pending">待处理及明确示例</option><option value="accepted">已确认</option><option value="rejected">已拒绝</option><option value="all">全部状态</option></select></label><form class="row controls" @submit.prevent="searchNow"><input v-model="search" :disabled="saving" maxlength="100" placeholder="搜索词基、派生词或释义" aria-label="搜索词汇"><button type="submit" class="quiet" :disabled="saving">搜索</button></form></div>
  <div class="rule-detail"><strong>候选审核</strong><p class="sub">待审核 {{report.reviewCounts.pending}} · 已确认 {{report.reviewCounts.accepted}} · 已拒绝 {{report.reviewCounts.rejected}}（所选词库，含当前筛选之外的规律）</p><p class="sub">勾选前核对实际词义与派生关系。确认要求双方词性和释义齐全，按词基创建或补充词族；缺少合格例句时留空待补。</p><div class="row controls"><button type="button" class="quiet" :disabled="saving||loading||!selectable.some(r=>r.reviewStatus==='pending')" @click="selectPage('pending')">选择本页待审核</button><button type="button" class="quiet" :disabled="saving||loading||!selectable.some(r=>r.reviewStatus==='rejected')" @click="selectPage('rejected')">选择本页已拒绝</button><button type="button" class="quiet" :disabled="saving||loading||!selected.length" @click="selected=[]">清空选择</button></div><div class="row controls"><span class="sub">已选 {{chosen.length}} 条</span><button type="button" :disabled="saving||loading||!canAccept" @click="submitReview('accept')">确认加入词族</button><button type="button" class="quiet" :disabled="saving||loading||!canReject" @click="submitReview('reject')">拒绝候选</button><button type="button" class="quiet" :disabled="saving||loading||!canReopen" @click="submitReview('reopen')">恢复候选</button></div><p v-if="saving" role="status" class="sub">正在保存审核记录…</p></div><p class="sub">{{report.filtered}} 条匹配关系</p>
  <p v-if="!report.rows.length&&!loading" class="sub">暂无符合筛选条件的关系。</p>
  <article v-for="row in report.rows" :key="rowKey(row)" class="pair"><input v-if="row.reviewStatus==='pending'||row.reviewStatus==='rejected'" type="checkbox" :aria-label="'选择 '+row.base+' → '+row.derived" :checked="selected.includes(rowKey(row))" :disabled="saving||loading" @change="toggleRow(row,($event.target as HTMLInputElement).checked)"><div><strong lang="en">{{row.base}} → {{row.derived}}</strong><p class="sub">{{labels[row.source]}} · {{report.summaries.find(s=>s.lessonId===row.lessonId)?.affix}}</p><p v-if="row.baseWord">{{row.baseWord.part||'词性待补'}} · {{row.baseWord.meaning||'释义待补'}} · {{mastery[row.baseWord.mastery]||row.baseWord.mastery}}</p><p v-else class="sub">词基未收录</p><p>{{row.word.part||'词性待补'}} · {{row.word.meaning||'释义待补'}} · {{mastery[row.word.mastery]||row.word.mastery}}</p><p v-if="row.reviewStatus==='accepted'" class="sub">已确认 · {{row.base}} 词族</p><p v-else-if="row.reviewStatus==='rejected'" class="sub">已拒绝</p><p v-else-if="row.reviewStatus==='pending'" class="sub">{{row.reviewBlocker||'可确认，仍需核对语义'}}</p></div><button type="button" class="quiet" :disabled="loading||saving" @click="lesson=row.lessonId">查看规律</button></article>
  <div class="row controls"><button type="button" class="quiet" :disabled="loading||saving||page<=1" @click="page--">上一页</button><span>{{page}} / {{pages}}</span><button type="button" class="quiet" :disabled="loading||saving||page>=pages" @click="page++">下一页</button></div>
 </template>
 <p class="sub">分析读取现有资料和练习记录；主动确认才写入词族与审核记录，保留个人词条、星级及词库成员。匹配数量是可供核对的关系数，非掌握率或考试频率。</p>
</section>
</template>
<style scoped>
.analysis{min-width:0}.controls{flex-wrap:wrap;align-items:center;gap:8px;margin:8px 0}.controls select{max-width:100%}.metrics,.rule-grid{display:grid;grid-template-columns:repeat(auto-fit,minmax(145px,1fr));gap:8px;margin:12px 0}.metrics article,.rule-detail{border:1px solid #8884;border-radius:8px;padding:12px;display:grid;gap:4px}.metrics strong{font-size:1.25rem}.rule-grid button{white-space:normal;display:grid;text-align:left;gap:4px}.rule-grid button[aria-pressed=true]{outline:2px solid currentColor;outline-offset:-2px}.pair{display:flex;align-items:flex-start;justify-content:space-between;gap:12px;padding:10px 0;border-top:1px solid #8884;overflow-wrap:anywhere}.pair>div{min-width:0;flex:1}.pair p{margin:5px 0}.error{color:#b42318}
</style>
