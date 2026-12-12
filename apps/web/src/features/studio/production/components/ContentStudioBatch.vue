<script setup lang="ts">
import StudioPagination from '../../catalog/components/StudioPagination.vue';
import {computed,onMounted,ref,watch} from 'vue';
import CurationHistory from '../../../curation/components/CurationHistory.vue';
import type {StudioTab} from '../../model/content-studio';
const props=defineProps<{disabled:boolean}>();
const emit=defineEmits<{busy:[value:boolean];navigate:[tab:StudioTab];saved:[];'vocabulary-saved':[]}>();
type Chapter={id:string;title:string;level:string;revisionId:string;issues:{kind:string;detail:string}[]};
type Pick={chapterId:string;revisionId:string};
type Row=Pick&{title:string;level:string;version:number|null;changes:{position:number;text:string;meaning:string;senseId:string}[];reason:string};
type Plan={rows:Row[];token:string;eligible:number};
type Execution={chapterId:string;revisionId:string;changed:unknown[];action:string};
type Batch={id:string;createdAt:string;plan:Row[];results:Execution[]};
const chapters=ref<Chapter[]>([]),selected=ref<string[]>([]),query=ref(''),level=ref(''),plan=ref<Plan|null>(null),confirmed=ref(false),history=ref<Batch[]>([]),page=ref(1),total=ref(0),busy=ref(false),undoBusy=ref(false),error=ref(''),notice=ref(''),loaded=ref(false),curationRevision=ref(0),opened=ref<string|null>(null);
const locked=computed(()=>props.disabled||busy.value||undoBusy.value);
watch([busy,undoBusy],()=>emit('busy',busy.value||undoBusy.value),{flush:'sync'});
const candidates=computed(()=>chapters.value.filter(c=>c.issues.some(i=>i.kind==='review-without-prior')));
const visible=computed(()=>candidates.value.filter(c=>(!level.value||c.level===level.value)&&[c.id,c.title,...c.issues.filter(i=>i.kind==='review-without-prior').map(i=>i.detail)].join(' ').toLowerCase().includes(query.value.trim().toLowerCase())));
const items=computed(()=>candidates.value.filter(c=>selected.value.includes(c.id)).map(c=>({chapterId:c.id,revisionId:c.revisionId})));
watch(selected,()=>{plan.value=null;confirmed.value=false},{deep:true,flush:'sync'});
async function request<T>(path:string,body?:unknown):Promise<T>{
 const r=await fetch('/api/cms/story'+path,{method:body===undefined?'GET':'POST',headers:{'Content-Type':'application/json','X-Lingo-Local-Studio':'1'},...(body===undefined?{}:{body:JSON.stringify(body)})});
 const data=await r.json().catch(()=>null);if(!r.ok)throw Error(Array.isArray(data?.message)?data.message.join('；'):data?.message||'批量操作失败');return data;
}
async function run(fn:()=>Promise<void>){
 if(locked.value)return;busy.value=true;error.value='';notice.value='';
 try{await fn()}catch(e){error.value=e instanceof Error?e.message:'操作失败'}finally{busy.value=false}
}
async function loadHistory(){const data=await request<{total:number;items:Batch[]}>('/batch/repair/history?page='+page.value);history.value=data.items;total.value=data.total}
async function load(){const quality=await request<{chapters:Chapter[]}>('/quality');chapters.value=quality.chapters;selected.value=[];plan.value=null;confirmed.value=false;loaded.value=true;await loadHistory()}
onMounted(()=>void run(load));
function selectVisible(){const set=new Set(selected.value);for(const c of visible.value){if(set.size>=20)break;set.add(c.id)}selected.value=[...set]}
function toggle(id:string,value:boolean){if(locked.value)return;if(value&&selected.value.length<20)selected.value=[...selected.value,id];else if(!value)selected.value=selected.value.filter(x=>x!==id)}
function preview(){if(!items.value.length)return;void run(async()=>{plan.value=null;confirmed.value=false;plan.value=await request<Plan>('/batch/repair/preview',{items:items.value})})}
function execute(){
 if(!plan.value?.eligible||!confirmed.value||!window.confirm('发布 '+plan.value.eligible+' 个章节的新版本？仅修正已预览的复现标签。'))return;
 const token=plan.value.token,picks=items.value;
 void run(async()=>{const result=await request<{id:string;results:Execution[];unchanged:boolean}>('/batch/repair/execute',{items:picks,token,confirmed:true});notice.value='批次 '+result.id+' · '+result.results.length+' 个章节已发布新版本';plan.value=null;confirmed.value=false;selected.value=[];emit('saved');try{await load()}catch(e){error.value='批次已执行，刷新失败：'+(e as Error).message}});
}
function move(delta:number){if(page.value+delta<1||delta>0&&page.value*20>=total.value)return;void run(async()=>{const prior=page.value;page.value+=delta;try{await loadHistory()}catch(e){page.value=prior;throw e}})}
function curationSaved(){curationRevision.value++;emit('vocabulary-saved')}
</script>
<template>
<section class="panel batch-studio">
 <div class="section-title"><div><h2>批量操作中心</h2><p class="sub">统一操作入口、预检、版本保护和历史记录。</p></div><button class="quiet" type="button" :disabled="locked" @click="run(load)">刷新</button></div>
 <div class="batch-links"><button class="quiet" type="button" :disabled="locked" @click="emit('navigate','cards')"><strong>批量建卡与资料补全</strong><span>候选多选、词典匹配、质量预检及保存</span></button><button class="quiet" type="button" :disabled="locked" @click="emit('navigate','banks')"><strong>词库字段缺口</strong><span>按词库查看词性、释义、音标和例句缺口</span></button></div>
 <CurationHistory :bank-id="''" :revision="curationRevision" :disabled="disabled||busy" standalone @busy="undoBusy=$event" @archived="curationSaved"/>
 <h3>批量修复故事复现标签</h3><p class="sub">选择审核发现的问题章节。服务端会核对历史已发布版本中的相同义项，保护未发布草稿；仅改变确实缺少复现依据的标签。</p>
 <p v-if="error" class="studio-feedback studio-feedback-error" role="alert">{{error}}</p><p v-if="notice" class="studio-feedback studio-feedback-success" role="status">{{notice}}</p>
 <div class="row studio-filterbar"><input v-model="query" placeholder="章节、问题词汇" aria-label="筛选问题章节" :disabled="locked"><select v-model="level" aria-label="章节等级" :disabled="locked"><option value="">全部等级</option><option v-for="l in ['A2','B1','B2']" :key="l">{{l}}</option></select></div>
 <div class="row studio-selectionbar"><button type="button" class="quiet" :disabled="locked||selected.length>=20" @click="selectVisible">选择当前筛选（最多 20）</button><button class="quiet" type="button" :disabled="locked" @click="selected=[]">清空</button><span class="sub">已选 {{selected.length}} / 20 · {{visible.length}} 个候选</span></div>
 <p v-if="loaded&&!visible.length" class="sub">当前范围没有匹配的问题章节。</p>
 <div class="batch-candidates"><label v-for="c in visible" :key="c.id" class="batch-option"><input type="checkbox" :checked="selected.includes(c.id)" :disabled="locked||!selected.includes(c.id)&&selected.length>=20" @change="toggle(c.id,($event.target as HTMLInputElement).checked)"><span><strong>{{c.title}} · {{c.level}}</strong><small>{{c.revisionId}} · {{c.issues.filter(i=>i.kind==='review-without-prior').length}} 个待核对标签</small></span></label></div>
 <button type="button" :disabled="locked||!selected.length" @click="preview">预览批量操作</button>
 <section v-if="plan" class="batch-plan"><h3>执行预览</h3><p>{{plan.eligible}} 个可修复 · {{plan.rows.length-plan.eligible}} 个跳过</p><article v-for="row in plan.rows" :key="row.chapterId"><strong>{{row.title}} · V{{row.version??'—'}}</strong><p v-if="row.reason" class="sub">{{row.reason}}</p><p v-for="change in row.changes" :key="change.position">{{change.text}} · {{change.meaning}}：复现 → 新义项</p></article><label class="batch-option"><input type="checkbox" v-model="confirmed" :disabled="locked||!plan.eligible">已核对预览，确认发布新版本并保留旧版本</label><button type="button" :disabled="locked||!confirmed||!plan.eligible" @click="execute">确认执行</button></section>
 <h3>复现修复执行记录</h3><p v-if="!history.length" class="sub">暂无已记录的批次。</p>
 <article v-for="batch in history" :key="batch.id" class="batch-history"><div class="row"><div><strong>{{new Date(batch.createdAt).toLocaleString()}}</strong><p class="sub">{{batch.results.length}} 个章节 · {{batch.results.reduce((n,r)=>n+r.changed.length,0)}} 个标签</p></div><button type="button" class="quiet" :aria-expanded="opened===batch.id" @click="opened=opened===batch.id?null:batch.id">批次详情</button></div><div v-if="opened===batch.id"><p class="sub">{{batch.id}}</p><p v-for="r in batch.results" :key="r.chapterId">{{r.revisionId}} · 修复 {{r.changed.length}} 项</p><p v-for="r in batch.plan.filter(r=>r.reason)" :key="r.chapterId" class="sub">{{r.title}} · 跳过：{{r.reason}}</p></div></article>
 <StudioPagination :page="page" :pages="Math.max(1,Math.ceil(total/20))" :total="total" :disabled="locked" @change="move($event-page)"/>
 <p class="sub">每批最多 20 个章节；原子提交，预览发生变化时拒绝执行。历史记录保留，已发布版本不被覆盖。</p>
</section>
</template>
<style scoped>
.batch-studio{min-width:0}.batch-studio .row{flex-wrap:wrap;gap:8px}.batch-links{display:grid;grid-template-columns:repeat(auto-fit,minmax(200px,1fr));gap:8px;margin:12px 0}.batch-links button{display:grid;text-align:left;gap:5px;white-space:normal;padding:12px}.batch-links span,.batch-option small{font-size:12px;font-weight:400;opacity:.8;display:block}.batch-candidates{max-height:340px;overflow:auto;margin:12px 0}.batch-option{display:flex!important;align-items:center;gap:8px;padding:8px;border-bottom:1px solid #8883}.batch-option input{width:auto!important;flex:none}.batch-plan{border:1px solid #8884;border-radius:8px;padding:12px;margin:12px 0}.batch-plan article,.batch-history{border-top:1px solid #8884;padding:8px 0;overflow-wrap:anywhere}.batch-plan article p{margin:4px 0}
</style>
