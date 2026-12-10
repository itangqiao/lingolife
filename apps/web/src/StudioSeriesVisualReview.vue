<script setup lang="ts">
import {computed,ref,watch} from 'vue';
import {visualSubjects,visualReviewRows} from './studio-series-visual-review';
import type {CanonAuditRow,SeriesCanon,SeriesMediaCheck} from './studio-series-canon-rules';
import {safeIllustrationPath} from './studio-reading-illustrations';
const props=defineProps<{canon:SeriesCanon|null;rows:(CanonAuditRow&{localState?:string})[];checks:SeriesMediaCheck[]}>();
const emit=defineEmits<{review:[id:string]}>();
const selected=ref('all'),source=ref('all'),failed=ref<string[]>([]);
const subjects=computed(()=>visualSubjects(props.canon));
const subject=computed(()=>subjects.value.find(s=>s.id===selected.value));
const rows=computed(()=>visualReviewRows(props.canon,props.rows,props.checks,selected.value).filter(r=>source.value==='all'||r.source===source.value));
const referenceStatus=computed(()=>props.checks.find(c=>c.path===subject.value?.path)?.ok);
const excluded=computed(()=>props.rows.filter(r=>r.localState==='conflict'||r.source==='unavailable').length);
watch(subjects,values=>{if(selected.value!=='all'&&!values.some(s=>s.id===selected.value))selected.value='all'});
watch(()=>props.checks,()=>{failed.value=[]});
function broken(path:string){if(!failed.value.includes(path))failed.value.push(path)}
</script>
<template>
<section class="visual-review">
 <div><strong>跨章节视觉对比</strong><p class="sub">按配图位置对应的正文名称与别名筛选，人工比较实际图片。文本命中不代表画面中一定存在该人物或场景。</p></div>
 <div class="row"><label>比较对象<select v-model="selected"><option value="all">全部插图</option><optgroup label="人物"><option v-for="s in subjects.filter(x=>x.kind==='character')" :key="s.id" :value="s.id">{{s.name}}</option></optgroup><optgroup label="场景"><option v-for="s in subjects.filter(x=>x.kind==='scene')" :key="s.id" :value="s.id">{{s.name}}</option></optgroup><option v-if="subjects.some(s=>s.kind==='style')" value="style">统一画风</option></select></label><label>内容来源<select v-model="source"><option value="all">全部</option><option value="published">正式出版</option><option value="original">候选内容</option></select></label></div>
 <div v-if="subject" class="reference-strip"><div v-if="subject.path&&safeIllustrationPath(subject.path)&&referenceStatus!==false&&!failed.includes(subject.path)"><img :src="subject.path" :alt="subject.name+' 参考图'" loading="lazy" @error="broken(subject.path!)"></div><div><strong>{{subject.name}} · 固定档案</strong><p class="sub">{{subject.description||'暂无文字特征'}}</p><p class="sub">{{!subject.path?'尚无参考图':referenceStatus===false||failed.includes(subject.path)?'参考图不可用':referenceStatus===true?'参考图文件核查通过':'参考图待核查'}}</p></div></div>
 <p class="sub">{{rows.length}} 张相关插图 · 排除 {{excluded}} 个正文不可用或冲突章节</p>
 <div class="comparison-grid"><article v-for="r in rows" :key="r.id"><img v-if="r.availability!=='missing'&&!failed.includes(r.image.src)" :src="r.image.src" :alt="r.image.alt" loading="lazy" @error="broken(r.image.src)"><div v-else class="placeholder">图片不可用</div><strong>第 {{r.ordinal+1}} 章 · {{r.title}}</strong><small>{{r.image.paragraph===0?'封面':'第 '+r.image.paragraph+' 段前'}} · {{r.source==='published'?'正式出版':r.localState==='local'?'本机候选':'原始候选'}} · {{r.availability==='available'?'文件核查通过':r.availability==='missing'?'文件缺失':'待核查'}}</small><small>{{r.image.caption||r.image.alt}}</small><details v-if="r.context"><summary>对应正文</summary><p>{{r.context}}</p></details><button type="button" class="quiet" @click="emit('review',r.chapterId)">审核章节</button></article></div>
 <p v-if="!rows.length" class="sub">当前筛选暂无相关插图。可选择全部插图检查未被文字命中的画面。</p>
 <p class="sub">请核查人物外貌与服饰、场景结构、色调与画风，以及情节是否允许合理变化。</p>
</section>
</template>
<style scoped>.visual-review{display:grid;gap:10px}.visual-review .row{flex-wrap:wrap}.reference-strip{display:flex;align-items:start;gap:12px;padding:10px;border:1px solid #9994;border-radius:8px}.reference-strip img{width:130px;max-width:100%;height:auto}.reference-strip>div{min-width:0;overflow-wrap:anywhere}.comparison-grid{display:grid;grid-template-columns:repeat(auto-fill,minmax(210px,1fr));gap:10px}.comparison-grid article{display:grid;align-content:start;gap:6px;padding:8px;border:1px solid #9994;border-radius:8px;overflow-wrap:anywhere}.comparison-grid img,.placeholder{width:100%;aspect-ratio:4/3;object-fit:contain;background:#9991}.placeholder{display:grid;place-items:center}.comparison-grid p{white-space:pre-wrap;font-size:13px}@media(max-width:500px){.comparison-grid{grid-template-columns:1fr}.reference-strip{flex-wrap:wrap}}</style>
