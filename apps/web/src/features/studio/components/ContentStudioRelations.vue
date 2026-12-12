<script setup lang="ts">
import StudioPagination from '../catalog/components/StudioPagination.vue';
import {computed,ref,watch} from 'vue';
import type {RelationReport,Relation,RelationKind,Evidence} from '../model/studio-relations-types';
const props=defineProps<{report:RelationReport|null;busy:boolean}>();
const emit=defineEmits<{search:[q:string];open:[row:Relation]}>();
const q=ref(''),kind=ref<RelationKind|''>(''),evidence=ref<Evidence|''>(''),filter=ref(''),page=ref(1);
const labels:Record<RelationKind,string>={banks:'目标词库',senses:'个人义项',examples:'辅助例句',collocations:'搭配',dictionary:'共享义项',stories:'故事目标',media:'场景素材','reading-captures':'阅读采集','media-captures':'字幕采集',training:'训练词形',reading:'阅读词形','story-matches':'故事复现线索'};
const evidenceLabels:Record<Evidence,string>={reference:'已记录关联',historical:'历史记录 / 旧版本',surface:'词形线索'};
const rows=computed(()=>props.report?.groups.flatMap(g=>g.items)??[]);
const filtered=computed(()=>rows.value.filter(r=>(!kind.value||r.kind===kind.value)&&(!evidence.value||r.evidence===evidence.value)&&[r.title,r.detail].join(' ').toLowerCase().includes(filter.value.trim().toLowerCase())));
const pages=computed(()=>Math.max(1,Math.ceil(filtered.value.length/30)));
const visible=computed(()=>filtered.value.slice((page.value-1)*30,page.value*30));
watch([kind,evidence,filter,()=>props.report],()=>page.value=1);
watch(pages,n=>page.value=Math.min(page.value,n));
function submit(){if(!props.busy&&q.value.trim())emit('search',q.value.trim())}
</script>
<template>
<section class="panel relation-studio">
 <h2>内容资源关联</h2><p class="sub">输入完整英文词头，追踪学习资源的引用、历史语境与可能的复现机会。</p>
 <form class="row studio-filterbar" @submit.prevent="submit"><input v-model="q" aria-label="完整词头" placeholder="例如 decision 或 make a decision" maxlength="200" :disabled="busy"><button type="submit" :disabled="busy||!q.trim()">分析关联</button></form>
 <p v-if="busy" class="studio-feedback studio-feedback-loading" role="status">正在分析数据库及有限语料…</p>
 <template v-if="report">
  <p v-if="!report.word&&!report.lexeme" class="sub">{{report.notice}}</p>
  <template v-else>
   <div class="relation-root"><span class="sub">词汇资源入口</span><h3>{{report.word?.text||report.lexeme?.text}}</h3><p>{{report.word?.meaning||'共享词条'}}</p><p class="sub">个人词条 {{report.word?'已收录':'未收录'}} · {{report.linked?'已关联共享词条':report.lexeme?'共享词条可查':'无共享词条'}} · {{report.forms.join(' · ')}}</p></div>
   <div class="relation-branches"><div v-for="e in (['reference','historical','surface'] as const)" :key="e"><button type="button" class="quiet" :class="{selected:evidence===e}" :aria-pressed="evidence===e" @click="evidence=evidence===e?'':e"><strong>{{rows.filter(r=>r.evidence===e).length}}</strong><span>{{evidenceLabels[e]}}</span></button></div></div>
   <h3>关联资源</h3><div class="relation-groups"><button v-for="g in report.groups" :key="g.kind" type="button" class="quiet" :class="{selected:kind===g.kind}" :aria-pressed="kind===g.kind" @click="kind=kind===g.kind?'':g.kind"><strong>{{g.items.length}}{{g.limited?'+':''}}</strong><span>{{labels[g.kind]}}</span></button></div>
   <details><summary>扫描范围与证据限制</summary><p v-for="g in report.groups" :key="g.kind" class="sub">{{labels[g.kind]}}：{{g.scope}} · 检查 {{g.checked}} 条{{g.limited?' · 范围受限':''}}</p><p class="sub">{{report.notice}}</p></details>
   <section v-if="report.gaps.length" class="relation-notice"><h3>资料缺口与关联机会</h3><p v-for="g in report.gaps" :key="g.code">{{g.label}}</p></section>
   <section v-if="report.duplicates.length" class="relation-notice"><h3>跨义项重复例句线索</h3><p class="sub">同一例句可以适用于多个义项；这些仅供人工核对。</p><p v-for="d in report.duplicates" :key="d.examples[0].id">{{d.text}} · {{d.examples.length}} 条记录</p></section>
   <div class="row studio-filterbar"><input v-model="filter" aria-label="筛选关联" placeholder="筛选关联结果"><select v-model="kind" aria-label="关联类型"><option value="">全部资源</option><option v-for="g in report.groups" :key="g.kind" :value="g.kind">{{labels[g.kind]}}</option></select><select v-model="evidence" aria-label="关联证据"><option value="">全部证据</option><option v-for="(label,key) in evidenceLabels" :key="key" :value="key">{{label}}</option></select></div>
   <p class="sub">展示 {{filtered.length}} 条关联 · 每页 30 条</p>
   <article v-for="r in visible" :key="r.kind+':'+r.id" class="relation-row"><div><span class="sub">{{labels[r.kind]}} · {{evidenceLabels[r.evidence]}}</span><strong>{{r.title}}</strong><p>{{r.detail}}</p></div><RouterLink v-if="r.target?.type==='word'&&!busy" :to="{name:'words',query:{q:r.target.extra}}">查找词条</RouterLink><RouterLink v-else-if="r.target?.type==='reading'&&!busy" :to="{name:'reading'}">阅读目录</RouterLink><button v-else-if="r.target&&r.target.type!=='word'&&r.target.type!=='reading'" type="button" class="quiet" :disabled="busy" @click="emit('open',r)">定位资源</button></article>
   <p v-if="!visible.length" class="sub">当前范围未发现匹配记录。</p><StudioPagination :page="page" :pages="pages" :total="filtered.length" :disabled="busy" @change="page=$event"/>
  </template>
 </template>
</section>
</template>
<style scoped>
.relation-studio{min-width:0}.relation-studio .row{flex-wrap:wrap;gap:8px}.relation-studio input{flex:1;min-width:160px}.relation-root{border:1px solid #8884;border-radius:10px;padding:14px;margin:16px auto 0;max-width:600px;text-align:center;overflow-wrap:anywhere}.relation-root h3{font-size:22px;margin:4px 0}.relation-branches{display:grid;grid-template-columns:repeat(3,minmax(0,1fr));gap:10px;margin:0 0 16px}.relation-branches>div{display:grid;gap:8px}.relation-branches>div:before{content:'';height:16px;border-left:1px solid #8886;justify-self:center}.relation-branches button,.relation-groups button{display:grid;gap:4px;white-space:normal;text-align:center;padding:10px}.relation-branches strong,.relation-groups strong{font-size:20px}.relation-branches span,.relation-groups span{font-size:12px;font-weight:400}.relation-groups{display:grid;grid-template-columns:repeat(auto-fit,minmax(110px,1fr));gap:8px;margin:12px 0}.relation-studio .selected{border-color:#5268d8;background:#5268d815;color:#4056bd}.relation-notice{border:1px solid #8884;border-radius:8px;padding:12px;margin:12px 0;overflow-wrap:anywhere}.relation-notice p{margin:6px 0}.relation-row{border-top:1px solid #8884;display:flex;justify-content:space-between;align-items:flex-start;gap:12px;padding:12px 0;overflow-wrap:anywhere}.relation-row>div{display:grid;gap:4px;flex:1;min-width:0}.relation-row p{margin:0;font-size:13px}@media(max-width:650px){.relation-row{flex-direction:column}}
</style>
