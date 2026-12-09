<script setup lang="ts">
import {computed,onMounted,onUnmounted,ref,watch} from 'vue';
import {bankLabel} from './vocabulary-tags';
type Word={id:string;text:string;normalized:string;part:string;meaning:string;mastery:string};
type Summary={lessonId:string;affix:string;kind:string;from:string;to:string;rule:string;words:number;pairs:number;explicit:number;pending:number;latest:boolean|null;passed:boolean;firstTransfer:boolean|null};
type Row={lessonId:string;base:string;derived:string;source:'course'|'transfer'|'candidate';word:Word;baseWord:Word|null};
type Report={totalWords:number;matchedWords:number;matchedPairs:number;summaries:Summary[];filtered:number;page:number;pageSize:number;rows:Row[]};
type Bank={id:string;name:string;_count:{words:number}};
const emit=defineEmits<{back:[];practice:[lessonId:string]}>();
const banks=ref<Bank[]>([]),bank=ref(''),lesson=ref(''),source=ref('all'),search=ref(''),query=ref(''),page=ref(1),report=ref<Report|null>(null),loading=ref(false),error=ref('');
const pages=computed(()=>Math.max(1,Math.ceil((report.value?.filtered||0)/(report.value?.pageSize||30))));
const summary=computed(()=>report.value?.summaries.find(s=>s.lessonId===lesson.value));
const mastery:Record<string,string>={NEW:'½ 星',PASSIVE:'1 星',LEARNING:'2 星',ACTIVE:'3 星'};
const parts:Record<string,string>={noun:'名词',verb:'动词',adjective:'形容词',adverb:'副词'};
const labels={course:'课程明确示例',transfer:'已答迁移示例',candidate:'拼写候选 · 待核对'};
let active=true,epoch=0;
async function get<T>(url:string):Promise<T>{const r=await fetch('/api/word-formation/'+url);if(!r.ok){const d=await r.json();throw Error(d.message||'读取失败')}return r.json()}
async function load(){
 const token=++epoch;loading.value=true;error.value='';
 const params=new URLSearchParams({page:String(page.value),source:source.value});if(bank.value)params.set('bankId',bank.value);if(lesson.value)params.set('lessonId',lesson.value);if(query.value)params.set('q',query.value);
 try{const data=await get<Report>('vocabulary?'+params.toString());if(!active||token!==epoch)return;report.value=data;const max=Math.max(1,Math.ceil(data.filtered/data.pageSize));if(page.value>max){page.value=max}}
 catch(e){if(active&&token===epoch){report.value=null;error.value=e instanceof Error?e.message:'读取失败'}}finally{if(active&&token===epoch)loading.value=false}
}
watch([bank,lesson,source,query],()=>{if(page.value!==1)page.value=1;else void load()});
watch(page,()=>void load());
function searchNow(){query.value=search.value.trim()}
function practiceStatus(s:Summary){return s.firstTransfer===false?'首次迁移答错':s.latest===false?'最近专项答错':!s.passed?'尚无专项正确记录':s.firstTransfer===null?'可尝试迁移':'已有首次正确迁移记录'}
onMounted(async()=>{try{const rows=await get<Bank[]>('vocabulary/banks');if(active)banks.value=rows}catch(e){if(active)error.value='词库列表暂不可用'}if(active)void load()});
onUnmounted(()=>{active=false;epoch++});
</script>
<template>
<section class="analysis" aria-label="个人词汇构词分析">
 <div class="section-title"><div><h2>个人词汇构词分析</h2><p class="sub">从目标词库发现可复习的构词规律。</p></div><button type="button" class="quiet" @click="emit('back')">返回构词法</button></div>
 <p class="sub">课程明确示例与拼写候选分别标注。候选要求词基已收录，仍可能是同形词、比较级或偶然拼写重合；请结合双方词性、释义核对。词基可来自全部个人词汇，派生词必须属于所选词库。未答首次迁移题的目标词暂不展示。</p>
 <div class="row controls"><label>目标词库<select v-model="bank"><option value="">全部个人词汇</option><option v-for="b in banks" :key="b.id" :value="b.id">{{bankLabel(b.name)}} · {{b._count.words}} 词</option></select></label><button type="button" class="quiet" :disabled="loading" @click="load">刷新</button></div>
 <p v-if="error" class="error" role="alert">{{error}}</p><p v-if="loading" class="sub" role="status">正在分析…</p>
 <template v-if="report">
  <div class="metrics"><article><small>范围词条</small><strong>{{report.totalWords}}</strong></article><article><small>匹配词条（去重）</small><strong>{{report.matchedWords}}</strong></article><article><small>候选与示例关系数</small><strong>{{report.matchedPairs}}</strong></article></div>
  <p class="sub">按首次迁移错误、最近专项错误、未获得正确记录及待学词数量推荐规律。</p>
  <div class="rule-grid"><button type="button" class="quiet" :aria-pressed="!lesson" @click="lesson=''">全部规律</button><button v-for="s in report.summaries" :key="s.lessonId" class="quiet" type="button" :aria-pressed="lesson===s.lessonId" @click="lesson=s.lessonId"><strong>{{s.affix}}</strong><small>{{s.words}} 词 · {{s.pending}} 待学</small><small>{{practiceStatus(s)}}</small></button></div>
  <article v-if="summary" class="rule-detail"><strong>{{summary.affix}} · {{parts[summary.from]}} → {{parts[summary.to]}}</strong><p>{{summary.rule}}</p><p class="sub">{{summary.explicit}} 条明确示例关系 · {{summary.pairs-summary.explicit}} 条拼写候选关系</p><button type="button" :disabled="loading" @click="emit('practice',summary.lessonId)">专项练习此规律</button></article>
  <div class="row controls"><label>关系类型<select v-model="source"><option value="all">全部</option><option value="explicit">明确示例</option><option value="candidate">拼写候选</option></select></label><form class="row controls" @submit.prevent="searchNow"><input v-model="search" maxlength="100" placeholder="搜索词基、派生词或释义" aria-label="搜索词汇"><button type="submit" class="quiet">搜索</button></form></div>
  <p class="sub">{{report.filtered}} 条匹配关系</p>
  <p v-if="!report.rows.length&&!loading" class="sub">暂无符合筛选条件的关系。</p>
  <article v-for="row in report.rows" :key="row.lessonId+':'+row.base+':'+row.derived" class="pair"><div><strong lang="en">{{row.base}} → {{row.derived}}</strong><p class="sub">{{labels[row.source]}} · {{report.summaries.find(s=>s.lessonId===row.lessonId)?.affix}}</p><p v-if="row.baseWord">{{row.baseWord.part||'词性待补'}} · {{row.baseWord.meaning||'释义待补'}} · {{mastery[row.baseWord.mastery]||row.baseWord.mastery}}</p><p v-else class="sub">词基未收录</p><p>{{row.word.part||'词性待补'}} · {{row.word.meaning||'释义待补'}} · {{mastery[row.word.mastery]||row.word.mastery}}</p></div><button type="button" class="quiet" :disabled="loading" @click="lesson=row.lessonId">查看规律</button></article>
  <div class="row controls"><button type="button" class="quiet" :disabled="loading||page<=1" @click="page--">上一页</button><span>{{page}} / {{pages}}</span><button type="button" class="quiet" :disabled="loading||page>=pages" @click="page++">下一页</button></div>
 </template>
 <p class="sub">分析只读取现有资料和练习记录，不创建词族关系、不修改星级或词库成员。匹配数量是可供核对的关系数，非掌握率或考试频率。</p>
</section>
</template>
<style scoped>
.analysis{min-width:0}.controls{flex-wrap:wrap;align-items:center;gap:8px;margin:8px 0}.controls select{max-width:100%}.metrics,.rule-grid{display:grid;grid-template-columns:repeat(auto-fit,minmax(145px,1fr));gap:8px;margin:12px 0}.metrics article,.rule-detail{border:1px solid #8884;border-radius:8px;padding:12px;display:grid;gap:4px}.metrics strong{font-size:1.25rem}.rule-grid button{white-space:normal;display:grid;text-align:left;gap:4px}.rule-grid button[aria-pressed=true]{outline:2px solid currentColor;outline-offset:-2px}.pair{display:flex;align-items:flex-start;justify-content:space-between;gap:12px;padding:10px 0;border-top:1px solid #8884;overflow-wrap:anywhere}.pair>div{min-width:0;flex:1}.pair p{margin:5px 0}.error{color:#b42318}
</style>
