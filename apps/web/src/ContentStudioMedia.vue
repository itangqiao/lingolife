<script setup lang="ts">
import {computed,ref,watch} from 'vue';
import StoryIllustration from './StoryIllustration.vue';
import type {MediaCatalog,MediaRow,MediaKind} from './studio-media-types';
const props=defineProps<{catalog:MediaCatalog|null;busy:boolean}>();
const emit=defineEmits<{refresh:[];'open-revision':[id:string,revision:string]}>();
const labels:Record<MediaKind,string>={'builtin-svg':'内置插画',image:'图片',gif:'GIF',video:'视频',audio:'音频',subtitle:'字幕',unknown:'未知'};
const statuses={registered:'已注册',present:'文件存在',missing:'缺失',unknown:'待核实',invalid:'无效'};
const roles={cover:'季封面',art:'场景插画',media:'场景媒体',poster:'静态封面','reading-illustration':'阅读配图'};
const query=ref(''),kind=ref(''),filter=ref(''),selected=ref(''),page=ref(1),preview=ref(false),previewError=ref(false);
const items=computed(()=>props.catalog?.items??[]);
const hasIssues=(r:MediaRow)=>r.status==='missing'||r.status==='invalid'||r.references.some(x=>x.issues.length);
const filtered=computed(()=>items.value.filter(r=>(!kind.value||r.kind===kind.value)&&(!filter.value||(filter.value==='issues'?hasIssues(r):filter.value==='unreferenced'?!r.references.length:r.references.length>0))&&[r.locator,r.id,...r.references.map(x=>x.title+' '+x.chapterId)].join(' ').toLowerCase().includes(query.value.trim().toLowerCase())));
const pages=computed(()=>Math.max(1,Math.ceil(filtered.value.length/40)));
const visible=computed(()=>filtered.value.slice((page.value-1)*40,page.value*40));
const detail=computed(()=>visible.value.find(r=>r.id===selected.value)??visible.value[0]);
watch([query,kind,filter],()=>{page.value=1;selected.value=''});
watch(pages,n=>page.value=Math.min(page.value,n));
watch(()=>[detail.value?.id,props.catalog],()=>{preview.value=false;previewError.value=false});
const canPreview=computed(()=>detail.value?.status==='present'&&detail.value.locator.startsWith('/media/story/')&&!/[\u0000-\u001f\u007f?#%\\]/u.test(detail.value.locator)&&!detail.value.locator.includes('..')&&detail.value.kind!=='subtitle'&&detail.value.kind!=='unknown');
function size(bytes:number|null){return bytes===null?'—':bytes<1024?bytes+' B':bytes<1048576?(bytes/1024).toFixed(1)+' KB':(bytes/1048576).toFixed(1)+' MB'}
</script>
<template>
<section class="panel media-studio">
 <div class="section-title"><div><h2>媒体素材管理</h2><p class="sub">项目素材目录、内置插画、故事历史版本及正式阅读配图引用。</p></div><button type="button" class="quiet" :disabled="busy" @click="emit('refresh')">重新扫描</button></div>
 <p v-if="!catalog" class="sub">{{busy?'正在扫描素材…':'素材目录尚未加载，请刷新。'}}</p>
 <template v-else>
  <div class="media-metrics"><div><small>素材记录</small><strong>{{items.length}}</strong></div><div><small>有内容引用</small><strong>{{items.filter(r=>r.references.length).length}}</strong></div><div><small>未发现引用{{catalog.referenceComplete?'':'（部分）'}}</small><strong>{{items.filter(r=>!r.references.length).length}}</strong></div><div><small>需检查</small><strong>{{items.filter(hasIssues).length}}</strong></div></div>
  <p class="sub">{{catalog.notice}} 已检查 {{catalog.revisionCount}} 个故事版本、{{catalog.readingCount??0}} 篇正式阅读材料。{{catalog.referenceComplete?'':'引用扫描不完整，未发现引用不能视为可删除。'}}</p>
  <div class="row media-filters"><input v-model="query" aria-label="搜索素材" placeholder="文件名、路径或章节"><select v-model="kind" aria-label="素材类型"><option value="">全部类型</option><option v-for="(label,key) in labels" :key="key" :value="key">{{label}}</option></select><select v-model="filter" aria-label="引用状态"><option value="">全部状态</option><option value="issues">需检查</option><option value="referenced">有引用</option><option value="unreferenced">未发现引用</option></select></div>
  <div v-if="visible.length" class="media-workspace">
   <section class="media-index" aria-label="素材目录"><p class="sub">{{filtered.length}} 条匹配记录</p><button v-for="r in visible" :key="r.id" type="button" class="quiet media-item" :class="{selected:detail===r}" :aria-pressed="detail===r" @click="selected=r.id"><strong>{{r.locator.split('/').pop()}}</strong><small>{{labels[r.kind]}} · {{statuses[r.status]}} · {{r.references.length}} 处引用</small></button><div class="row"><button type="button" class="quiet" :disabled="page<=1" @click="page--">上一页</button><span class="sub">{{page}} / {{pages}}</span><button type="button" class="quiet" :disabled="page>=pages" @click="page++">下一页</button></div></section>
   <article v-if="detail" class="media-detail"><h3>{{detail.locator}}</h3><p class="sub">{{labels[detail.kind]}} · {{statuses[detail.status]}} · {{size(detail.bytes)}}</p><StoryIllustration v-if="detail.kind==='builtin-svg'&&detail.status==='registered'" :art="detail.locator" :caption="detail.locator"/>
    <template v-if="canPreview"><button v-if="!preview" type="button" class="quiet" @click="preview=true">加载预览</button><template v-else><p v-if="previewError" role="alert">浏览器无法加载此素材，请检查部署文件及格式。</p><img v-if="detail.kind==='image'||detail.kind==='gif'" :src="detail.locator" alt="素材预览" @error="previewError=true"><video v-else-if="detail.kind==='video'" :src="detail.locator" controls preload="metadata" playsinline @error="previewError=true"/><audio v-else-if="detail.kind==='audio'" :src="detail.locator" controls preload="metadata" @error="previewError=true"/><button type="button" class="quiet" @click="preview=false;previewError=false">关闭预览</button></template></template>
    <h4>内容引用（{{detail.references.length}}）</h4><p v-if="!detail.references.length" class="sub">当前扫描未发现内容引用；其他模块或未扫描版本仍可能使用。</p>
    <div v-for="(r,i) in detail.references" :key="i" class="media-reference"><strong>{{r.title}} · {{r.level}}</strong><span class="sub">{{roles[r.role]}}<template v-if="r.role==='reading-illustration'"> · {{r.paragraph===0?'开篇':'第 '+r.paragraph+' 段前'}}</template><template v-if="r.version!==null"> · V{{r.version}} · {{r.published?'已发布':'草稿'}} · 第 {{r.scene}} 幕</template></span><span v-for="issue in r.issues" :key="issue" class="sub">{{issue}}</span><RouterLink v-if="r.documentId" :to="{name:'reading',query:{document:r.documentId}}">打开阅读材料</RouterLink><button v-if="r.chapterId&&r.revisionId" type="button" class="quiet" :disabled="busy" @click="emit('open-revision',r.chapterId,r.revisionId)">打开引用版本</button></div>
   </article>
  </div><p v-else class="sub">当前没有匹配素材。</p>
  <p class="sub">文件维护目录：apps/web/public/media/story/。图片、GIF、视频、音频及 SRT/VTT 文件可盘点；故事编辑器当前支持图片、GIF、视频及静态封面。浏览器临时导入的精听音视频和字幕不在项目文件目录。本页为只读盘点与引用检查，不删除或覆盖素材。</p>
 </template>
</section>
</template>
<style scoped>
.media-studio{min-width:0}.media-metrics{display:grid;grid-template-columns:repeat(auto-fit,minmax(125px,1fr));gap:8px;margin:12px 0}.media-metrics>div{display:grid;gap:5px;padding:10px;border:1px solid #8884;border-radius:8px}.media-metrics strong{font-size:22px}.media-filters{flex-wrap:wrap;margin:12px 0}.media-filters input{flex:1;min-width:150px}.media-workspace{display:grid;grid-template-columns:minmax(180px,280px) minmax(0,1fr);gap:16px}.media-index{max-height:680px;overflow:auto}.media-item.quiet{display:grid;gap:4px;width:100%;text-align:left;background:transparent;color:inherit;white-space:normal;overflow-wrap:anywhere;border-bottom:1px solid #8884;padding:10px}.media-item.selected{background:#5268d815;color:#4056bd}.media-item small{font-weight:400;opacity:.8}.media-detail{min-width:0;overflow-wrap:anywhere}.media-detail img,.media-detail video{display:block;max-width:100%;max-height:360px;margin:10px 0}.media-detail audio{max-width:100%}.media-reference{display:grid;gap:4px;border-top:1px solid #8884;padding:10px 0}.media-reference button{justify-self:start}.media-index .row{flex-wrap:wrap}@media(max-width:850px){.media-workspace{grid-template-columns:1fr}.media-index{max-height:300px}}
</style>
