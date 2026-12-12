<script setup lang="ts">
import LoadingSkeleton from '../../../../components/LoadingSkeleton.vue';
import {computed,ref} from 'vue';
import { useVocabulary } from '../../../vocabulary/store/vocabulary-state';
import {qualityByBank,qualityCounts} from '../../../wordbooks/model/bank-overview';
import {bankLabel} from '../../../vocabulary/model/vocabulary-tags';
defineProps<{studioBusy:boolean}>();
const emit=defineEmits<{dictionary:[bankId:string];cards:[bankId:string];contexts:[bankId:string]}>();
const {banks,allWords,busy,error,loaded,refresh,run}=useVocabulary();
const query=ref(''),filter=ref<'all'|'incomplete'|'complete'>('all');
const totals=computed(()=>qualityCounts(allWords.value));
const rows=computed(()=>qualityByBank(banks.value).map(row=>({...row,name:bankLabel(banks.value.find(bank=>bank.id===row.id)?.name||'')})).sort((a,b)=>b.incomplete-a.incomplete||a.name.localeCompare(b.name,'zh-CN')));
const visible=computed(()=>rows.value.filter(row=>row.name.toLowerCase().includes(query.value.trim().toLowerCase())&&(filter.value==='all'||(filter.value==='incomplete'?row.incomplete>0:row.incomplete===0&&row.total>0))));
function reset(){query.value='';filter.value='all'}
</script>
<template>
 <section class="panel bank-studio">
  <div class="section-title"><div><h2>目标词库管理</h2><p class="sub">查看数据库中的个人词库资产及字段缺口，按词库进入共享义项审核。</p></div><button type="button" class="quiet" :disabled="busy||studioBusy" @click="run(refresh)">刷新词库</button></div>
  <p v-if="error" role="alert" class="sub">{{error}}</p>
  <LoadingSkeleton v-if="!loaded&&busy" layout="list" label="正在读取词库" /><p v-else-if="!loaded&&!error" class="sub">词库数据尚未加载，请刷新。</p><template v-else-if="!loaded"></template>
  <template v-else>
   <div class="bank-studio-metrics"><div><small>个人词条（去重）</small><strong>{{allWords.length}}</strong></div><div><small>资料完整</small><strong>{{totals.complete}}</strong></div><div><small>资料待补充</small><strong>{{totals.incomplete}}</strong></div><div><small>已收录词库</small><strong>{{banks.length}}</strong></div></div>
   <div class="studio-filterbar bank-studio-filters"><input v-model="query" aria-label="搜索词库" placeholder="搜索词库名称"><select v-model="filter" aria-label="词库完整性"><option value="all">全部词库</option><option value="incomplete">含待补充词条</option><option value="complete">资料完整</option></select><button type="button" class="quiet" @click="reset">重置</button></div>
   <div class="studio-toolbar"><span class="sub">共 {{visible.length}} 个词库</span><RouterLink :to="{name:'banks'}">管理与导入词库 ›</RouterLink><RouterLink :to="{name:'banks',query:{gaps:'1'}}">进入资料缺口维护 ›</RouterLink></div>
   <div class="bank-studio-table"><table><thead><tr><th scope="col">词库</th><th scope="col">词条</th><th scope="col">缺词性</th><th scope="col">缺释义</th><th scope="col">缺音标</th><th scope="col">缺例句</th><th scope="col">操作</th></tr></thead><tbody>
   <tr v-for="row in visible" :key="row.id"><th scope="row">{{row.name}}<small v-if="row.incomplete">{{row.incomplete}} 项词条待补充</small></th><td>{{row.total}}</td><td>{{row.missing.part}}</td><td>{{row.missing.meaning}}</td><td>{{row.missing.phonetic}}</td><td>{{row.missing.example}}</td><td><button type="button" class="quiet" :disabled="busy||studioBusy" @click="emit('dictionary',row.id)">审核义项</button> <button type="button" class="quiet" :disabled="busy||studioBusy" @click="emit('cards',row.id)">批量建卡</button> <button type="button" class="quiet" :disabled="busy||studioBusy" @click="emit('contexts',row.id)">搭配例句</button></td></tr>
   </tbody></table></div>
   <p v-if="!visible.length" class="sub">{{banks.length?'没有匹配词库。':'尚未收录词库，请先导入。'}}</p>
   <p class="sub">词库之间可能共享同一词条；各字段缺口可以重叠。字段完整性仅检查内容是否为空。</p>
  </template>
 </section>
</template>
<style scoped>
.bank-studio{min-width:0}.bank-studio .section-title{flex-wrap:wrap;gap:12px}.bank-studio-metrics{display:grid;grid-template-columns:repeat(4,minmax(0,1fr));gap:10px;margin:14px 0}.bank-studio-metrics>div{display:grid;gap:6px;border:1px solid #e5e8ef;border-radius:8px;padding:12px}.bank-studio-metrics strong{font-size:22px}.bank-studio-table{overflow-x:auto;margin-top:8px}.bank-studio-table table{width:100%;border-collapse:collapse;font-size:13px}.bank-studio-table th,.bank-studio-table td{padding:10px 8px;text-align:left;border-bottom:1px solid #e5e8ef;white-space:nowrap}.bank-studio-table tbody th{white-space:normal;min-width:150px;font-weight:600}.bank-studio-table small{display:block;font-weight:400;color:#64748b;margin-top:4px}.bank-studio-table td button{white-space:nowrap}.bank-studio>.row{flex-wrap:wrap;gap:12px}@media(max-width:650px){.bank-studio-metrics{grid-template-columns:repeat(2,minmax(0,1fr))}}
</style>
