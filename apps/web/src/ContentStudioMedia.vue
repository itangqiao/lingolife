<script setup lang="ts">
import {computed,ref,watch} from 'vue';
import StoryIllustration from './StoryIllustration.vue';
import type {MediaCatalog,MediaRow,MediaKind} from './studio-media-types';
const props=defineProps<{catalog:MediaCatalog|null;busy:boolean}>();
const emit=defineEmits<{refresh:[];'open-revision':[id:string,revision:string]}>();
const labels:Record<MediaKind,string>={'builtin-svg':'内置插画',image:'图片',gif:'GIF',video:'视频',audio:'音频',subtitle:'字幕',unknown:'未知'};
const statuses={registered:'已注册',present:'文件存在',missing:'缺失',unknown:'待核实',invalid:'无效'};
const roles={cover:'季封面',art:'场景插画',media:'场景媒体',poster:'静态封面','reading-illustration':'阅读配图','character-reference':'人物参考图'};
const query=ref(''),kind=ref(''),filter=ref(''),selected=ref(''),page=ref(1),preview=ref(false),previewError=ref(false);
const view=ref<'grid'|'list'>('grid'),source=ref<'all'|'story'|'reading'|'canon'|'shared'|'none'>('all');
const sources=[{id:'all',label:'全部'},{id:'story',label:'故事引用'},{id:'reading',label:'阅读引用'},{id:'canon',label:'课程人物'},{id:'shared',label:'跨内容复用'},{id:'none',label:'未发现引用'}] as const;
const storyRef=(r:MediaRow)=>r.references.some(x=>x.role!=='reading-illustration'&&x.role!=='character-reference');
const readingRef=(r:MediaRow)=>r.references.some(x=>x.role==='reading-illustration');
const canonRef=(r:MediaRow)=>r.references.some(x=>x.role==='character-reference');
function matchesSource(r:MediaRow,id:typeof source.value){return id==='all'||(id==='story'?storyRef(r):id==='reading'?readingRef(r):id==='canon'?canonRef(r):id==='shared'?Number(storyRef(r))+Number(readingRef(r))+Number(canonRef(r))>1:!r.references.length)}
const failedThumbnails=ref(new Set<string>());
const items=computed(()=>props.catalog?.items??[]);
const folder=ref(''),level=ref(''),usage=ref('');
const tag=ref(''),tagsDraft=ref(''),noteDraft=ref(''),metadataBusy=ref(false),metadataError=ref('');
const localMetadata=ref<Record<string,NonNullable<MediaRow['metadata']>>>({});
const metadataFor=(r:MediaRow)=>localMetadata.value[r.locator]??r.metadata;
const tagOptions=computed(()=>[...new Set(items.value.flatMap(r=>metadataFor(r)?.tags??[]))].sort());
watch(()=>props.catalog,()=>{localMetadata.value={}});
watch(tagOptions,values=>{if(tag.value&&!values.includes(tag.value))tag.value=''});
const folderOf=(r:MediaRow)=>r.locator.startsWith('/media/story/')?r.locator.slice('/media/story/'.length).split('/').slice(0,-1).join('/')||'根目录':'';
const folders=computed(()=>[...new Set(items.value.map(folderOf).filter(Boolean))].sort((a,b)=>a.localeCompare(b)));
const levels=computed(()=>[...new Set(items.value.flatMap(r=>r.references.map(x=>x.level)).filter(Boolean))].sort());
const usages=computed(()=>[...new Set(items.value.flatMap(r=>r.references.map(x=>x.role)))].sort());
const facetMatch=(r:MediaRow)=>(!folder.value||folderOf(r)===folder.value)&&((!level.value&&!usage.value)||r.references.some(x=>(!level.value||x.level===level.value)&&(!usage.value||x.role===usage.value)));
const advanced=ref(false);
const facetCount=computed(()=>Number(!!folder.value)+Number(!!level.value)+Number(!!usage.value)+Number(!!tag.value));
function clearFacets(){folder.value='';level.value='';usage.value='';tag.value=''}
watch([folders,levels,usages],([f,l,u])=>{if(folder.value&&!f.includes(folder.value))folder.value='';if(level.value&&!l.includes(level.value))level.value='';if(usage.value&&!u.some(v=>v===usage.value))usage.value=''});
const hasIssues=(r:MediaRow)=>r.status==='missing'||r.status==='invalid'||r.references.some(x=>x.issues.length);
const filtered=computed(()=>items.value.filter(r=>matchesSource(r,source.value)&&facetMatch(r)&&(!tag.value||metadataFor(r)?.tags.includes(tag.value))&&(!kind.value||r.kind===kind.value)&&(!filter.value||(filter.value==='issues'?hasIssues(r):filter.value==='unreferenced'?!r.references.length:r.references.length>0))&&[r.locator,r.id,...(metadataFor(r)?.tags??[]),metadataFor(r)?.note,...r.references.map(x=>[x.title,x.chapterId,x.documentId,x.planId,x.characterName,x.level,roles[x.role]].join(' '))].join(' ').toLowerCase().includes(query.value.trim().toLowerCase())));
const pages=computed(()=>Math.max(1,Math.ceil(filtered.value.length/40)));
const visible=computed(()=>filtered.value.slice((page.value-1)*40,page.value*40));
const detail=computed(()=>visible.value.find(r=>r.id===selected.value)??visible.value[0]);
watch([query,kind,filter,source,folder,level,usage,tag],()=>{page.value=1;selected.value=''});
watch(pages,n=>page.value=Math.min(page.value,n));
watch(()=>[detail.value?.id,props.catalog],()=>{preview.value=false;previewError.value=false});
watch(()=>props.catalog,()=>{failedThumbnails.value=new Set()});
function thumbnail(r:MediaRow){return r.kind==='image'&&r.status==='present'&&r.locator.startsWith('/media/story/')&&!/[\u0000-\u001f\u007f?#%\\]/u.test(r.locator)&&!r.locator.includes('..')&&!r.locator.includes('//')&&!r.locator.split('/').includes('.')&&!failedThumbnails.value.has(r.id)}
watch(()=>[detail.value?.id,detail.value?metadataFor(detail.value)?.version:undefined],()=>{const m=detail.value&&metadataFor(detail.value);tagsDraft.value=m?.tags.join('，')??'';noteDraft.value=m?.note??'';metadataError.value=''},{immediate:true});
async function saveMetadata(){
 const row=detail.value;if(!row||row.status!=='present'||metadataBusy.value||props.busy)return;
 const path=row.locator,version=metadataFor(row)?.version??0;metadataBusy.value=true;metadataError.value='';
 try{const response=await fetch('/api/cms/story/media/metadata',{method:'POST',headers:{'Content-Type':'application/json','X-Lingo-Local-Studio':'1'},body:JSON.stringify({path,version,tags:tagsDraft.value.split(/[,，\n]/).map(v=>v.trim()).filter(Boolean),note:noteDraft.value})});const data=await response.json();if(!response.ok)throw Error(Array.isArray(data.message)?data.message.join('；'):data.message||'保存失败');localMetadata.value={...localMetadata.value,[path]:data}}catch(e){if(detail.value?.locator===path)metadataError.value=e instanceof Error?e.message:'保存失败'}finally{metadataBusy.value=false}
}
const canPreview=computed(()=>detail.value?.status==='present'&&detail.value.locator.startsWith('/media/story/')&&!/[\u0000-\u001f\u007f?#%\\]/u.test(detail.value.locator)&&!detail.value.locator.includes('..')&&detail.value.kind!=='subtitle'&&detail.value.kind!=='unknown');
function size(bytes:number|null){return bytes===null?'—':bytes<1024?bytes+' B':bytes<1048576?(bytes/1024).toFixed(1)+' KB':(bytes/1048576).toFixed(1)+' MB'}
</script>
<template>
<section class="panel media-studio">
 <div class="section-title"><div><h2>媒体素材管理</h2><p class="sub">项目素材目录、内置插画、故事历史版本、正式阅读配图及课程人物参考图引用。</p></div><button type="button" class="quiet" :disabled="busy" @click="emit('refresh')">重新扫描</button></div>
 <p v-if="!catalog" class="sub">{{busy?'正在扫描素材…':'素材目录尚未加载，请刷新。'}}</p>
 <template v-else>
  <div class="media-metrics"><div><small>素材记录</small><strong>{{items.length}}</strong></div><div><small>有内容引用</small><strong>{{items.filter(r=>r.references.length).length}}</strong></div><div><small>未发现引用{{catalog.referenceComplete?'':'（部分）'}}</small><strong>{{items.filter(r=>!r.references.length).length}}</strong></div><div><small>需检查</small><strong>{{items.filter(hasIssues).length}}</strong></div></div>
  <p class="sub">{{catalog.notice}} 已检查 {{catalog.revisionCount}} 个故事版本、{{catalog.readingCount??0}} 篇正式阅读材料、{{catalog.planCount??0}} 份课程档案。{{catalog.referenceComplete?'':'引用扫描不完整，未发现引用不能视为可删除。'}}</p>
  <div class="row media-filters"><input v-model="query" aria-label="搜索素材" placeholder="搜索文件名、路径、文章或等级"><select v-model="kind" aria-label="素材类型"><option value="">全部类型</option><option v-for="(label,key) in labels" :key="key" :value="key">{{label}}</option></select><select v-model="filter" aria-label="引用状态"><option value="">全部状态</option><option value="issues">需检查</option><option value="referenced">有引用</option><option value="unreferenced">未发现引用</option></select></div>
  <div class="row facet-toolbar"><button type="button" class="quiet" :aria-expanded="advanced" @click="advanced=!advanced">高级筛选{{facetCount?'（'+facetCount+'）':''}}</button><button v-if="facetCount" type="button" class="quiet" @click="clearFacets">清除高级筛选</button></div>
  <div v-show="advanced" class="row media-filters"><select v-model="folder" aria-label="素材目录"><option value="">全部目录</option><option v-for="f in folders" :key="f" :value="f">{{f}}</option></select><select v-model="level" aria-label="引用等级"><option value="">全部等级</option><option v-for="l in levels" :key="l" :value="l">{{l}}</option></select><select v-model="usage" aria-label="素材用途"><option value="">全部用途</option><option v-for="u in usages" :key="u" :value="u">{{roles[u]}}</option></select></div>
  <div v-show="advanced" class="row media-filters"><select v-model="tag" aria-label="自定义标签"><option value="">全部标签</option><option v-for="t in tagOptions" :key="t" :value="t">{{t}}</option></select></div>
  <nav class="source-tabs" aria-label="素材引用来源"><button v-for="tab in sources" :key="tab.id" type="button" class="quiet" :aria-pressed="source===tab.id" @click="source=tab.id">{{tab.label}} <small>{{items.filter(r=>matchesSource(r,tab.id)).length}}</small></button></nav>
  <div class="row browser-toolbar"><span class="sub">{{filtered.length}} 条匹配记录</span><div class="row" aria-label="浏览模式"><button type="button" class="quiet" :aria-pressed="view==='grid'" @click="view='grid'">网格</button><button type="button" class="quiet" :aria-pressed="view==='list'" @click="view='list'">列表</button></div></div>
  <div v-if="visible.length" class="media-workspace" :class="{'grid-workspace':view==='grid'}">
   <section class="media-index" aria-label="素材目录"><div :class="{'media-grid':view==='grid'}"><button v-for="r in visible" :key="r.id" type="button" class="quiet media-item" :class="{selected:detail===r}" :aria-pressed="detail===r" @click="selected=r.id"><template v-if="view==='grid'"><img v-if="thumbnail(r)" :src="r.locator" alt="" loading="lazy" decoding="async" @error="failedThumbnails.add(r.id)"><span v-else class="media-placeholder">{{labels[r.kind]}}</span></template><strong>{{r.locator.split('/').pop()}}</strong><small>{{labels[r.kind]}} · {{statuses[r.status]}} · {{r.references.length}} 处引用</small></button></div><div class="row"><button type="button" class="quiet" :disabled="page<=1" @click="page--">上一页</button><span class="sub">{{page}} / {{pages}}</span><button type="button" class="quiet" :disabled="page>=pages" @click="page++">下一页</button></div></section>
   <article v-if="detail" class="media-detail"><h3>{{detail.locator}}</h3><p class="sub">{{labels[detail.kind]}} · {{statuses[detail.status]}} · {{size(detail.bytes)}}</p><p v-if="folderOf(detail)" class="sub">目录：{{folderOf(detail)}}</p><StoryIllustration v-if="detail.kind==='builtin-svg'&&detail.status==='registered'" :art="detail.locator" :caption="detail.locator"/>
    <template v-if="canPreview"><button v-if="!preview" type="button" class="quiet" @click="preview=true">加载预览</button><template v-else><p v-if="previewError" role="alert">浏览器无法加载此素材，请检查部署文件及格式。</p><img v-if="detail.kind==='image'||detail.kind==='gif'" :src="detail.locator" alt="素材预览" @error="previewError=true"><video v-else-if="detail.kind==='video'" :src="detail.locator" controls preload="metadata" playsinline @error="previewError=true"/><audio v-else-if="detail.kind==='audio'" :src="detail.locator" controls preload="metadata" @error="previewError=true"/><button type="button" class="quiet" @click="preview=false;previewError=false">关闭预览</button></template></template>
    <details v-if="detail.status==='present'" :key="detail.id"><summary>素材标签与备注</summary><label>标签（逗号分隔，最多12项）<input v-model="tagsDraft" maxlength="600" :disabled="metadataBusy||busy"></label><label>备注<textarea v-model="noteDraft" maxlength="500" rows="2" :disabled="metadataBusy||busy"/></label><button type="button" class="quiet" :disabled="metadataBusy||busy" @click="saveMetadata">{{metadataBusy?'保存中…':'保存标签与备注'}}</button><p v-if="metadataError" role="alert">{{metadataError}}</p><p v-else-if="metadataFor(detail)" class="sub">已保存版本 {{metadataFor(detail)?.version}}</p></details>
    <h4>内容引用（{{detail.references.length}}）</h4><p v-if="!detail.references.length" class="sub">当前扫描未发现内容引用；其他模块或未扫描版本仍可能使用。</p>
    <div v-for="(r,i) in detail.references" :key="i" class="media-reference"><strong>{{r.title}}<template v-if="r.level"> · {{r.level}}</template></strong><span class="sub">{{roles[r.role]}}<template v-if="r.role==='character-reference'"> · {{r.characterName}}</template><template v-if="r.role==='reading-illustration'"> · {{r.paragraph===0?'开篇':'第 '+r.paragraph+' 段前'}}</template><template v-if="r.version!==null"> · V{{r.version}} · {{r.published?'已发布':'草稿'}} · 第 {{r.scene}} 幕</template></span><span v-for="issue in r.issues" :key="issue" class="sub">{{issue}}</span><RouterLink v-if="r.documentId" :to="{name:'reading',query:{document:r.documentId}}">打开阅读材料</RouterLink><button v-if="r.chapterId&&r.revisionId" type="button" class="quiet" :disabled="busy" @click="emit('open-revision',r.chapterId,r.revisionId)">打开引用版本</button></div>
   </article>
  </div><div v-else class="media-empty"><p class="sub">当前没有匹配素材。</p><button type="button" class="quiet" @click="query='';kind='';filter='';source='all';clearFacets()">清除筛选</button></div>
  <p class="sub">文件维护目录：apps/web/public/media/story/。图片、GIF、视频、音频及 SRT/VTT 文件可盘点；故事编辑器当前支持图片、GIF、视频及静态封面。浏览器临时导入的精听音视频和字幕不在项目文件目录。本页支持标签与备注维护及引用检查，不删除或覆盖素材。</p>
 </template>
</section>
</template>
<style scoped>
.media-studio{min-width:0}.media-metrics{display:grid;grid-template-columns:repeat(auto-fit,minmax(125px,1fr));gap:8px;margin:12px 0}.media-metrics>div{display:grid;gap:5px;padding:10px;border:1px solid #8884;border-radius:8px}.media-metrics strong{font-size:22px}.media-filters{flex-wrap:wrap;margin:12px 0}.media-filters input{flex:1;min-width:150px}.media-workspace{display:grid;grid-template-columns:minmax(180px,280px) minmax(0,1fr);gap:16px}.media-index{max-height:680px;overflow:auto}.media-item.quiet{display:grid;gap:4px;width:100%;text-align:left;background:transparent;color:inherit;white-space:normal;overflow-wrap:anywhere;border-bottom:1px solid #8884;padding:10px}.media-item.selected{background:#5268d815;color:#4056bd}.media-item small{font-weight:400;opacity:.8}.media-detail{min-width:0;overflow-wrap:anywhere}.media-detail img,.media-detail video{display:block;max-width:100%;max-height:360px;margin:10px 0}.media-detail audio{max-width:100%}.media-reference{display:grid;gap:4px;border-top:1px solid #8884;padding:10px 0}.media-reference button{justify-self:start}.media-index .row{flex-wrap:wrap}@media(max-width:850px){.media-workspace{grid-template-columns:1fr}.media-index{max-height:300px}}
.source-tabs{display:flex;gap:4px;flex-wrap:wrap;border-bottom:1px solid #8884;padding-bottom:6px}.source-tabs button[aria-pressed="true"],.browser-toolbar button[aria-pressed="true"]{font-weight:600;box-shadow:inset 0 -2px currentColor}.source-tabs small{opacity:.7}.browser-toolbar{justify-content:space-between;flex-wrap:wrap;margin:8px 0}.grid-workspace{grid-template-columns:minmax(0,3fr) minmax(220px,2fr)}.media-grid{display:grid;grid-template-columns:repeat(auto-fill,minmax(130px,1fr));gap:8px}.media-grid .media-item{border:1px solid #8884;border-radius:8px;align-content:start;min-width:0}.media-grid .media-item.selected{outline:2px solid currentColor;outline-offset:-2px}.media-grid img,.media-placeholder{width:100%;aspect-ratio:4/3;object-fit:cover;border-radius:4px}.media-placeholder{display:grid;place-items:center;background:#8881;font-weight:400}.media-empty{padding:20px;text-align:center}@media(max-width:850px){.grid-workspace{grid-template-columns:1fr}.grid-workspace .media-index{max-height:420px}}.facet-toolbar{flex-wrap:wrap;margin-bottom:6px}.media-filters select{max-width:100%;min-width:0}</style>
