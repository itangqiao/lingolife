<script setup lang="ts">
import {computed,ref,watch} from 'vue';
import {candidateImageSourceKey,type SeriesImageReview} from './studio-series-image-review';
import {safeIllustrationPath} from './studio-reading-illustrations';
import type {CanonAuditRow,buildSeriesImageQueue} from './studio-series-canon-rules';
import type {CreationAsset} from './studio-library';
type Task=ReturnType<typeof buildSeriesImageQueue>[number];
type Draft={path:string;alt:string;caption:string;checked:boolean;sourceKey:string;expectedContent:string;replaceSrc?:string};
const props=defineProps<{planId:string;tasks:Task[];rows:CanonAuditRow[];assets:readonly CreationAsset[];paths:readonly string[];suggestions:ReadonlyMap<string,{path:string}>;disabled:boolean;save:(reviews:SeriesImageReview[])=>string|null}>();
const checking=ref(false);
const drafts=ref<Record<string,Draft>>({}),notice=ref(''),error=ref(''),storageError=ref(''),query=ref('');
const key=(t:Task)=>t.id+':'+t.slot;
const storageKey=computed(()=> 'lingolife:series-image-review:v1:'+props.planId);
const rowFor=(t:Task)=>props.rows.find(r=>r.id===t.id);
const assetFor=(t:Task)=>props.assets.find(a=>a.id==='batch-asset:'+t.id);
const compatible=(t:Task)=>{const a=assetFor(t),r=rowFor(t);return !!a&&!!r?.sourceKey&&candidateImageSourceKey(a)===r.sourceKey};
const validDraft=(t:Task,d:Draft|undefined)=>!!d&&compatible(t)&&d.sourceKey===rowFor(t)?.sourceKey&&d.expectedContent===assetFor(t)?.content&&d.replaceSrc===t.replaceSrc;
let loadedRaw:string|null=null;
function restore(){drafts.value={};try{const raw=localStorage.getItem(storageKey.value);loadedRaw=raw;if(!raw)return;const value=JSON.parse(raw);if(value&&typeof value==='object'&&!Array.isArray(value)){for(const t of props.tasks){const d=value[key(t)];if(d&&typeof d.path==='string'&&safeIllustrationPath(d.path)&&typeof d.alt==='string'&&d.alt.length<=200&&typeof d.caption==='string'&&d.caption.length<=300&&validDraft(t,d))drafts.value[key(t)]={...d,checked:false}}}}catch{storageError.value='本机审核草稿读取失败'}}
watch(()=>props.planId,restore,{immediate:true});
watch(()=>props.tasks,()=>{for(const t of props.tasks){if(!validDraft(t,drafts.value[key(t)]))delete drafts.value[key(t)]}},{deep:true});
function persist(){try{if(localStorage.getItem(storageKey.value)!==loadedRaw)throw Error('审核草稿已在其他页面修改');const raw=JSON.stringify(drafts.value);localStorage.setItem(storageKey.value,raw);loadedRaw=raw;storageError.value=''}catch{storageError.value='本机审核草稿保存失败或已被其他页面修改；请保留当前内容'}}
function choose(t:Task,path:string){if(props.disabled||!compatible(t)||!props.paths.includes(path)||!safeIllustrationPath(path))return;const prior=drafts.value[key(t)];drafts.value[key(t)]={path,alt:prior?.path===path?prior.alt:'',caption:prior?.path===path?prior.caption:'',checked:false,sourceKey:rowFor(t)!.sourceKey!,expectedContent:assetFor(t)!.content,replaceSrc:t.replaceSrc};persist()}
function edit(t:Task,field:'alt'|'caption',value:string){const d=drafts.value[key(t)];if(!d||props.disabled)return;d[field]=value;d.checked=false;persist()}
function approve(t:Task,checked:boolean){const d=drafts.value[key(t)];if(d&&!props.disabled){d.checked=checked;persist()}}
function remove(t:Task){if(props.disabled)return;delete drafts.value[key(t)];persist()}
const matches=computed(()=>props.paths.filter(p=>p.toLowerCase().includes(query.value.trim().toLowerCase())).slice(0,30));
const ready=computed(()=>props.tasks.flatMap(t=>{const d=drafts.value[key(t)];return validDraft(t,d)&&d.checked&&!!d.alt.trim()&&props.paths.includes(d.path)&&d.path!==t.replaceSrc?[{id:t.id,replaceSrc:t.replaceSrc,sourceKey:d.sourceKey,expectedContent:d.expectedContent,image:{paragraph:t.slot,src:d.path,alt:d.alt,caption:d.caption}}]:[]}));
async function save(){if(props.disabled||checking.value||!ready.value.length||!window.confirm('将已审核图片写入 '+new Set(ready.value.map(r=>r.id)).size+' 个本机候选修订？正式出版版本保持不变。'))return;error.value='';notice.value='';const selected=ready.value;checking.value=true;
 try{
 const paths=[...new Set(selected.map(r=>r.image.src))];
 const response=await fetch('/api/cms/story/reading/media-check',{method:'POST',headers:{'Content-Type':'application/json','X-Lingo-Local-Studio':'1'},body:JSON.stringify({paths})});
 const data=await response.json();if(!response.ok||!Array.isArray(data.items))throw Error('素材复核失败');
 if(paths.some(path=>!data.items.some((item:{path:string;ok:boolean})=>item.path===path&&item.ok===true)))throw Error('部分素材已不可用，请刷新素材并重新选择');
 if(props.disabled||JSON.stringify(ready.value)!==JSON.stringify(selected))throw Error('审核任务已变化，请再次确认');
 const problem=props.save(selected);if(problem){error.value=problem;return}for(const r of selected)delete drafts.value[r.id+':'+r.image.paragraph];persist();notice.value='已保存 '+selected.length+' 张候选配图，请重新核查并逐章出版。'}catch(e){error.value=e instanceof Error?e.message:'保存失败'}finally{checking.value=false}}
</script>
<template>
<details class="series-review"><summary>集中配图审核（{{ready.length}} 项可保存）</summary>
<p class="sub">仅允许修改已归档且与当前核查证据一致的候选。缺失素材可原位替换，其他已关联图片保留。保存前逐张确认人物、场景、风格及替代文本；正式阅读材料保持原样。</p>
<label>搜索替代素材<input v-model="query" :disabled="disabled" placeholder="搜索路径，最多显示30项"></label>
<article v-for="t in tasks" :key="key(t)" class="review-row"><strong>第 {{t.ordinal+1}} 章 · {{t.slot===0?'封面':'第 '+t.slot+' 段前'}}</strong><p v-if="t.replaceSrc" class="sub">修复不可用素材：{{t.replaceSrc}}</p><p v-if="!compatible(t)" class="sub">候选未归档或与核查证据不一致，请先编辑候选核对。</p><template v-else>
<button v-if="suggestions.get(key(t))" type="button" class="quiet" :disabled="disabled" @click="choose(t,suggestions.get(key(t))!.path)">选用推荐图</button>
<label>替换素材<select :value="drafts[key(t)]?.path??''" :disabled="disabled" @change="choose(t,($event.target as HTMLSelectElement).value)"><option value="">选择图片</option><option v-if="drafts[key(t)]?.path&&!matches.includes(drafts[key(t)].path)" :value="drafts[key(t)].path">{{drafts[key(t)].path}}</option><option v-for="path in matches" :key="path" :value="path">{{path}}</option></select></label>
<template v-if="validDraft(t,drafts[key(t)])"><img :src="drafts[key(t)].path" alt="待审核配图" loading="lazy"><label>替代文本<input :value="drafts[key(t)].alt" maxlength="200" :disabled="disabled" @input="edit(t,'alt',($event.target as HTMLInputElement).value)"></label><label>图注<input :value="drafts[key(t)].caption" maxlength="300" :disabled="disabled" @input="edit(t,'caption',($event.target as HTMLInputElement).value)"></label><label><input type="checkbox" :checked="drafts[key(t)].checked" :disabled="disabled||!drafts[key(t)].alt.trim()" @change="approve(t,($event.target as HTMLInputElement).checked)"> 已核对人物、场景、画风与替代文本</label><button type="button" class="quiet" :disabled="disabled" @click="remove(t)">移除选择</button></template>
</template></article>
<p v-if="storageError" role="alert">{{storageError}}</p><p v-if="error" role="alert">{{error}}</p><p v-if="notice" role="status">{{notice}}</p><button type="button" :disabled="disabled||checking||!ready.length" @click="save">{{checking?'复核素材中…':'统一保存已审核候选（'+ready.length+'）'}}</button>
</details>
</template>
<style scoped>.series-review{margin:10px 0}.review-row{border-top:1px solid #9994;padding:8px 0;overflow-wrap:anywhere}.review-row img{display:block;width:180px;max-width:100%;height:auto}.review-row select{max-width:100%}</style>
