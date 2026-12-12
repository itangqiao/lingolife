<script setup lang="ts">
import LoadingSkeleton from '../../../components/LoadingSkeleton.vue';
import StudioPagination from '../catalog/components/StudioPagination.vue';
import {computed,ref,watch} from 'vue';
import {rowPriority,priorityOrder,type AuditReport,type AuditRow,type Domain,type Priority} from '../model/studio-quality-types';
import type {StudioTab} from '../model/content-studio';
const props=defineProps<{report:AuditReport|null;busy:boolean}>();
const emit=defineEmits<{open:[row:AuditRow];navigate:[tab:StudioTab]}>();
const labels:Record<Domain,string>={words:'词条完整性',senses:'个人义项',examples:'辅助例句',collocations:'搭配',cefr:'CEFR 义项依据',stories:'故事与听力',reading:'阅读文档',training:'训练题库',media:'媒体引用'};
const priorities:Record<Priority,string>={P1:'结构异常',P2:'人工核对',P3:'资料缺口'};
const domain=ref<Domain|''>(''),priority=ref<Priority|''>(''),query=ref(''),page=ref(1);
const groups=computed(()=>props.report?.groups??[]);
const rows=computed(()=>groups.value.flatMap(g=>g.rows.map(row=>({domain:g.domain,row,priority:rowPriority(row)}))).sort((a,b)=>priorityOrder[a.priority]-priorityOrder[b.priority]||a.row.title.localeCompare(b.row.title)||a.domain.localeCompare(b.domain)||a.row.id.localeCompare(b.row.id)));
const filtered=computed(()=>rows.value.filter(x=>(!domain.value||x.domain===domain.value)&&(!priority.value||x.priority===priority.value)&&[x.row.title,x.row.level||'',...x.row.issues.map(i=>i.detail)].join(' ').toLowerCase().includes(query.value.trim().toLowerCase())));
const pages=computed(()=>Math.max(1,Math.ceil(filtered.value.length/30)));
const visible=computed(()=>filtered.value.slice((page.value-1)*30,page.value*30));
watch([domain,priority,query,()=>props.report],()=>page.value=1);
watch(pages,p=>page.value=Math.min(page.value,p));
function exportQueue(){
 if(!props.report||props.busy)return;
 const content={format:'lingolife-quality-review-v1',scannedAt:props.report.scannedAt,filters:{domain:domain.value,priority:priority.value,query:query.value},coverage:groups.value.map(({rows,...g})=>g),items:filtered.value};
 const url=URL.createObjectURL(new Blob([JSON.stringify(content,null,2)],{type:'application/json'})),a=document.createElement('a');
 a.href=url;a.download='lingolife-quality-review.json';document.body.appendChild(a);try{a.click()}finally{a.remove();window.setTimeout(()=>URL.revokeObjectURL(url),1000)}
}
</script>
<template>
<section class="unified-quality">
 <LoadingSkeleton v-if="!report&&busy" layout="list" label="正在扫描各模块" /><p v-else-if="!report" class="sub">暂无统一检查报告，请重新扫描。</p>
 <template v-else>
  <p class="sub">扫描时间：{{new Date(report.scannedAt).toLocaleString()}} · {{groups.filter(g=>g.status==='ok').length}} / {{groups.length}} 个模块成功</p>
  <div class="quality-modules"><button v-for="g in groups" :key="g.domain" type="button" class="quiet module" :class="{selected:domain===g.domain}" :aria-pressed="domain===g.domain" @click="domain=domain===g.domain?'':g.domain"><strong>{{labels[g.domain]}}</strong><span v-if="g.status==='ok'">{{g.flagged}} / {{g.checked}} 项待处理</span><span v-else>扫描失败 · 未知</span><small>{{g.limited?'扫描受限 · ':''}}{{g.returned<g.flagged?'队列已截断':''}}</small></button></div>
  <details class="coverage"><summary>检查范围与限制</summary><p v-for="g in groups" :key="g.domain"><strong>{{labels[g.domain]}}：</strong>{{g.scope}}</p><p>{{report.notice}}</p></details>
  <div class="priority-summary"><button v-for="p in (['P1','P2','P3'] as const)" :key="p" type="button" class="quiet" :class="{selected:priority===p}" @click="priority=priority===p?'':p">{{p}} · {{priorities[p]}} · {{rows.filter(r=>r.priority===p).length}}</button></div>
  <div class="row studio-filterbar"><input v-model="query" aria-label="筛选审核任务" placeholder="搜索词汇、标题、问题"><select v-model="domain" aria-label="资源类型"><option value="">全部模块</option><option v-for="g in groups" :key="g.domain" :value="g.domain">{{labels[g.domain]}}</option></select><select v-model="priority" aria-label="优先级"><option value="">全部优先级</option><option v-for="(label,p) in priorities" :key="p" :value="p">{{p}} · {{label}}</option></select><button class="quiet" type="button" :disabled="busy||!filtered.length" @click="exportQueue">导出审核队列</button></div>
  <p class="sub">当前队列 {{filtered.length}} 项 · 优先级按该资源最高问题等级计算；截断范围见上方。</p>
  <div class="row"><button type="button" class="quiet" :disabled="busy" @click="emit('navigate','batch')">批量操作中心</button><button type="button" class="quiet" :disabled="busy" @click="emit('navigate','banks')">词库资料补全</button></div>
  <p v-if="!visible.length" class="sub">当前筛选范围没有可展示问题。</p>
  <article v-for="x in visible" :key="x.domain+':'+x.row.id" class="audit-task"><div class="task-content"><span class="sub">{{x.priority}} · {{priorities[x.priority]}} · {{labels[x.domain]}}<template v-if="x.row.level"> · {{x.row.level}}</template></span><strong>{{x.row.title}}</strong><p v-for="(i,index) in x.row.issues" :key="index">{{i.detail}}</p></div><div class="row"><RouterLink v-if="x.row.target.type==='word'&&!busy" :to="{name:'words',query:{q:x.row.target.extra}}">查找关联词条</RouterLink><RouterLink v-else-if="x.row.target.type==='reading'&&!busy" :to="{name:'reading'}">阅读目录</RouterLink><button v-else-if="x.row.target.type!=='word'&&x.row.target.type!=='reading'" type="button" class="quiet" :disabled="busy" @click="emit('open',x.row)">进入审核</button></div></article>
  <StudioPagination :page="page" :pages="pages" :total="filtered.length" :disabled="busy" @change="page=$event"/>
 </template>
</section>
</template>
<style scoped>
.unified-quality{min-width:0}.quality-modules{display:grid;grid-template-columns:repeat(auto-fit,minmax(150px,1fr));gap:8px;margin:14px 0}.module.quiet{display:grid;gap:5px;text-align:left;padding:12px;white-space:normal}.module span,.module small{font-weight:400;font-size:12px}.unified-quality .selected{border-color:#5268d8;background:#5268d815;color:#4056bd}.coverage{border:1px solid #8884;padding:10px;border-radius:8px;margin:12px 0}.coverage p{font-size:12px;margin:8px 0}.priority-summary{display:flex;flex-wrap:wrap;gap:8px;margin:14px 0}.unified-quality .row{flex-wrap:wrap;gap:8px}.unified-quality input{min-width:140px;flex:1}.audit-task{display:flex;align-items:flex-start;justify-content:space-between;gap:12px;border-top:1px solid #8884;padding:12px 0;overflow-wrap:anywhere}.task-content{display:grid;gap:5px;min-width:0;flex:1}.task-content p{margin:0;font-size:13px}@media(max-width:650px){.audit-task{flex-direction:column}}
</style>
