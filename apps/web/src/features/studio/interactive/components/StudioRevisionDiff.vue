<script setup lang="ts">
import {computed,ref,watch} from 'vue';
import {revisionDiff,type RevisionField} from '../model/studio-revision-diff';
const props=defineProps<{changes:RevisionField[]}>();
const groups=computed(()=>revisionDiff(props.changes));
const categories=computed(()=>['全部',...new Set(groups.value.map(g=>g.category))]);
const category=ref('全部'),raw=ref(false);
watch(()=>props.changes,()=>{category.value='全部';raw.value=false});
const visible=computed(()=>groups.value.filter(g=>category.value==='全部'||g.category===category.value));
const count=computed(()=>visible.value.reduce((sum,g)=>sum+g.entries.length,0));
const labels={added:'新增',removed:'删除',modified:'修改'};
</script>
<template>
<section v-if="groups.length" class="revision-diff" aria-label="结构化版本差异">
 <div class="studio-toolbar"><button v-for="c in categories" :key="c" type="button" class="quiet" :aria-pressed="category===c" @click="category=c">{{c}}</button><label class="raw-toggle"><input v-model="raw" type="checkbox"> 原始 JSON</label></div>
 <p class="sub">{{count}} 处字段差异 · 数组按位置比较，插入或重排可能产生多处变化。</p>
 <details v-for="g in visible" :key="g.field" open><summary>{{g.label}} · {{g.entries.length}} 处</summary><div v-if="raw" class="diff-columns"><pre>{{g.before}}</pre><pre>{{g.after}}</pre></div><template v-else><article v-for="e in g.entries" :key="e.path" class="diff-entry"><div class="entry-head"><strong>{{e.path}}</strong><small :class="e.kind">{{labels[e.kind]}}</small></div><div class="diff-columns"><div><small>变更前</small><pre class="before">{{e.before}}</pre></div><div><small>变更后</small><pre class="after">{{e.after}}</pre></div></div></article></template></details>
</section>
</template>
<style scoped>
.revision-diff{min-width:0}.revision-diff details{border-top:1px solid #e5e8ef;padding:8px 0}.revision-diff summary{cursor:pointer;font-weight:600;font-size:13px}.revision-diff button[aria-pressed=true]{background:#edf0ff;color:#344dbb}.raw-toggle{display:flex!important;align-items:center;gap:5px;margin-left:auto!important}.raw-toggle input{width:auto!important}.diff-entry{margin:10px 0}.entry-head{display:flex;gap:8px;align-items:center;flex-wrap:wrap;font-size:12px}.entry-head strong{flex:1;min-width:0;overflow-wrap:anywhere}.entry-head small{font-size:11px}.added{color:#24684a}.removed{color:#9a382b}.modified{color:#59677a}.diff-columns{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:8px;margin-top:5px}.diff-columns>div{min-width:0}.diff-columns pre{margin:4px 0;white-space:pre-wrap;overflow-wrap:anywhere;max-height:320px;overflow:auto;padding:8px;border-radius:5px;background:#8881;font:13px/1.55 inherit}.diff-columns .before{background:#ab33330b}.diff-columns .after{background:#24824f0b}@media(max-width:650px){.diff-columns{grid-template-columns:1fr}}
</style>
