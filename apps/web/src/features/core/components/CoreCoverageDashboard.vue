<script setup lang="ts">
import { computed,onMounted,onUnmounted,ref,watch } from 'vue';
import type { StoryLevel } from '../../story/model/story-dashboard';
type Status='missing'|'transfer-gap'|'relation-gap'|'built';
type Entry={headword:string;sourceIds:string[];levels:string[];status:Status;personalMeaning:boolean;senses:number;expressions:number;readings:{id:string;title:string;level:string}[];transfer:number;relations:number;relationExpressions:number;relationMissing:{id:string;phrase:string;level:string;unitId:string}[];relationAssessed:number;relationMissed:number;assessed:number;missed:number;transferAssessed:number;transferMissed:number;lookedUp:number;understood:number;sourceCount:number};
type Report={target:{status:'missing'|'inconsistent'|'ready';name:string;referenceTotal:number;actualTotal:number|null;sources:{id:string;title:string;expected:number;actual:number|null;ready:boolean}[]};inventory:{headwords:number;senses:number;expressions:number;transfer:number;relations:number};summary:{total:number|null;covered:number|null;coveragePercent:number|null;missing:number|null;authoredOutsideTarget:number|null;personalDefined:number;transferComplete:number;relationCovered:number;relationComplete:number;assessed:number};rows:Entry[];notice:string};
const props=defineProps<{level:StoryLevel}>();
const emit=defineEmits<{open:[unitId:string]}>();
const report=ref<Report|null>(null),busy=ref(false),error=ref(''),search=ref(''),filter=ref('all'),source=ref('all'),levelFilter=ref('all'),page=ref(1);
const statusLabels:Record<Status,string>={missing:'待建设课程','transfer-gap':'待补迁移题','relation-gap':'待补关联辨析',built:'各表达均有迁移与关联'};
const sources:Record<string,string>={'liu-2025':'刘晓艳 2025','tang-2025':'词汇的逻辑 2025','red-2025':'红宝书 2025','ielts-core':'7天雅思高频','ielts-reading':'雅思阅读考点词真经','ielts-duck':'鸭圈雅思核心词'};
const rows=computed(()=>(report.value?.rows||[]).filter(w=>w.headword.includes(search.value.trim().toLowerCase())&&(source.value==='all'||w.sourceIds.includes(source.value))&&(levelFilter.value==='all'||w.levels.includes(levelFilter.value))&&(filter.value==='all'||(filter.value==='personal-missing'?!w.personalMeaning:filter.value==='unassessed'?w.expressions>0&&w.assessed===0:filter.value==='missed'?w.missed+w.transferMissed+w.relationMissed>0:filter.value===w.status))));
const pages=computed(()=>Math.max(1,Math.ceil(rows.value.length/20)));
watch([search,filter,source,levelFilter],()=>page.value=1);watch(pages,n=>page.value=Math.min(n,page.value));
let epoch=0;
async function refresh(){
 const e=++epoch;busy.value=true;error.value='';
 try{const r=await fetch('/api/story/topics/coverage');if(!r.ok)throw Error('读取核心词覆盖率失败');const d=await r.json() as Report;if(e===epoch)report.value=d}
 catch(err){if(e===epoch){error.value=err instanceof Error?err.message:'读取失败';report.value=null}}
 finally{if(e===epoch)busy.value=false}
}
onMounted(()=>void refresh());onUnmounted(()=>epoch++);defineExpose({refresh});
</script>
<template>
<section class="coverage-panel">
<header class="coverage-head"><div><small>CORE CURRICULUM COVERAGE · A2–B2</small><h3>核心词建设看板</h3><p class="sub">从已核验的考试词表交集出发，追踪原创课程建设与真实学习记录。</p></div><button class="quiet" :disabled="busy" @click="refresh">更新统计</button></header>
<p v-if="error" role="alert" class="sub">{{error}}</p>
<template v-if="report">
<div v-if="report.target.status==='ready'" class="coverage-progress">
 <small>已建立核心课程的目标词头</small><h3>{{report.summary.covered}} / {{report.summary.total}} · {{report.summary.coveragePercent}}%</h3>
 <progress :value="report.summary.covered??0" :max="report.summary.total??1" aria-label="核心词课程建设覆盖率"></progress>
 <p class="sub">待建设 {{report.summary.missing}} 个 · 目标之外已有课程 {{report.summary.authoredOutsideTarget}} 个</p>
</div>
<div v-else class="coverage-progress"><strong>{{report.target.status==='missing'?'等待完整词库导入':'本地词库与固定快照不一致'}}</strong><p>原始快照参考目标：{{report.target.referenceTotal}} 个双侧多源词头。当前展示已建设课程，覆盖率待确认。</p><p v-if="report.target.actualTotal!==null" class="sub">本地目标词库：{{report.target.actualTotal}} 词</p><p class="sub">请用项目 exam:import 命令导入六个已核验的原始 TXT 文件。</p></div>
<details><summary>来源库核对 · {{report.target.sources.filter(s=>s.ready).length}} / {{report.target.sources.length}}</summary><div v-for="s in report.target.sources" :key="s.id" class="coverage-source"><span>{{s.title}}</span><small>{{s.actual===null?'未导入':s.actual+' / '+s.expected+' 词'}} · {{s.ready?'数量相符':'待核对'}}</small></div></details>
<div class="coverage-grid"><div v-for="stat in [{label:'已编写词头',value:report.inventory.headwords},{label:'独立义项',value:report.inventory.senses},{label:'核心表达',value:report.inventory.expressions},{label:'迁移题',value:report.inventory.transfer},{label:'关联题',value:report.inventory.relations},{label:'已有个人释义的词头',value:report.summary.personalDefined},{label:'已提交课程题的词头',value:report.summary.assessed},{label:'各表达均有双场景迁移',value:report.summary.transferComplete},{label:'各表达均有关系辨析',value:report.summary.relationComplete}]" :key="stat.label"><small>{{stat.label}}</small><strong>{{stat.value}}</strong></div></div>
<div class="coverage-filters">
<input v-model="search" placeholder="查找核心词头" aria-label="查找核心词头">
<select v-model="filter" aria-label="内容建设与学习状态"><option value="all">全部状态</option><option v-for="(label,key) in statusLabels" :key="key" :value="key">{{label}}</option><option value="personal-missing">个人词卡待补释义</option><option value="unassessed">有课程待首次练习</option><option value="missed">最近有错题</option></select>
<select v-model="source" aria-label="词表来源"><option value="all">全部来源</option><option v-for="(label,key) in sources" :key="key" :value="key">{{label}}</option></select>
<select v-model="levelFilter" aria-label="课程等级"><option value="all">全部课程等级</option><option v-for="l in ['A2','B1','B2']" :key="l" :value="l">{{l}}</option></select>
</div>
<p class="sub">匹配 {{rows.length}} 个词头 · 优先展示建设缺口，再按来源数量排序。</p>
<details v-for="w in rows.slice((page-1)*20,page*20)" :key="w.headword" class="coverage-word">
<summary><strong lang="en">{{w.headword}}</strong><span class="sub"> · {{statusLabels[w.status]}} · {{w.sourceCount}} 个来源 · {{w.levels.join('/')||'课程等级待编写'}}</span></summary>
<div class="coverage-tags"><span>雅思</span><span>考研</span><span v-for="id in w.sourceIds" :key="id">{{sources[id]||id}}</span></div>
<p>{{w.senses}} 个义项 · {{w.expressions}} 个表达 · {{w.transfer}} 道迁移题 · {{w.relations}} 道关联题 · {{w.relationExpressions}} / {{w.expressions}} 项表达有关联覆盖</p><p v-if="w.relationMissing.length" class="sub">待补关联：{{w.relationMissing.map(e=>e.phrase+' ('+e.level+')').join('、')}}</p><p class="sub">已练关联 {{w.relationAssessed}}，最近答错 {{w.relationMissed}}</p>
<p class="sub">个人词卡：{{w.personalMeaning?'已有释义':'待补释义或未录入'}}；已练表达 {{w.assessed}}，最近答错 {{w.missed}}；已练迁移 {{w.transferAssessed}}，最近答错 {{w.transferMissed}}；查词 {{w.lookedUp}}，自评理解 {{w.understood}}。</p>
<div v-for="lesson in w.readings" :key="lesson.id" class="coverage-source"><span>{{lesson.level}} · {{lesson.title}}</span><button v-if="lesson.level===level" class="quiet" @click="emit('open',lesson.id)">进入课程</button><small v-else>切换至 {{lesson.level}} 查看</small></div>
</details>
<p v-if="!rows.length" class="sub">当前筛选范围没有匹配词头。</p>
<div v-if="pages>1" class="coverage-head"><button class="quiet" :disabled="page===1" @click="page--">上一页</button><small>{{page}} / {{pages}}</small><button class="quiet" :disabled="page===pages" @click="page++">下一页</button></div>
<p class="sub">{{report.notice}}</p>
</template><p v-else-if="busy" class="sub">核对本地词库与学习记录…</p>
</section>
</template>
<style scoped>
.coverage-panel{border:1px solid #aebacf66;border-radius:12px;padding:16px;margin:16px 0}.coverage-head,.coverage-source,.coverage-filters{display:flex;align-items:center;justify-content:space-between;gap:8px;flex-wrap:wrap}.coverage-progress{padding:12px;border:1px solid #aebacf66;border-radius:8px;margin:12px 0}.coverage-progress progress{width:100%;height:12px}.coverage-grid{display:grid;grid-template-columns:repeat(auto-fit,minmax(130px,1fr));gap:8px;margin:12px 0}.coverage-grid div{border:1px solid #aebacf66;border-radius:8px;padding:10px}.coverage-grid strong{display:block;font-size:20px;margin-top:5px}.coverage-source{padding:8px 0;border-bottom:1px solid #aebacf44}.coverage-word{padding:10px 0;border-top:1px solid #aebacf44;overflow-wrap:anywhere}.coverage-word summary{cursor:pointer}.coverage-tags{display:flex;gap:5px;flex-wrap:wrap;margin-top:8px}.coverage-tags span{border:1px solid #aebacf88;border-radius:4px;padding:2px 5px;font-size:11px}.coverage-filters input{min-width:130px;flex:1}
</style>
