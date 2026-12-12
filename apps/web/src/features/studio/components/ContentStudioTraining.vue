<script setup lang="ts">
import LoadingSkeleton from '../../../components/LoadingSkeleton.vue';
import StudioPagination from '../catalog/components/StudioPagination.vue';
import {computed,ref,watch} from 'vue';
import type { TrainingCatalog } from '../model/studio-training-types';
const props=defineProps<{catalog:TrainingCatalog|null;busy:boolean;target?:{id:string;module:string}|null}>();
const emit=defineEmits<{refresh:[]}>();
const moduleId=ref(''),level=ref(''),kind=ref(''),query=ref(''),flagged=ref(false),page=ref(1),selected=ref('');
const pageSize=30;
const rows=computed(()=>props.catalog?.items??[]);
const modules=computed(()=>props.catalog?.modules??[]);
const kinds=computed(()=>[...new Set(rows.value.filter(r=>!moduleId.value||r.module===moduleId.value).map(r=>r.kind))].sort());
const filtered=computed(()=>rows.value.filter(r=>(!moduleId.value||r.module===moduleId.value)&&(!level.value||(level.value==='unassigned'?r.level===null:r.level===level.value))&&(!kind.value||r.kind===kind.value)&&(!flagged.value||r.issues.length)&&[r.id,r.title,r.prompt,r.reference,r.explanation,...r.options].join(' ').toLowerCase().includes(query.value.trim().toLowerCase())));
const pageCount=computed(()=>Math.max(1,Math.ceil(filtered.value.length/pageSize)));
const visible=computed(()=>filtered.value.slice((page.value-1)*pageSize,page.value*pageSize));
const key=(r:{module:string;id:string})=>r.module+':'+r.id;
const detail=computed(()=>visible.value.find(r=>key(r)===selected.value)??visible.value[0]);
watch(moduleId,()=>{kind.value=''});
watch([moduleId,level,kind,query,flagged],()=>{page.value=1;selected.value=''});
watch(pageCount,n=>{page.value=Math.min(page.value,n)});
watch(()=>[props.target,props.catalog] as const,([target,catalog])=>{if(!target||!catalog)return;const row=catalog.items.find(r=>r.id===target.id&&r.module===target.module);if(!row)return;moduleId.value='';kind.value='';level.value='';flagged.value=false;query.value='';const index=catalog.items.indexOf(row);page.value=Math.floor(index/pageSize)+1;selected.value=key(row)},{immediate:true,flush:'post'});
function moduleLabel(id:string){return modules.value.find(m=>m.id===id)?.label??id}
function reset(){moduleId.value='';level.value='';kind.value='';query.value='';flagged.value=false;page.value=1}
</script>
<template>
 <section class="panel training-studio">
  <div class="section-title"><div><h2>训练内容管理</h2><p class="sub">固定题库只读目录 · 当前内容直接来自实际训练模块。</p></div><button type="button" class="quiet" :disabled="busy" @click="emit('refresh')">刷新目录</button></div>
  <LoadingSkeleton v-if="!catalog&&busy" layout="list" label="正在读取训练内容" /><p v-else-if="!catalog" class="sub">尚未加载题库，请刷新。</p>
  <template v-else>
   <div class="training-metrics"><button v-for="m in modules" :key="m.id" type="button" class="quiet" :class="{selected:moduleId===m.id}" :aria-pressed="moduleId===m.id" @click="moduleId=moduleId===m.id?'':m.id"><span>{{m.label}}</span><strong>{{m.total}}</strong><small>{{m.flagged}} 项结构问题</small></button></div>
   <div class="row studio-filterbar training-filters"><input v-model="query" placeholder="搜索题目、答案或解析" aria-label="搜索训练内容"><select v-model="level" aria-label="等级"><option value="">全部等级</option><option v-for="l in ['A1','A2','B1','B2','C1','C2']" :key="l">{{l}}</option><option value="unassigned">未标注等级</option></select><select v-model="kind" aria-label="题型"><option value="">全部题型</option><option v-for="k in kinds" :key="k">{{k}}</option></select><label><input v-model="flagged" type="checkbox">仅结构问题</label><button type="button" class="quiet" @click="reset">重置</button></div>
   <p class="sub">共 {{rows.length}} 条固定内容 · {{filtered.length}} 条符合筛选 · {{rows.filter(r=>r.issues.length).length}} 条存在结构问题</p>
   <div v-if="visible.length" class="training-workspace">
    <section class="training-index" aria-label="训练题目目录">
     <button v-for="r in visible" :key="key(r)" type="button" class="quiet training-item" :class="{selected:detail===r}" :aria-pressed="detail===r" @click="selected=key(r)"><strong>{{r.title}}</strong><small>{{moduleLabel(r.module)}} · {{r.level||'未标注'}} · {{r.kind}}{{r.issues.length?' · 待检查':''}}</small><span>{{r.prompt}}</span></button>
     <StudioPagination :page="page" :pages="pageCount" :total="filtered.length" :disabled="busy" @change="page=$event"/>
    </section>
    <article v-if="detail" class="training-detail">
     <h3>{{detail.title}}</h3><p class="sub">{{moduleLabel(detail.module)}} · {{detail.level||'未标注等级'}} · {{detail.kind}}</p>
     <p class="sub">内容 ID：{{detail.id}}</p><p v-if="detail.groupId" class="sub">关联课程 / 材料：{{detail.groupId}}</p>
     <h4>题干 / 训练文本</h4><p>{{detail.prompt}}</p>
     <h4 v-if="detail.options.length">选项及答案</h4><div v-for="(option,i) in detail.options" :key="i" class="training-option" :class="{correct:detail.answer===i}">{{i+1}}. {{option}} <strong v-if="detail.answer===i"> · 正确答案</strong></div>
     <h4 v-if="detail.reference">参考语境 / 译文</h4><p v-if="detail.reference">{{detail.reference}}</p><h4>解析 / 训练指导</h4><p>{{detail.explanation||'待补充'}}</p>
     <h4>内容质量</h4><p v-if="!detail.issues.length" class="sub">结构检查通过（仍需人工核对语言、等级及语义）</p><ul v-else><li v-for="issue in detail.issues" :key="issue">{{issue}}</li></ul>
     <p class="sub">维护来源：apps/api/src/{{detail.source}}</p>
    </article>
   </div>
   <p v-else class="sub">没有符合条件的题目。</p>
   <p class="sub">动态词义选择、听写、个人义项练习等按词库及作答状态实时组题，不计入固定题库。本页提供已接入模块的内容盘点与审核；固定题库修改通过源代码及测试提交。</p>
  </template>
 </section>
</template>
<style scoped>
.training-studio{min-width:0}.training-metrics{display:grid;grid-template-columns:repeat(auto-fit,minmax(130px,1fr));gap:8px;margin:12px 0}.training-metrics button{display:grid;text-align:left;gap:5px;padding:12px;border:1px solid #8884;background:transparent;color:inherit;white-space:normal}.training-metrics strong{font-size:22px}.training-metrics small{font-weight:400;opacity:.75}.training-metrics button.selected,.training-item.selected{background:#5268d815;color:#4056bd}.training-filters{flex-wrap:wrap;margin:12px 0}.training-filters input:not([type=checkbox]){flex:1;min-width:160px}.training-filters select{max-width:180px}.training-filters label{display:flex!important;align-items:center}.training-workspace{display:grid;grid-template-columns:minmax(200px,300px) minmax(0,1fr);gap:16px;align-items:start}.training-index{max-height:700px;overflow:auto}.training-item.quiet{display:grid;gap:4px;width:100%;text-align:left;white-space:normal;overflow-wrap:anywhere;background:transparent;color:inherit;border-bottom:1px solid #8884;padding:10px}.training-item small,.training-item span{font-size:12px;font-weight:400;opacity:.8}.training-item.selected{background:#5268d815}.training-detail{min-width:0;border:1px solid #8884;border-radius:8px;padding:14px;overflow-wrap:anywhere}.training-option{padding:8px;border:1px solid #8884;border-radius:6px;margin:5px 0}.training-option.correct{border-color:#218262}.training-index .row{flex-wrap:wrap;margin-top:8px}@media(max-width:850px){.training-workspace{grid-template-columns:1fr}.training-index{max-height:300px}}
</style>
