<script setup lang="ts">
import StudioPagination from '../catalog/components/StudioPagination.vue';
import {computed,onMounted,ref,watch} from 'vue';
import type {StudioTab} from '../model/content-studio';
import type {UsageReport,UsageDomain,UsageRow,UsageTarget} from '../model/studio-usage-types';
const props=defineProps<{disabled:boolean;target:{id:string;domain:string}|null}>();
const emit=defineEmits<{open:[target:UsageTarget];navigate:[tab:StudioTab]}>();
const windowValue=ref<UsageReport['window']>('30'),report=ref<UsageReport|null>(null),busy=ref(false),error=ref(''),domain=ref<UsageDomain|''>(''),filter=ref<'all'|'review'|'unseen'|'used'>('all'),query=ref(''),page=ref(1);
const locked=computed(()=>props.disabled||busy.value);
const flagged=(r:UsageRow)=>r.graded>=3&&r.wrong>=2&&r.wrong/r.graded>=0.4;
const rows=computed(()=>report.value?.groups.flatMap(g=>g.rows.map(r=>({...r,domain:g.domain,label:g.label}))).filter(r=>(!domain.value||r.domain===domain.value)&&[r.title,r.level,r.id].join(' ').toLowerCase().includes(query.value.trim().toLowerCase())&&(filter.value==='all'||filter.value==='review'&&flagged(r)||filter.value==='unseen'&&r.attempts===0||filter.value==='used'&&r.attempts>0))??[]);
const pages=computed(()=>Math.max(1,Math.ceil(rows.value.length/30))),visible=computed(()=>rows.value.slice((page.value-1)*30,page.value*30));
watch([domain,filter,query],()=>page.value=1);watch(pages,n=>page.value=Math.min(page.value,n));
async function refresh(){if(locked.value)return;busy.value=true;error.value='';try{const r=await fetch('/api/cms/story/usage?'+new URLSearchParams({window:windowValue.value}),{headers:{'X-Lingo-Local-Studio':'1'}}),data=await r.json();if(!r.ok)throw Error(Array.isArray(data.message)?data.message.join('；'):data.message||'读取失败');report.value=data;page.value=1}catch(e){error.value=e instanceof Error?e.message:'读取失败'}finally{busy.value=false}}
function focus(){if(props.target){domain.value=props.target.domain as UsageDomain;query.value=props.target.id;filter.value='all';windowValue.value='30'}}
watch(()=>props.target,focus,{immediate:true});
onMounted(()=>void refresh());
const num=(n:number|null)=>n===null?'—':n.toLocaleString();
const ratio=(n:number|null,d:number|null)=>n!==null&&d!==null&&d>0?(100*n/d).toFixed(1)+'%':'—';
</script>
<template>
<section class="panel content-usage">
 <div class="section-title"><div><h2>内容价值与利用率</h2><p class="sub">依据已保存学习记录，区分资源触达与客观错误。</p></div><button type="button" class="quiet" :disabled="locked" @click="refresh">刷新</button></div>
 <div class="row studio-filterbar"><select v-model="windowValue" :disabled="locked" aria-label="统计时间范围" @change="refresh"><option value="7">最近 7 天</option><option value="30">最近 30 天</option><option value="90">最近 90 天</option><option value="all">全部记录</option></select><button type="button" class="quiet" :disabled="locked" @click="emit('navigate','production')">查看生产建议</button></div>
 <p v-if="error" class="studio-feedback studio-feedback-error" role="alert">{{error}}</p><p v-if="busy" class="studio-feedback studio-feedback-loading" role="status">正在汇总学习记录…</p>
 <template v-if="report">
  <p class="sub">{{report.window==='all'?'全部已保存记录':'最近 '+report.window+' 天'}} · {{new Date(report.generatedAt).toLocaleString()}} · 每类最多显示 100 条明细</p>
  <div class="usage-grid"><button v-for="g in report.groups" :key="g.domain" class="quiet usage-card" type="button" :class="{selected:domain===g.domain}" @click="domain=domain===g.domain?'':g.domain"><strong>{{g.label}}</strong><span v-if="g.status==='ok'">触达 {{num(g.touched)}} / {{num(g.total)}} · {{ratio(g.touched,g.total)}}</span><span v-else>统计暂不可用</span><span>记录 {{num(g.attempts)}} · 错误 {{ratio(g.wrong,g.graded)}}</span></button></div>
  <p class="sub" v-if="report.history">故事历史版本完成 {{report.history.historical}} 条 · 未绑定版本 {{report.history.unbound}} 条，独立于当前版本。</p><p v-else class="sub">历史版本统计暂不可用。</p>
  <details v-if="report.production"><summary>生产任务累计状态（全部时间）</summary><p v-for="p in report.production" :key="p.state">{{({'planned':'待处理','in-progress':'进行中','done':'已完成','deferred':'暂缓'} as Record<string,string>)[p.state]||p.state}}：{{p.total}}</p></details>
  <div class="row studio-filterbar"><input v-model="query" placeholder="搜索内容标题或 ID" aria-label="筛选内容"><select v-model="domain" aria-label="资源类型"><option value="">全部资源</option><option v-for="g in report.groups" :key="g.domain" :value="g.domain">{{g.label}}</option></select><select v-model="filter" aria-label="观察信号"><option value="all">全部记录</option><option value="review">重复错误复核</option><option value="unseen">窗口内无记录</option><option value="used">有使用记录</option></select></div>
  <p class="sub">{{rows.length}} 条展示记录 · 样本门槛：至少 3 次判分、2 次错误、错误率≥40%。</p>
  <article v-for="r in visible" :key="r.domain+':'+r.id" class="usage-row"><div><span class="sub">{{r.label}} · {{r.level||'未标级'}} · {{r.identity}}</span><strong>{{r.title}}</strong><span>记录 {{r.attempts}} · 判分 {{r.graded}} · 错误 {{r.wrong}}（{{ratio(r.wrong,r.graded)}}）</span><span class="sub">{{r.lastAt?'最近 '+new Date(r.lastAt).toLocaleString():'窗口内无记录'}}<template v-if="flagged(r)"> · 建议人工复核</template></span></div><button class="quiet" type="button" :disabled="locked" @click="emit('open',r.target)">{{r.target.type==='reading'?'等级覆盖':'管理入口'}}</button></article>
  <p v-if="!visible.length" class="sub">当前展示范围无匹配记录。</p><StudioPagination :page="page" :pages="pages" :total="rows.length" :disabled="locked" @change="page=$event"/>
  <details><summary>统计口径与限制</summary><p>{{report.notice}}</p><p v-for="g in report.groups" :key="g.domain" class="sub"><strong>{{g.label}}：</strong>{{g.scope}}{{g.limited?' · 明细或总量受限':''}}</p></details>
 </template>
</section>
</template>
<style scoped>
.content-usage{min-width:0}.content-usage .row{gap:8px;flex-wrap:wrap}.content-usage input{min-width:150px;flex:1}.usage-grid{display:grid;grid-template-columns:repeat(auto-fit,minmax(175px,1fr));gap:8px;margin:14px 0}.usage-card.quiet{display:grid;gap:5px;padding:12px;text-align:left;white-space:normal}.usage-card span{font-weight:400;font-size:12px}.usage-card.selected{border-color:#5268d8;background:#5268d815;color:#4056bd}.usage-row{border-top:1px solid #8883;padding:12px 0;display:flex;justify-content:space-between;align-items:flex-start;gap:12px;overflow-wrap:anywhere}.usage-row>div{min-width:0;flex:1;display:grid;gap:5px}.usage-row span{font-size:13px}@media(max-width:650px){.usage-row{flex-wrap:wrap}}
</style>
