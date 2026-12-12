<script setup lang="ts">
import LoadingSkeleton from '../../../components/LoadingSkeleton.vue';
import {computed,onMounted,ref,watch} from 'vue';
import type {StudioTab} from '../model/content-studio';
type Level='A1'|'A2'|'B1'|'B2'|'C1'|'C2';
type Column=Level|'unknown';
type MatrixRow={id:string;label:string;unit:string;source:string;evidence:string;status:'ok'|'unavailable';counts:Record<Column,number>|null};
type Report={generatedAt:string;levels:Level[];rows:MatrixRow[];notice:string};
const props=defineProps<{disabled:boolean;target:{rowId:string;level:string}|null}>();
const emit=defineEmits<{navigate:[tab:StudioTab]}>();
const columns:Column[]=['A1','A2','B1','B2','C1','C2','unknown'];
const report=ref<Report|null>(null),busy=ref(false),error=ref(''),q=ref(''),focus=ref<{rowId:string;level:Column}|null>(null),filter=ref<'all'|'unknown'|'gaps'>('all');
const locked=computed(()=>props.disabled||busy.value);
const filtered=computed(()=>report.value?.rows.filter(r=>[r.label,r.source,r.evidence].join(' ').toLowerCase().includes(q.value.trim().toLowerCase())&&(filter.value==='all'||filter.value==='unknown'&&!!r.counts?.unknown||filter.value==='gaps'&&!!r.counts&&columns.slice(0,6).some(c=>r.counts![c]===0)))??[]);
const selected=computed(()=>report.value?.rows.find(r=>r.id===focus.value?.rowId));
const sum=(r:MatrixRow)=>r.counts?Object.values(r.counts).reduce((a,b)=>a+b,0):0;
const graded=(r:MatrixRow)=>r.counts?sum(r)-r.counts.unknown:0;
function cellStyle(r:MatrixRow,c:Column){const n=r.counts?.[c]??0,max=Math.max(1,...columns.slice(0,6).map(k=>r.counts?.[k]??0));return n>0&&c!=='unknown'?{backgroundColor:'rgba(82,104,216,'+(0.08+0.25*n/max)+')'}:{}}
async function refresh(){if(locked.value)return;busy.value=true;error.value='';try{const r=await fetch('/api/cms/story/coverage',{headers:{'X-Lingo-Local-Studio':'1'}}),data=await r.json();if(!r.ok)throw Error(Array.isArray(data.message)?data.message.join('；'):data.message||'等级矩阵读取失败');report.value=data}catch(e){error.value=e instanceof Error?e.message:'读取失败'}finally{busy.value=false}}
function applyTarget(){if(props.target&&columns.includes(props.target.level as Column)){filter.value='all';q.value='';focus.value={rowId:props.target.rowId,level:props.target.level as Column}}}
watch(()=>props.target,applyTarget,{immediate:true});
onMounted(()=>void refresh());
function choose(row:MatrixRow,column:Column){focus.value={rowId:row.id,level:column}}
function openRow(row:MatrixRow){emit('navigate',['profile','reviewed-senses','other-senses'].includes(row.id)?'dictionary':['personal-senses','examples','collocations'].includes(row.id)?'banks':['stories','listening','roles','expression'].includes(row.id)?'edit':row.id==='reading-documents'?'quality':'training')}
</script>
<template>
<section class="panel coverage-matrix">
 <div class="section-title"><div><h2>CEFR 内容覆盖</h2><p class="sub">A1–C2 供给数量与等级标注情况，按资源独立统计。</p></div><button type="button" class="quiet" :disabled="locked" @click="refresh">刷新统计</button></div>
 <p v-if="error" class="studio-feedback studio-feedback-error" role="alert">{{error}}</p><LoadingSkeleton v-if="busy&&!report" layout="list" :rows="5" label="正在读取课程及数据库统计" /><LoadingSkeleton v-else-if="busy" layout="lines" :rows="1" label="正在刷新统计，保留上次结果"/>
 <template v-if="report">
  <p class="sub">{{new Date(report.generatedAt).toLocaleString()}} · {{report.rows.filter(r=>r.status==='ok').length}} / {{report.rows.length}} 类资源统计成功</p>
  <div class="row studio-filterbar"><input v-model="q" placeholder="搜索资源或统计口径" aria-label="搜索矩阵"><select v-model="filter" aria-label="覆盖筛选"><option value="all">全部资源</option><option value="unknown">有未标级资源</option><option value="gaps">有零标注等级</option></select><button type="button" class="quiet" :disabled="locked" @click="emit('navigate','production')">进入生产计划</button></div>
  <p class="sub">颜色深浅仅比较同一行的已标级数量。0 表示该等级暂无记录；— 表示统计失败。未知来源单列。</p>
  <div class="matrix-scroll"><table><thead><tr><th scope="col">资源 / 单位</th><th v-for="c in columns" :key="c" scope="col">{{c==='unknown'?'未标级':c}}</th><th scope="col">标级占比</th></tr></thead><tbody><tr v-for="r in filtered" :key="r.id"><th scope="row">{{r.label}} <small>{{r.unit}}</small></th><td v-for="c in columns" :key="c"><button type="button" class="cell" :style="cellStyle(r,c)" :class="{selected:focus?.rowId===r.id&&focus.level===c}" :aria-label="r.label+' '+c+' '+(r.counts?.[c]??'未知')" @click="choose(r,c)">{{r.counts?r.counts[c].toLocaleString():'—'}}</button></td><td>{{r.counts&&sum(r)?(100*graded(r)/sum(r)).toFixed(1)+'%':'—'}}</td></tr></tbody></table></div>
  <p v-if="!filtered.length" class="sub">当前筛选无结果。</p>
  <section v-if="selected&&focus" class="cell-detail"><h3>{{selected.label}} · {{focus.level==='unknown'?'未标级':focus.level}}</h3><p>{{selected.counts?selected.counts[focus.level].toLocaleString()+' '+selected.unit:'统计失败，数量未知'}}</p><p class="sub">来源：{{selected.source}}</p><p>{{selected.evidence}}</p><div class="row"><button type="button" class="quiet" :disabled="locked" @click="openRow(selected)">资源管理入口</button><button type="button" class="quiet" :disabled="locked" @click="emit('navigate','production')">查看生产建议</button></div></section>
  <details><summary>统计口径及限制</summary><p>{{report.notice}}</p><p v-for="r in report.rows" :key="r.id" class="sub"><strong>{{r.label}}：</strong>{{r.evidence}}</p></details>
 </template>
</section>
</template>
<style scoped>
.coverage-matrix{min-width:0}.coverage-matrix .row{flex-wrap:wrap;gap:8px}.coverage-matrix input{flex:1;min-width:150px}.matrix-scroll{overflow:auto;margin:14px 0}.matrix-scroll table{border-collapse:collapse;width:100%;font-size:13px;min-width:740px}.matrix-scroll th,.matrix-scroll td{padding:4px;border-bottom:1px solid #8883;text-align:center}.matrix-scroll th:first-child{text-align:left;min-width:145px}.matrix-scroll th small{display:block;font-weight:400;color:inherit;opacity:.65}.cell{width:100%;min-height:34px;white-space:nowrap;color:inherit;background:transparent;border:1px solid transparent;border-radius:5px;font-size:12px;padding:6px 3px}.cell.selected{border-color:#5268d8;outline:1px solid #5268d8}.cell-detail{border:1px solid #8884;padding:12px;border-radius:8px;margin-bottom:12px}.cell-detail h3{margin-top:0}
</style>
