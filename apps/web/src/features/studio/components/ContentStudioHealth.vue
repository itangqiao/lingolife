<script setup lang="ts">
import LoadingSkeleton from '../../../components/LoadingSkeleton.vue';
import StudioPagination from '../catalog/components/StudioPagination.vue';
import {computed,onMounted,ref,watch} from 'vue';
import StudioGovernance from './StudioGovernance.vue';
import type {StudioTab} from '../model/content-studio';
import type {HealthCategory,HealthTarget,HealthOverview,HealthDetail} from '../model/studio-health-types';
const props=defineProps<{disabled:boolean}>();
const emit=defineEmits<{open:[target:HealthTarget];navigate:[tab:StudioTab];busy:[value:boolean];saved:[]}>();
const categories:Record<HealthCategory,string>={reference:'引用核对',coverage:'关联缺口',duplicate:'重复线索',history:'历史资源',usage:'使用线索'};
const overview=ref<HealthOverview|null>(null),detail=ref<HealthDetail|null>(null),busy=ref(false),error=ref(''),selected=ref(''),category=ref<HealthCategory|''>(''),showZero=ref(false);
const governanceBusy=ref(false),mode=ref<'check'|'history'>('check'),chosen=ref<string[]>([]);
const locked=computed(()=>props.disabled||busy.value||governanceBusy.value);
watch(governanceBusy,v=>emit('busy',v),{flush:'sync'});
const action=computed(()=>selected.value==='unassigned-word'?'assign-bank':selected.value==='old-unpublished'?'archive-history':selected.value==='archived-history'?'restore-history':null);
watch(selected,()=>chosen.value=[],{flush:'sync'});
function toggle(id:string,value:boolean){if(value&&chosen.value.length<20&&!chosen.value.includes(id))chosen.value=[...chosen.value,id];else if(!value)chosen.value=chosen.value.filter(x=>x!==id)}
function saved(){chosen.value=[];emit('saved');void run(async()=>{overview.value=await request<HealthOverview>('');if(selected.value)await loadDetail(selected.value)})}
const rules=computed(()=>overview.value?.rules.filter(r=>(!category.value||r.category===category.value)&&(showZero.value||r.total===null||r.total>0||r.id===selected.value))??[]);
const pageCount=computed(()=>Math.max(1,Math.ceil((detail.value?.total??0)/(detail.value?.size??50))));
async function request<T>(path:string):Promise<T>{const r=await fetch('/api/cms/story/health'+path,{headers:{'X-Lingo-Local-Studio':'1'}}),data=await r.json();if(!r.ok)throw Error(Array.isArray(data.message)?data.message.join('；'):data.message||'健康检查失败');return data}
async function run(fn:()=>Promise<void>){if(locked.value)return;busy.value=true;error.value='';try{await fn()}catch(e){error.value=e instanceof Error?e.message:'检查失败'}finally{busy.value=false}}
async function loadDetail(id:string,page=1){const value=await request<HealthDetail>('/'+encodeURIComponent(id)+'?page='+page);detail.value=value;selected.value=id}
function refresh(){void run(async()=>{overview.value=await request<HealthOverview>('');if(selected.value){detail.value=null;await loadDetail(selected.value)}})}
function openRule(id:string){void run(async()=>{selected.value=id;detail.value=null;await loadDetail(id)})}
function move(delta:number){if(!detail.value)return;const n=detail.value.page+delta;if(n<1||n>pageCount.value)return;void run(()=>loadDetail(selected.value,n))}
function download(){if(!detail.value)return;const blob=new Blob([JSON.stringify({exportedAt:new Date().toISOString(),scope:'仅当前明细页',...detail.value},null,2)],{type:'application/json'}),url=URL.createObjectURL(blob),a=document.createElement('a');a.href=url;a.download='health-'+detail.value.rule.id+'-page-'+detail.value.page+'.json';a.click();setTimeout(()=>URL.revokeObjectURL(url),1000)}
onMounted(refresh);
</script>
<template>
<section class="panel resource-health">
 <div class="section-title"><div><h2>全库资源健康检查</h2><p class="sub">按规则全量检查数据库，定位真实关联缺口与历史语境。</p></div><button type="button" class="quiet" :disabled="locked" @click="refresh">重新检查</button></div>
 <div class="row"><button type="button" class="quiet" :disabled="locked" :aria-pressed="mode==='check'" @click="mode='check'">健康检查与治理</button><button type="button" class="quiet" :disabled="locked" :aria-pressed="mode==='history'" @click="mode='history'">治理历史</button></div>
 <StudioGovernance v-if="mode==='history'" mode="history" :disabled="disabled||busy" :action="null" :ids="[]" @busy="governanceBusy=$event" @saved="saved"/>
 <template v-else>
 <p v-if="error" class="studio-feedback studio-feedback-error" role="alert">{{error}}</p><LoadingSkeleton v-if="busy&&!overview" layout="list" :rows="5" label="正在执行全量规则查询" /><LoadingSkeleton v-else-if="busy" layout="lines" :rows="1" label="正在查询规则或详情"/>
 <template v-if="overview">
  <p class="sub">{{new Date(overview.generatedAt).toLocaleString()}} · {{overview.rules.filter(r=>r.status==='ok').length}} / {{overview.rules.length}} 项规则可用 · 规则之间可能重复命中同一资源</p>
  <div class="row studio-filterbar"><select v-model="category" aria-label="治理分类"><option value="">全部分类</option><option v-for="(label,key) in categories" :key="key" :value="key">{{label}}</option></select><label class="row"><input v-model="showZero" type="checkbox">显示零命中规则</label><button type="button" class="quiet" :disabled="locked" @click="emit('navigate','quality')">质量审核</button><button type="button" class="quiet" :disabled="locked" @click="emit('navigate','production')">生产计划</button></div>
  <div class="health-rules"><button v-for="r in rules" :key="r.id" class="quiet rule" type="button" :disabled="locked" :class="{selected:selected===r.id}" @click="openRule(r.id)"><span class="sub">{{r.priority}} · {{categories[r.category]}}</span><strong>{{r.total===null?'—':r.total.toLocaleString()}}</strong><span>{{r.label}}</span><small>{{r.status==='unavailable'?'统计失败 · 可重试':'查看全量明细'}}</small></button></div>
  <p v-if="!rules.length" class="sub">当前筛选无命中规则。</p>
  <article v-if="detail" class="health-detail">
   <div class="section-title"><div><h3>{{detail.rule.label}}</h3><p class="sub">{{detail.total.toLocaleString()}} 条命中 · 每页 {{detail.size}} 条 · 明细为本次查询快照</p></div><button type="button" class="quiet" :disabled="locked" @click="download">导出当前页 JSON</button></div>
   <p>{{detail.rule.scope}}</p><p class="sub">治理建议：{{detail.rule.action}}</p>
   <p v-if="action" class="sub">勾选待治理记录（跨页最多20条） · 已选 {{chosen.length}} 项</p>
   <article v-for="r in detail.rows" :key="r.id" class="health-row"><input v-if="action" type="checkbox" :aria-label="'选择 '+r.title" :checked="chosen.includes(r.id)" :disabled="locked||(!chosen.includes(r.id)&&chosen.length>=20)" @change="toggle(r.id,($event.target as HTMLInputElement).checked)"><div><strong>{{r.title||r.id}}</strong><p>{{r.detail}}</p><p class="sub">记录 ID：{{r.id}}</p></div><button type="button" class="quiet" :disabled="locked" @click="emit('open',r.target)">{{r.target.type==='word'?'词汇关联':r.target.type==='story'?'打开版本':r.target.type==='reading'?'阅读质检':r.target.type==='assets'?'素材目录':r.target.type==='bank'?'词库维护':'共享词典'}}</button></article>
   <StudioGovernance v-if="action" mode="repair" :action="action" :ids="chosen" :disabled="disabled||busy" @busy="governanceBusy=$event" @saved="saved"/>
   <p v-if="!detail.rows.length" class="sub">本页暂无匹配；记录可能在刷新间发生变化。</p>
   <StudioPagination :page="detail.page" :pages="pageCount" :total="detail.total" :disabled="locked" @change="move($event-detail.page)"/>
  </article>
  <details><summary>检查范围与安全原则</summary><p>{{overview.notice}}</p><p v-for="r in overview.rules" :key="r.id" class="sub"><strong>{{r.label}}：</strong>{{r.scope}}</p></details>
 </template>
 </template>
</section>
</template>
<style scoped>
.resource-health{min-width:0}.resource-health .row{flex-wrap:wrap;gap:8px}.resource-health input[type=checkbox]{width:auto;flex:none}.health-rules{display:grid;grid-template-columns:repeat(auto-fit,minmax(180px,1fr));gap:10px;margin:14px 0}.rule.quiet{display:grid;text-align:left;gap:5px;padding:12px;white-space:normal}.rule strong{font-size:22px}.rule span,.rule small{font-size:12px;font-weight:400}.rule.selected{border-color:#5268d8;background:#5268d815;color:#4056bd}.health-detail{border-top:1px solid #8884;padding:12px 0}.health-row{display:flex;justify-content:space-between;align-items:flex-start;gap:12px;border-top:1px solid #8883;padding:12px 0;overflow-wrap:anywhere}.health-row>div{min-width:0;flex:1}.health-row p{margin:5px 0;font-size:13px}@media(max-width:650px){.health-row{flex-wrap:wrap}}
</style>
