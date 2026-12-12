<script setup lang="ts">
import {computed,onMounted,ref,watch} from 'vue';
import {studioLibraryKey,decodeStudioLibrary} from '../../catalog/model/studio-library';
import type {StudioTab} from '../../model/content-studio';
type Collection='database'|'fixedContent'|'fixedTraining'|'media';
type CountSource={collection:Collection;id:string};
type CountRow={id:string;label:string;total:number;note?:string};
type RegistryRow={id:string;label:string;scope:string;storage:string;status:string;priority:'P0'|'P1'|'P2';sourceFiles:string[];databaseModels:string[];relatedHistoryModels?:string[];countSources?:CountSource[];consumers:string[];currentEntry:string;currentCapabilities:string[];gaps:string[];historyPolicy:string};
type Inventory={asOf:string;registrySummary:{total:number;byStatus:Record<string,number>;byPriority:Record<string,number>};registry:RegistryRow[];database:CountRow[];fixedContent:CountRow[];fixedTraining:CountRow[];media:CountRow[];mediaScanComplete:boolean};
const props=defineProps<{inventory:Inventory|null;busy:boolean;error:string}>();
const emit=defineEmits<{refresh:[];navigate:[tab:StudioTab]}>();
const query=ref(''),status=ref('all'),priority=ref('all'),selectedId=ref('reading-lab-fixed');
const localLibrary=ref<{sessions:number;assets:number;error:string}|null>(null);
onMounted(()=>{try{const library=decodeStudioLibrary(window.localStorage.getItem(studioLibraryKey));localLibrary.value={sessions:library.sessions.length,assets:library.assets.length,error:''}}catch(error){localLibrary.value={sessions:0,assets:0,error:error instanceof Error?error.message:'本机资料库读取失败'}}});
const statusOptions=[{value:'all',label:'全部状态'},{value:'cms-managed',label:'CMS 已管理'},{value:'partially-managed',label:'部分管理'},{value:'code-managed',label:'源码管理'},{value:'database-unmanaged',label:'数据库未接入 CMS'},{value:'metadata-only',label:'仅管理元数据'},{value:'local-only',label:'本机候选'},{value:'managed-outside-cms',label:'独立入口管理'}];
const statusLabels:Record<string,string>={'cms-managed':'CMS 已管理','partially-managed':'部分管理','code-managed':'源码管理','database-unmanaged':'数据库未接入 CMS','metadata-only':'仅管理元数据','local-only':'本机候选','managed-outside-cms':'独立入口管理'};
const storageLabels:Record<string,string>={postgres:'PostgreSQL',typescript:'TypeScript',filesystem:'文件系统','local-storage':'浏览器本机',csv:'CSV',mixed:'混合来源'};
const scopeLabels:Record<string,string>={curriculum:'正式课程',reference:'参考数据','learner-authored':'用户自建',media:'媒体素材'};
const targets:Record<string,StudioTab>={'personal-vocabulary':'banks','shared-lexicon':'dictionary','story-chapters':'edit','fixed-training':'training','media-files':'assets','ai-candidate-library':'assistant','reference-corpora':'dictionary'};
const rows=computed(()=>{const list=props.inventory?.registry??[];const q=query.value.trim().toLowerCase();return list.filter(row=>(status.value==='all'||row.status===status.value)&&(priority.value==='all'||row.priority===priority.value)&&(!q||[row.label,row.id,row.currentEntry,...row.sourceFiles,...row.databaseModels,...row.consumers,...row.gaps].join(' ').toLowerCase().includes(q))).sort((a,b)=>a.priority.localeCompare(b.priority)||a.label.localeCompare(b.label,'zh-CN'))});
const selected=computed(()=>rows.value.find(row=>row.id===selectedId.value)??rows.value[0]??null);
watch(rows,value=>{if(!value.some(row=>row.id===selectedId.value))selectedId.value=value[0]?.id||''});
function collectionRows(source:CountSource):CountRow[]{const inventory=props.inventory;if(!inventory)return[];return inventory[source.collection]??[]}
function counts(row:RegistryRow){return (row.countSources??[]).flatMap(source=>{const found=collectionRows(source).find(item=>item.id===source.id);return found?[found]:[]})}
function countLabel(row:RegistryRow){if(row.id==='ai-candidate-library'){const local=localLibrary.value;return local?local.error?'本机资料库读取失败':'本机 '+local.sessions+' 个会话 · '+local.assets+' 份候选':'读取本机资料库…'}const items=counts(row);return items.length?items.map(item=>item.label+' '+item.total.toLocaleString('zh-CN')).join(' · '):'未纳入数量统计'}
function openEntry(row:RegistryRow){const target=targets[row.id];if(target)emit('navigate',target)}
function clearFilters(){query.value='';status.value='all';priority.value='all'}
</script>
<template>
<section class="asset-registry" aria-label="内容资产注册表">
 <header class="registry-heading"><div><h3>内容资产注册表</h3><p>按来源盘点全部内容族，区分正式教材、参考数据、用户自建内容与学习历史。</p></div><button type="button" class="quiet" :disabled="busy" @click="emit('refresh')">{{busy?'读取中…':'刷新清单'}}</button></header>
 <p v-if="error" class="registry-error" role="alert">{{error}}</p>
 <div v-if="inventory" class="registry-summary">
  <div><strong>{{inventory.registrySummary.total}}</strong><span>资产族</span></div>
  <div><strong>{{inventory.registrySummary.byPriority.P0??0}}</strong><span>P0 待补齐</span></div>
  <div><strong>{{inventory.registrySummary.byStatus['code-managed']??0}}</strong><span>源码管理</span></div>
  <div><strong>{{inventory.registrySummary.byStatus['database-unmanaged']??0}}</strong><span>数据库未接入</span></div>
 </div>
 <div class="registry-toolbar">
  <input v-model="query" aria-label="搜索内容资产" placeholder="搜索资产、来源、消费者或缺口">
  <select v-model="status" aria-label="按管理状态筛选"><option v-for="item in statusOptions" :key="item.value" :value="item.value">{{item.label}}</option></select>
  <select v-model="priority" aria-label="按优先级筛选"><option value="all">全部优先级</option><option value="P0">P0 · 必须补齐</option><option value="P1">P1 · 后续完善</option><option value="P2">P2 · 已有入口</option></select>
  <button type="button" class="quiet" @click="clearFilters">清除筛选</button>
 </div>
 <div v-if="inventory" class="registry-layout">
  <div class="registry-table-wrap" role="region" aria-label="内容资产清单，可横向滚动" tabindex="0">
   <table class="registry-table"><thead><tr><th>内容资产族</th><th>存储来源</th><th>管理状态</th><th>优先级</th><th>当前数量</th></tr></thead>
    <tbody><tr v-for="row in rows" :key="row.id" :class="{selected:selected?.id===row.id}" @click="selectedId=row.id">
     <td><button type="button" class="registry-row-title" :aria-pressed="selected?.id===row.id" @click.stop="selectedId=row.id">{{row.label}}</button><span class="registry-row-id">{{row.id}}</span></td>
     <td>{{storageLabels[row.storage]||row.storage}}</td><td>{{statusLabels[row.status]||row.status}}</td><td><span :class="'priority-'+row.priority.toLowerCase()">{{row.priority}}</span></td><td class="registry-count">{{countLabel(row)}}</td>
    </tr><tr v-if="!rows.length"><td colspan="5" class="registry-empty">当前筛选范围没有匹配的资产。</td></tr></tbody>
   </table>
  </div>
  <aside v-if="selected" class="registry-detail" aria-label="资产族详情">
   <header><div><h4>{{selected.label}}</h4><p>{{selected.id}} · {{scopeLabels[selected.scope]||selected.scope}}</p></div><span :class="'priority-'+selected.priority.toLowerCase()">{{selected.priority}}</span></header>
   <section><h5>当前管理入口</h5><p>{{selected.currentEntry}}</p><button v-if="targets[selected.id]" type="button" @click="openEntry(selected)">打开现有入口</button><span v-else class="registry-missing">尚无完整管理入口</span></section>
   <section><h5>数量明细</h5><p v-for="item in counts(selected)" :key="item.id">{{item.label}}：<strong>{{item.total.toLocaleString('zh-CN')}}</strong><small v-if="item.note">{{item.note}}</small></p><p v-if="!counts(selected).length">当前未提供可靠数量；本机候选与前端静态素材需要各自的来源适配器。</p></section>
   <section><h5>内容来源</h5><ul><li v-for="file in selected.sourceFiles" :key="file"><code>{{file}}</code></li><li v-for="model in selected.databaseModels" :key="model">数据库：{{model}}</li></ul></section>
   <section v-if="selected.relatedHistoryModels?.length"><h5>关联学习历史（只读）</h5><p>{{selected.relatedHistoryModels.join('、')}}</p></section>
   <section><h5>内容消费者</h5><p>{{selected.consumers.join('、')}}</p></section>
   <section><h5>当前能力</h5><ul><li v-for="item in selected.currentCapabilities" :key="item">{{item}}</li></ul></section>
   <section><h5>管理缺口</h5><ul><li v-for="item in selected.gaps" :key="item">{{item}}</li></ul></section>
   <section><h5>历史保护策略</h5><p>{{selected.historyPolicy}}</p></section>
  </aside>
 </div>
 <div v-else class="registry-loading">{{busy?'正在读取内容资产注册表…':'暂无资产清单，请刷新重试。'}}</div>
 <footer v-if="inventory" class="registry-footnote">统计时间：{{new Date(inventory.asOf).toLocaleString('zh-CN')}}。各实体数量存在子集与交叉关系，禁止直接相加为覆盖率。媒体文件按 API 可见目录扫描，扫描状态：{{inventory.mediaScanComplete?'完整':'受限'}}；AI 候选数量来自当前浏览器本机资料库，不代表其他设备。</footer>
</section>
</template>
<style scoped>
.asset-registry{min-width:0;font-size:14px}.registry-heading{display:flex;align-items:flex-start;justify-content:space-between;gap:12px}.registry-heading h3{font-size:16px;margin:0 0 4px}.registry-heading p{margin:0;color:#667085}.registry-error{color:#b42318}.registry-summary{display:grid;grid-template-columns:repeat(4,minmax(0,1fr));border:1px solid #e2e5e9;border-radius:7px;margin:12px 0;overflow:hidden}.registry-summary>div{padding:9px 12px;border-right:1px solid #e2e5e9;display:flex;align-items:baseline;gap:8px}.registry-summary>div:last-child{border:0}.registry-summary strong{font-size:20px;font-variant-numeric:tabular-nums}.registry-summary span{color:#667085}.registry-toolbar{display:flex;gap:7px;flex-wrap:wrap;margin:10px 0}.registry-toolbar input{flex:1 1 220px;min-width:160px}.registry-toolbar input,.registry-toolbar select,.registry-toolbar button{min-height:34px;padding:6px 9px;font-size:13px;border:1px solid #d8dde5;border-radius:5px;background:#fff}.registry-layout{display:grid;grid-template-columns:minmax(0,1.25fr) minmax(300px,.85fr);gap:12px;align-items:start}.registry-table-wrap{min-width:0;overflow:auto;border:1px solid #e2e5e9;border-radius:6px}.registry-table{width:100%;min-width:720px;border-collapse:collapse;text-align:left;font-size:13px}.registry-table th,.registry-table td{padding:9px 10px;border-bottom:1px solid #e9ecf0;vertical-align:top}.registry-table th{background:#f7f8fa;color:#667085;font-weight:500;white-space:nowrap}.registry-table tr.selected{background:#f2f5ff}.registry-table tbody tr{cursor:pointer}.registry-row-title{display:block;padding:0;border:0;background:transparent;color:#263b86;font:inherit;font-weight:600;text-align:left;cursor:pointer}.registry-row-id{display:block;color:#77808e;font-size:12px;margin-top:2px}.registry-count{min-width:180px;line-height:1.55;font-variant-numeric:tabular-nums}.registry-empty{text-align:center;padding:28px!important;color:#667085}.registry-layout>aside.registry-detail{width:auto;min-width:0;flex-shrink:1;display:block;gap:0;border:1px solid #e2e5e9;border-radius:6px;padding:12px;overflow-wrap:anywhere}.registry-layout>aside.registry-detail p,.registry-layout>aside.registry-detail small{display:block}.registry-detail>header{display:flex;justify-content:space-between;gap:8px;align-items:flex-start;border-bottom:1px solid #e9ecf0;padding-bottom:9px}.registry-detail h4{font-size:16px;margin:0}.registry-detail header p{font-size:12px;color:#667085;margin:3px 0 0}.registry-detail section{padding:9px 0;border-bottom:1px solid #edf0f3}.registry-detail section:last-child{border-bottom:0}.registry-detail h5{font-size:13px;margin:0 0 5px}.registry-detail p{margin:3px 0;line-height:1.55}.registry-detail ul{margin:4px 0;padding-left:18px;line-height:1.6}.registry-detail code{font-size:12px;overflow-wrap:anywhere}.registry-detail small{display:block;color:#667085;font-size:12px}.registry-detail button{margin-top:5px;min-height:30px;padding:4px 9px;border:1px solid #cbd3e4;border-radius:5px;background:#fff;color:#344dbb}.registry-missing{display:inline-block;margin-top:5px;color:#9a5b14}.registry-footnote{margin-top:10px;color:#667085;font-size:12px;line-height:1.55}.registry-loading{padding:24px;text-align:center;color:#667085}.priority-p0{color:#b54708;font-weight:600}.priority-p1{color:#475467;font-weight:600}.priority-p2{color:#667085;font-weight:600}@media(max-width:1050px){.registry-layout{grid-template-columns:minmax(0,1fr)}.registry-detail{max-width:none}}@media(max-width:620px){.registry-summary{grid-template-columns:repeat(2,minmax(0,1fr))}.registry-summary>div:nth-child(2){border-right:0}.registry-summary>div:nth-child(-n+2){border-bottom:1px solid #e2e5e9}.registry-heading{align-items:center}.registry-toolbar input{flex-basis:100%}}
</style>
