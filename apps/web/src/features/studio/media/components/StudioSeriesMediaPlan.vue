<script setup lang="ts">
import type {SeriesImageBatch} from '../model/studio-series-image-apply';
import {ref,computed,watch} from 'vue';
import {planSeriesMedia} from '../model/studio-series-media-plan';
import { safeIllustrationPath } from '../../../../shared/learning/reading/illustrations';
import type {CanonAuditRow,SeriesMediaCheck,SeriesCanon} from '../../reading/model/studio-series-canon-rules';
const props=defineProps<{rows:CanonAuditRow[];checks:SeriesMediaCheck[];canon:SeriesCanon|null;disabled:boolean;applyImages:(batch:SeriesImageBatch)=>void}>();
type Media={path:string;tags?:string[];note?:string};
const media=ref<Media[]>([]),loaded=ref(false),busy=ref(false),error=ref(''),limited=ref(false);
const plan=computed(()=>planSeriesMedia(props.rows,props.checks,media.value,[...(props.canon?.characters??[]),...(props.canon?.scenes??[]),...(props.canon?.visual?[props.canon.visual]:[])].flatMap(c=>c.referenceImage?[c.referenceImage]:[])));
const selected=ref<string[]>([]),alts=ref<Record<string,string>>({}),saved=ref(false);
watch(()=>JSON.stringify(props.rows.map(r=>[r.id,r.bodySnapshot,r.images])),()=>{selected.value=[];alts.value={};saved.value=false});
const canApply=computed(()=>!saved.value&&selected.value.length>0&&plan.value.filter(t=>selected.value.includes(key(t))).length===selected.value.length&&plan.value.filter(t=>selected.value.includes(key(t))).every(t=>t.suggestion&&props.rows.find(r=>r.id===t.id)?.source==='original'&&alts.value[key(t)]?.trim()));
function apply(){if(props.disabled||busy.value||!canApply.value)return;error.value='';try{props.applyImages({rows:props.rows,checks:props.checks,picks:plan.value.filter(t=>t.suggestion&&selected.value.includes(key(t))).map(t=>({id:t.id,image:{paragraph:t.slot,src:t.suggestion!.path,alt:alts.value[key(t)].trim(),caption:''}}))});saved.value=true}catch(e){error.value=e instanceof Error?e.message:'保存失败'}}
const key=(t:{id:string;slot:number})=>t.id+':'+t.slot;
const exportText=computed(()=>plan.value.filter(t=>t.suggestion&&selected.value.includes(key(t))).map(t=>['第 '+(t.ordinal+1)+' 章 · '+t.title+' · '+(t.slot===0?'封面':'段落 '+t.slot),t.suggestion!.path].join('\n')).join('\n\n'));
async function load(){
 if(props.disabled||busy.value)return;busy.value=true;error.value='';loaded.value=false;selected.value=[];alts.value={};saved.value=false;
 try{const r=await fetch('/api/cms/story/reading/media-options',{headers:{'X-Lingo-Local-Studio':'1'}});const d=await r.json();if(!r.ok||!Array.isArray(d.items))throw Error('读取素材失败');
 media.value=d.items.flatMap((x:unknown)=>{if(!x||typeof x!=='object'||!('path' in x)||!safeIllustrationPath(x.path)||!('kind' in x)||x.kind!=='image')return [];return [{path:x.path,tags:'tags' in x&&Array.isArray(x.tags)?x.tags.filter((t:unknown):t is string=>typeof t==='string'):[],note:'note' in x&&typeof x.note==='string'?x.note:''}]});
 limited.value=!!d.limited;loaded.value=true;
 }catch(e){error.value=e instanceof Error?e.message:'读取失败'}finally{busy.value=false}
}
</script>
<template>
<details><summary>课程级素材分配建议</summary><p class="sub">仅针对缺图和失效位置，全课程去重；参考图保留。未出版且已归档的原始候选可批量保存；正式出版章节请逐篇修订。</p><button type="button" class="quiet" :disabled="disabled||busy" @click="load">{{busy?'正在读取素材…':'生成素材分配建议'}}</button><p v-if="error" role="alert">{{error}}</p>
<template v-if="loaded"><p class="sub">匹配 {{plan.filter(t=>t.suggestion).length}} / {{plan.length}} 项。{{limited?'素材目录结果受扫描上限限制。':''}}</p><article v-for="t in plan" :key="key(t)" class="plan-row"><strong>第 {{t.ordinal+1}} 章 · {{t.title}} · {{t.slot===0?'封面':'段落 '+t.slot}}</strong><template v-if="t.suggestion"><img :src="t.suggestion.path" alt="待人工审核的推荐素材" loading="lazy"><p class="sub">{{t.suggestion.path}} · 匹配分 {{t.suggestion.score}}</p><label><input type="checkbox" v-model="selected" :value="key(t)" :disabled="disabled">确认此建议</label><label v-if="selected.includes(key(t))">替代文本（必填）<input v-model="alts[key(t)]" maxlength="200" :disabled="disabled||saved"></label></template><p v-else class="sub">暂无匹配素材，保留生成任务。</p></article><button type="button" :disabled="disabled||busy||!canApply" @click="apply">保存已确认候选配图</button><p v-if="saved" role="status">候选已保存，请逐篇审核出版。</p><textarea v-if="exportText" :value="exportText" readonly rows="5" aria-label="已确认配图清单"></textarea></template></details>
</template>
<style scoped>.plan-row{border-top:1px solid #9994;padding:8px 0;overflow-wrap:anywhere}.plan-row img{display:block;width:140px;max-width:100%;aspect-ratio:4/3;object-fit:contain}</style>
