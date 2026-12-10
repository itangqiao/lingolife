<script setup lang="ts">
import {computed,ref,watch} from 'vue';
import ReadingIllustrationFigure from './ReadingIllustrationFigure.vue';
import {parseReadingIllustrations,safeIllustrationPath,type ReadingIllustration} from './studio-reading-illustrations';
const props=defineProps<{images:ReadingIllustration[];paragraphs:string[];disabled:boolean}>();
const emit=defineEmits<{update:[images:ReadingIllustration[]]}>();
type Media={path:string;kind:string;bytes:number};
const opened=ref(false),loading=ref(false),error=ref(''),items=ref<Media[]>([]),limited=ref(false),loaded=ref(false),notice=ref(''),query=ref(''),src=ref(''),slot=ref(0),alt=ref(''),caption=ref('');
const slots=computed(()=>Array.from({length:props.paragraphs.length+1},(_,i)=>i).filter(i=>!props.images.some(x=>x.paragraph===i)));
const filtered=computed(()=>items.value.filter(i=>i.path.toLowerCase().includes(query.value.trim().toLowerCase())).slice(0,100));
watch(slots,available=>{if(!available.includes(slot.value))slot.value=available[0]??0},{immediate:true});
async function load(){if(props.disabled||loading.value)return;loading.value=true;error.value='';loaded.value=false;items.value=[];src.value='';try{const r=await fetch('/api/cms/story/reading/media-options',{headers:{'X-Lingo-Local-Studio':'1'}});const data=await r.json();if(!r.ok)throw Error(Array.isArray(data?.message)?data.message.join('；'):data?.message||'读取失败');if(!Array.isArray(data.items))throw Error('素材目录格式无效');items.value=data.items.filter((i:Media)=>i.kind==='image'&&safeIllustrationPath(i.path));limited.value=!!data.limited;notice.value=String(data.notice||'');loaded.value=true}catch(e){error.value=e instanceof Error?e.message:'读取失败'}finally{loading.value=false}}
function add(){if(props.disabled||loading.value||!slots.value.includes(slot.value)||!items.value.some(i=>i.path===src.value))return;try{emit('update',parseReadingIllustrations([...props.images,{paragraph:slot.value,src:src.value,alt:alt.value,caption:caption.value}],props.paragraphs.length));src.value='';alt.value='';caption.value='';error.value=''}catch(e){error.value=e instanceof Error?e.message:'配图无效'}}
function remove(index:number){if(props.disabled)return;emit('update',props.images.filter((_,i)=>i!==index))}
const locationLabel=(n:number)=>n===0?'封面 / 开篇':'第 '+n+' 段前';
</script>
<template>
<section class="reading-illustrations"><div class="row"><strong>阅读配图（{{images.length}}/4）</strong><button type="button" class="quiet" :disabled="disabled" @click="opened=!opened">{{opened?'收起':'管理配图'}}</button></div>
<p class="sub">选用本地素材库静态图片，随候选保存及出版。删除含配图的段落前先移除配图。</p>
<template v-if="opened"><article v-for="(image,i) in images" :key="image.paragraph" class="illustration-row"><div class="row"><strong>{{locationLabel(image.paragraph)}}</strong><button type="button" class="quiet" :disabled="disabled" @click="remove(i)">移除配图</button></div><ReadingIllustrationFigure :image="image"/><p class="sub">{{image.src}} · {{image.alt}}</p></article>
<template v-if="images.length<4&&slots.length"><button type="button" class="quiet" :disabled="disabled||loading" @click="load">{{loading?'扫描素材…':'读取本地图片素材'}}</button>
<template v-if="loaded"><p class="sub">{{notice}}<span v-if="limited"> · 目录扫描或列表上限，部分样本。</span> · 共显示 {{items.length}} 个图片选项。</p><p v-if="!items.length" class="sub">暂无可确认的 PNG、JPEG、WebP 或 AVIF 素材；请先放入项目已有素材目录。</p>
<template v-else><label>搜索图片路径<input v-model="query" :disabled="disabled" placeholder="场景或人物名称"></label><label>选择图片<select v-model="src" :disabled="disabled"><option value="">请选择</option><option v-if="src&&!filtered.some(i=>i.path===src)" :value="src">{{src}}</option><option v-for="i in filtered" :key="i.path" :value="i.path">{{i.path}}</option></select></label><p class="sub">当前筛选最多100项，请缩小关键词。</p><ReadingIllustrationFigure v-if="src" :image="{paragraph:slot,src,alt:alt||'待填写替代文本',caption}"/><label>插图位置<select v-model.number="slot" :disabled="disabled"><option v-for="n in slots" :key="n" :value="n">{{locationLabel(n)}}</option></select></label><p v-if="slot>0" class="sub">{{paragraphs[slot-1]?.slice(0,100)}}</p><label>替代文本（必填）<input v-model="alt" maxlength="200" :disabled="disabled"></label><label>图注（可选）<input v-model="caption" maxlength="300" :disabled="disabled"></label><button type="button" :disabled="disabled||loading||!src||!alt.trim()" @click="add">关联到候选</button></template></template></template>
<p v-if="error" class="error" role="alert">{{error}}</p></template></section>
</template>
<style scoped>.reading-illustrations{border:1px solid #9994;border-radius:8px;margin:10px 0;padding:10px}.illustration-row{border-top:1px solid #9994;padding:8px 0;overflow-wrap:anywhere}.reading-illustrations .row{justify-content:space-between}.reading-illustrations select{width:100%;min-width:0}</style>
