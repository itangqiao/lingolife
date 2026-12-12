<script setup lang="ts">
import {computed,ref,watch} from 'vue';
import StoryIllustration from '../../../story/components/StoryIllustration.vue';
import LoadingImage from '../../../../components/LoadingImage.vue';
import StudioPagination from '../../catalog/components/StudioPagination.vue';
import type {MediaCatalog,MediaRow} from '../model/studio-media-types';
import type {StoryMediaContent} from '../../../story/model/story-media';
import {sceneImageRows,sceneImagePath} from '../model/studio-scene-picker';
const props=defineProps<{assets:{key:string;kind:string;locator:string}[];catalog:MediaCatalog|null;busy:boolean;art:string;media?:StoryMediaContent;caption:string}>();
const emit=defineEmits<{refresh:[];'choose-art':[key:string];'choose-media':[media:StoryMediaContent]}>();
const open=ref(false),source=ref<'builtin'|'files'>('builtin'),query=ref(''),page=ref(1);
const builtin=computed(()=>props.assets.filter(a=>[a.key,a.locator].join(' ').toLowerCase().includes(query.value.trim().toLowerCase())));
const files=computed(()=>sceneImageRows(props.catalog?.items??[],query.value));
const count=computed(()=>source.value==='builtin'?builtin.value.length:files.value.length);
const pages=computed(()=>Math.max(1,Math.ceil(count.value/12)));
const shownBuiltins=computed(()=>builtin.value.slice((page.value-1)*12,page.value*12));
const shownFiles=computed(()=>files.value.slice((page.value-1)*12,page.value*12));
watch([query,source],()=>page.value=1);watch(pages,n=>page.value=Math.min(n,page.value));
function switchSource(value:typeof source.value){source.value=value;if(value==='files'&&!props.catalog&&!props.busy)emit('refresh')}
function choose(row:MediaRow){if(props.busy||!sceneImagePath(row.locator)||row.kind!=='image'||row.status!=='present')return;emit('choose-media',{type:'image',src:row.locator,alt:props.media?.alt||props.caption});open.value=false}
function chooseArt(key:string){if(props.busy)return;emit('choose-art',key);open.value=false}
const current=computed(()=>props.assets.find(a=>a.key===props.art)?.locator||props.art);
const previewPath=computed(()=>{const path=props.media?.type==='image'?props.media.src:props.media?.poster;return path&&sceneImagePath(path)?path:''});
</script>
<template>
<section class="scene-picker">
 <div class="scene-current"><div class="scene-thumb"><LoadingImage v-if="previewPath" :src="previewPath" :alt="media?.alt||caption" ratio="16 / 9" fit="cover"/><StoryIllustration v-else-if="!media" :art="current" caption=""/><span v-else class="sub">动态媒体 · 无可用静态预览</span></div><div class="scene-current-info"><strong>{{media?.src||art||'尚未选择素材'}}</strong><small>{{media?.type||'内置插画'}}</small><button type="button" class="quiet" :disabled="busy" :aria-expanded="open" @click="open=!open">{{open?'收起素材选择':'选择插画'}}</button></div></div>
 <div v-if="open" class="scene-library"><div class="studio-toolbar"><button type="button" class="quiet" :aria-pressed="source==='builtin'" :disabled="busy" @click="switchSource('builtin')">内置插画</button><button type="button" class="quiet" :aria-pressed="source==='files'" :disabled="busy" @click="switchSource('files')">媒体目录</button><button v-if="source==='files'" type="button" class="quiet" :disabled="busy" @click="emit('refresh')">重新扫描</button></div><div class="studio-filterbar"><input v-model="query" placeholder="搜索素材名称、路径、标签" aria-label="搜索场景插画"></div>
 <p v-if="source==='files'&&!catalog" class="sub">{{busy?'正在读取素材目录…':'素材目录尚未加载，请重新扫描。'}}</p><p v-else-if="source==='files'&&!catalog?.scanComplete" class="sub">当前为部分扫描结果。</p>
 <div class="scene-options"><template v-if="source==='builtin'"><button v-for="a in shownBuiltins" :key="a.key" type="button" class="quiet scene-option" :aria-pressed="!media&&art===a.key" :disabled="busy" @click="chooseArt(a.key)"><StoryIllustration :art="a.locator||a.key" caption=""/><small>{{a.key}}</small></button></template><template v-else><button v-for="row in shownFiles" :key="row.id" type="button" class="quiet scene-option" :aria-pressed="media?.src===row.locator" :disabled="busy" @click="choose(row)"><LoadingImage :src="row.locator" alt="" ratio="16 / 9" fit="cover"/><small>{{row.locator.split('/').pop()}}</small></button></template></div><p v-if="!count&&!(source==='files'&&busy)" class="sub">暂无匹配插画。</p><StudioPagination :page="page" :pages="pages" :total="count" :disabled="busy" @change="page=$event"/><p class="sub">选择只修改当前章节草稿；GIF、视频及静态封面仍通过手动设置维护。</p></div>
</section>
</template>
<style scoped>
.scene-picker{min-width:0;margin:8px 0}.scene-current{display:flex;align-items:center;gap:12px;padding:8px;border:1px solid #e5e8ef;border-radius:8px}.scene-thumb{width:130px;flex:none;min-width:0}.scene-current-info{display:grid;gap:5px;min-width:0;overflow-wrap:anywhere}.scene-current-info button{justify-self:start}.scene-current-info small{color:#64748b}.scene-picker :deep(.story-illustration){margin:0}.scene-picker :deep(.story-illustration svg){display:block;width:100%;height:auto}.scene-library{padding:8px;border:1px solid #e5e8ef;border-radius:8px;margin-top:6px}.scene-options{display:grid;grid-template-columns:repeat(auto-fill,minmax(120px,1fr));gap:6px}.scene-option.quiet{display:grid;gap:5px;min-width:0;padding:5px;white-space:normal;overflow-wrap:anywhere;background:transparent;color:inherit;text-align:left;border:1px solid #e5e8ef}.scene-option[aria-pressed=true],.studio-toolbar button[aria-pressed=true]{background:#edf0ff;color:#344dbb;border-color:#5268d8}.scene-option small{font-size:11px}@media(max-width:460px){.scene-thumb{width:88px}.scene-options{grid-template-columns:repeat(2,minmax(0,1fr))}}
</style>
