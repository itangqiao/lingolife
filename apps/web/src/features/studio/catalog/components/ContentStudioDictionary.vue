<script setup lang="ts">
import {computed,ref,watch} from 'vue';
import {senseLabels} from '../../../vocabulary/model/sense-progress';
import {dictionaryRowSummary,resolveDictionarySelection,type Dictionary} from '../model/studio-dictionary';
const props=defineProps<{rows:Dictionary[];busy:boolean;draftKey:string|null}>();
const emit=defineEmits<{review:[word:Dictionary,sense?:Dictionary['senses'][number]]}>();
const selected=ref<string|null>(null);
watch(()=>[props.rows,props.draftKey] as const,([rows,key])=>{selected.value=resolveDictionarySelection(rows,selected.value,key)},{immediate:true});
const w=computed(()=>props.rows.find(row=>row.normalized===selected.value));
const summaries=computed(()=>props.rows.map(row=>({row,summary:dictionaryRowSummary(row)})));
const senseStatusLabels={reviewed:'人工确认来源','source-provided':'已有来源 · 待确认',ungraded:'待分级'};
</script>
<template>
 <p v-if="!rows.length" class="sub">没有匹配词条。</p>
 <div v-else class="dictionary-workspace">
  <section class="dictionary-index" aria-label="词条目录">
   <p class="sub">本页 {{rows.length}} 个词条 · 选择词条查看详细义项</p>
   <button v-for="{row,summary} in summaries" :key="row.normalized" type="button" class="quiet dictionary-index-row" :class="{selected:row.normalized===selected}" :aria-pressed="row.normalized===selected" :disabled="busy" @click="selected=row.normalized">
    <strong>{{row.text}}</strong><span>{{summary.parts.join(' / ')||'词性待补充'}} · {{summary.levels.join('/')||'等级待核查'}}</span>
    <span>{{summary.banks.join('、')||'无个人词库关联'}} · {{row.senses.length}} 义项<span v-if="summary.pending"> · {{summary.pending}} 待审核</span></span>
   </button>
  </section>
  <article v-if="w" :key="w.normalized" class="dictionary-detail"><div class="section-title"><h3>{{w.text}}</h3><button class="quiet" :disabled="busy" @click="emit('review',w)">新增义项</button></div><p v-if="w.forms.length" class="sub">词形：{{w.forms.join(' · ')}}</p><div v-if="w.profiles.length" class="profile-rows"><strong>词表参考（词条与词性）</strong><p v-for="p in w.profiles" :key="p.sourceId+':'+p.rowNumber" class="sub">{{p.headword}} · {{p.pos||'词性未标注'}} · {{p.cefr}} · {{p.sourceId}}</p><p class="sub">上述等级供核查义项参考，尚未赋给任何具体释义。</p></div><div v-for="personal in w.words" :key="personal.id" class="sub">个人词库：{{personal.banks.map(b=>b.bank.name).join('、')||'未分组'}} · {{personal.meaning||'暂无个人释义'}} · {{({NEW:'½ 星 · 生词',PASSIVE:'1 星 · 能理解',LEARNING:'2 星 · 正在运用',ACTIVE:'3 星 · 主动使用'} as Record<string,string>)[personal.mastery]||personal.mastery}}</div><p v-if="!w.senses.length" class="sub">待分级 · 尚无独立词典义项</p><div v-for="sense in w.senses" :key="sense.id" class="sense"><div class="section-title"><strong>{{sense.meaning}}</strong><button class="quiet" :disabled="busy" @click="emit('review',w,sense)">审核 / 新建版本</button></div><p class="sub">{{sense.cefr||'待核查'}} · {{senseStatusLabels[sense.status]}} · {{sense._count.targets}} 个故事版本关联</p><p class="sub">跨等级义项反馈：{{senseLabels[sense.learning.status]}} · {{sense.learning.contexts}} 个章节语境 · 自评记得 {{sense.learning.known}} / 遗漏 {{sense.learning.missed}}</p><p v-if="sense.evidence" class="sub">{{sense.evidence}}</p><a v-if="sense.source" :href="sense.source" target="_blank" rel="noopener noreferrer">义项来源</a></div></article>
 </div>
</template>
<style scoped>
.dictionary-workspace{display:grid;grid-template-columns:minmax(180px,260px) minmax(0,1fr);gap:16px;align-items:start;margin:12px 0}
.dictionary-index{max-height:680px;overflow:auto;padding:0 5px 4px 0;min-width:0}
.dictionary-index-row.quiet{width:100%;display:grid;gap:3px;padding:10px;text-align:left;white-space:normal;border:1px solid transparent;border-bottom-color:#e5e8ef;background:transparent;color:inherit;overflow-wrap:anywhere}
.dictionary-index-row span{font-size:12px;font-weight:400;color:#64748b}.dictionary-index-row.selected{background:#eef0ff;border-color:#c9d1fa;color:#4056bd}
.dictionary-detail{min-width:0;border:1px solid #e5e8ef;border-radius:9px;padding:14px;overflow-wrap:anywhere}.dictionary-detail h3{margin:0}.dictionary-detail .section-title{flex-wrap:wrap;gap:8px}.profile-rows,.sense{background:#f5f6f9;border-radius:6px;padding:8px;margin:8px 0}.profile-rows p{margin:4px 0}
@media(max-width:850px){.dictionary-workspace{grid-template-columns:1fr}.dictionary-index{max-height:260px}}
</style>
