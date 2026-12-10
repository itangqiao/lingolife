<script setup lang="ts">
import {ref,watch} from 'vue';
type Row={id:string;text:string;meaning:string;part:string;mastery:string;rank:number|null;lookups:number;dueAt:string|null;pendingSenses:number;pendingCollocations:number;state:string};
type Pool={asOf:string;snapshotId:string|null;budget:number;left:number;summary:{total:number;reading:number;ready:number;due:number;depth:number;missing:number;cooling:number};total:number;items:Row[];recommendedIds:string[]};
const props=defineProps<{blocked:boolean;revision:string}>();
const emit=defineEmits<{start:[]}>();
const open=ref(false),busy=ref(false),error=ref(''),filter=ref('all'),page=ref(1),pool=ref<Pool|null>(null);
const labels:Record<string,string>={due:'到期复现',ready:'新词可学',depth:'待学义项或搭配',missing:'待补释义',cooling:'暂缓中',handled:'今日已处理',known:'词头已认识'};
let request=0;
async function load(next=1){
 const current=++request;busy.value=true;error.value='';page.value=next;
 try{const response=await fetch('/api/vocabulary/breadth/pool?'+new URLSearchParams({filter:filter.value,page:String(next)}));if(!response.ok)throw Error('无法读取高价值词汇池');const result=await response.json() as Pool;if(current===request)pool.value=result}
 catch(e){if(current===request)error.value=e instanceof Error?e.message:'读取失败'}finally{if(current===request)busy.value=false}
}
function toggle(){open.value=!open.value;if(open.value)void load(1)}
watch(()=>props.revision,()=>{if(open.value)void load(1)});
</script>
<template><section class="panel personal-pool" data-breadth-detail><div class="row"><h2>个人高价值词汇池</h2><button class="quiet" :aria-expanded="open" @click="toggle">{{open?'收起':'展开词汇池'}}</button></div>
<template v-if="open"><p class="sub">自动汇集已有个人词条的近30日阅读查词、OANC书面前万词待学词头、到期复现及已建待学义项与搭配。按到期、可学新词优先，其次实际查词次数及词头排名；已认识词头与待学义项分开处理。</p><div class="row pool-controls"><label>范围 <select v-model="filter" :disabled="busy" @change="load(1)"><option value="all">全部</option><option value="reading">阅读查词</option><option value="ready">可学词头</option><option value="depth">待学义项与搭配</option><option value="missing">缺释义</option><option value="cooling">暂缓中</option></select></label><button class="quiet" :disabled="busy" @click="load(1)">刷新</button></div><p v-if="error" class="notice error" role="alert">{{error}}</p><p v-if="busy" role="status">更新中…</p>
<template v-if="pool"><div class="pool-metrics"><span>共 {{pool.summary.total}} 词条</span><span>阅读查词 {{pool.summary.reading}}</span><span>可学 {{pool.summary.ready}}（到期 {{pool.summary.due}}）</span><span>待学义项/搭配词头 {{pool.summary.depth}}</span><span>缺释义 {{pool.summary.missing}}</span><span>暂缓 {{pool.summary.cooling}}</span></div>
<p v-if="!pool.snapshotId" class="sub">当前无书面词频快照，仍可按实际查词与学习记录推荐。</p><div class="row"><button :disabled="blocked||busy||!!error||!pool.recommendedIds.length" @click="emit('start')">开始高价值词头批次（{{pool.recommendedIds.length}} 项）</button><span class="sub">今日剩余预算 {{pool.left}} · 组批时重新读取最新状态</span></div>
<p class="sub">专项待学内容请在下方专项速览确认；待补释义词条可在下方快速补全工作台处理；未收录的阅读词可通过阅读点词自动收录或阅读雷达收藏。</p><p v-if="!pool.total&&!busy" class="sub">此范围暂无词条。</p><article v-for="row in pool.items" :key="row.id" class="pool-row"><div class="row"><strong>{{row.text}}</strong><span class="sub">{{labels[row.state]||row.state}}</span><span v-if="row.rank!==null" class="sub">#{{row.rank}}</span></div><p>{{row.part}} {{row.meaning||'待补释义'}}</p><p class="sub">近30日查词 {{row.lookups}} 次 · 待学义项 {{row.pendingSenses}} · 待学搭配 {{row.pendingCollocations}}<template v-if="row.state==='cooling'&&row.dueAt"> · {{new Date(row.dueAt).toLocaleString()}} 后复现</template></p></article><div v-if="pool.total>30" class="row"><button class="quiet" :disabled="busy||page<=1" @click="load(page-1)">上一页</button><span>{{page}} / {{Math.ceil(pool.total/30)}}</span><button class="quiet" :disabled="busy||page*30>=pool.total" @click="load(page+1)">下一页</button></div></template></template></section></template>
<style scoped>.personal-pool{display:grid;gap:9px}.personal-pool h2,.personal-pool p{margin:0}.pool-controls,.pool-metrics{display:flex;flex-wrap:wrap;gap:10px;align-items:center}.pool-controls label{display:flex;gap:5px;align-items:center}.pool-metrics{font-size:.85rem}.pool-row{display:grid;gap:4px;padding:9px 0;border-top:1px solid #8883}.pool-row .row{flex-wrap:wrap}.pool-row p{overflow-wrap:anywhere}</style>
