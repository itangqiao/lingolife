<script setup lang="ts">
import {computed,ref,watch} from 'vue';
type Snapshot={id:string;unit:string;_count:{entries:number}};
type Gloss={part:string;meaning:string;snapshotId:string;sourceLine:string};
type Association={snapshotId:string;headword:string;pos:string;relation:string;partner:string;count:number;logDice:number};
type Row={id:string;text:string;meaning:string;rank:number;hasDictionary:boolean;hasCorpus:boolean;activeSenses:{id:string;part:string;meaning:string;mastery:string}[];unlearnedSenses:number;missingGlosses:number;missingAssociations:number;glosses:Gloss[];associations:Association[]};
type Result={total:number;summary:{ranked:number;known:number;unbuilt:number;withGlossGaps:number;withAssociationGaps:number;withoutDictionary:number;withoutCorpus:number;unlearnedSenses:number};items:Row[]};
const props=defineProps<{snapshots:Snapshot[]}>();
const emit=defineEmits<{refresh:[]}>();
const open=ref(false),snapshotId=ref(''),band=ref(1),filter=ref('all'),minimum=ref(10),page=ref(1),busy=ref(false),error=ref(''),notice=ref(''),result=ref<Result|null>(null);
const lemmas=computed(()=>props.snapshots.filter(s=>s.unit==='lemma'));
const bands=computed(()=>Math.min(10,Math.max(1,Math.ceil((lemmas.value.find(s=>s.id===snapshotId.value)?._count.entries??1000)/1000))));
const draft=ref<{row:Row;gloss?:Gloss;association?:Association;part:string;meaning:string;example:string;senseId:string;phrase:string}|null>(null);
async function api<T>(path:string,body?:unknown):Promise<T>{const r=await fetch('/api'+path,body===undefined?undefined:{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify(body)});const data=await r.json();if(!r.ok)throw Error(Array.isArray(data.message)?data.message.join('；'):data.message||'请求失败');return data}
async function load(next=1){
 if(busy.value||draft.value||!snapshotId.value)return;busy.value=true;error.value='';result.value=null;page.value=next;
 try{result.value=await api<Result>('/vocabulary/breadth/gaps?'+new URLSearchParams({snapshotId:snapshotId.value,band:String(band.value),filter:filter.value,minimum:String(minimum.value),page:String(next)}))}catch(e){error.value=e instanceof Error?e.message:'读取失败'}finally{busy.value=false}
}
function toggle(){open.value=!open.value;if(open.value&&!snapshotId.value)snapshotId.value=lemmas.value[0]?.id??'';if(open.value&&!result.value)void load()}
watch([snapshotId,band,filter,minimum],()=>{result.value=null;page.value=1});
function chooseGloss(row:Row,gloss:Gloss){draft.value={row,gloss,part:gloss.part,meaning:gloss.meaning,example:'',senseId:'',phrase:''};notice.value='';error.value=''}
function chooseAssociation(row:Row,association:Association){draft.value={row,association,part:'',meaning:'',example:'',senseId:row.activeSenses.length===1?row.activeSenses[0].id:'',phrase:''};notice.value='';error.value=''}
async function save(){
 const d=draft.value;if(!d||busy.value||!d.meaning.trim()||d.gloss&&!d.part.trim()||d.association&&(!d.senseId||!d.phrase.trim()))return;
 busy.value=true;error.value='';
 try{
  if(d.gloss)await api('/words/'+encodeURIComponent(d.row.id)+'/senses',{part:d.part,meaning:d.meaning,example:d.example});
  else if(d.association)await api('/words/'+encodeURIComponent(d.row.id)+'/corpus-collocations/save',{snapshotId:d.association.snapshotId,pos:d.association.pos,relation:d.association.relation,partner:d.association.partner,senseId:d.senseId,phrase:d.phrase,meaning:d.meaning});
  draft.value=null;notice.value='已保存至个人词汇资料，待专项速览确认掌握。';emit('refresh');
 }catch(e){error.value=e instanceof Error?e.message:'保存失败'}finally{busy.value=false}
 if(!draft.value)await load(1);
}
defineExpose({allowLeave:()=>!busy.value&&(!draft.value||window.confirm('离开缺口审核？未保存草稿将丢失。'))});
</script>
<template><section class="panel gap-panel" data-breadth-detail>
<div class="row"><h2>高频词汇缺口发现</h2><button class="quiet" :disabled="busy" @click="toggle">{{open?'收起':'展开缺口分析'}}</button></div>
<template v-if="open">
<p class="sub">优先检查已经认识的书面高频词头。词典释义组及语料关联为待核对候选，按词头频率排序；相同词性与释义、已归档记录及已收藏语料证据会被排除。语义近似或手工搭配仍需人工判断。来源未导入的词头单独统计。</p>
<p v-if="!lemmas.length" class="sub">请先导入 OANC 书面词头数据。</p>
<div v-else class="row gap-controls"><label>词频来源 <select v-model="snapshotId" :disabled="busy||!!draft" @change="band=1"><option v-for="s in lemmas" :key="s.id" :value="s.id">OANC · {{s.id.slice(-8)}}</option></select></label><label>词头梯度 <select v-model.number="band" :disabled="busy||!!draft"><option v-for="n in bands" :key="n" :value="n">{{(n-1)*1000+1}}–{{n*1000}}</option></select></label><label>缺口类型 <select v-model="filter" :disabled="busy||!!draft"><option value="all">全部</option><option value="sense">词典释义候选</option><option value="collocation">语料关联候选</option><option value="unbuilt">未建个人义项</option></select></label><label>最少共现 <select v-model.number="minimum" :disabled="busy||!!draft"><option v-for="n in [3,10,20]" :key="n" :value="n">{{n}} 次</option></select></label><button :disabled="busy||!!draft||!snapshotId" @click="load(1)">分析</button></div>
<p v-if="busy" role="status">读取或保存中…</p><p v-if="error" role="alert" class="notice error">{{error}}</p><p v-if="notice" role="status">{{notice}}</p>
<template v-if="result"><div class="gap-metrics"><span>已认识 {{result.summary.known}} / {{result.summary.ranked}}</span><span>未建义项 {{result.summary.unbuilt}}</span><span>有释义候选 {{result.summary.withGlossGaps}}</span><span>有搭配候选 {{result.summary.withAssociationGaps}}</span><span>缺词典证据 {{result.summary.withoutDictionary}}</span><span>缺语料证据 {{result.summary.withoutCorpus}}</span><span>已建待学义项 {{result.summary.unlearnedSenses}}</span></div>
<p v-if="!result.total" class="sub">此范围暂无匹配缺口。</p>
<article v-for="row in result.items" :key="row.id" class="gap-row"><strong>#{{row.rank}} · {{row.text}}</strong><p class="sub">{{row.meaning||'词头未填释义'}} · 已建 {{row.activeSenses.length}} 个义项 · 待学 {{row.unlearnedSenses}} 个</p><details v-if="row.activeSenses.length"><summary>已建义项</summary><p v-for="s in row.activeSenses" :key="s.id">{{s.part}} {{s.meaning}}</p></details>
<div v-if="row.glosses.length"><p class="sub">ECDICT 释义组候选 {{row.missingGlosses}} 项</p><div v-for="g in row.glosses" :key="g.part+g.meaning" class="row candidate"><span>{{g.part}} {{g.meaning}} <small class="sub">· {{g.snapshotId.slice(-8)}}</small></span><button class="quiet" :disabled="busy||!!draft" @click="chooseGloss(row,g)">审核建卡</button></div></div>
<div v-if="row.associations.length"><p class="sub">OANC 关联候选 {{row.missingAssociations}} 项 · 展示共现次数最高的 3 项</p><div v-for="a in row.associations" :key="a.pos+a.relation+a.partner" class="row candidate"><span>{{a.headword}} · {{a.partner}} <small class="sub">{{a.pos}} / {{a.relation}} · {{a.count}} 次 · logDice {{a.logDice.toFixed(2)}}</small></span><button class="quiet" :disabled="busy||!!draft||!row.activeSenses.length" @click="chooseAssociation(row,a)">审核收藏</button></div><p v-if="!row.activeSenses.length" class="sub">先创建具体个人义项，再收藏相关搭配。</p></div>
<form v-if="draft?.row.id===row.id" class="gap-draft" @submit.prevent="save"><strong>人工确认 {{row.text}} 的学习资料</strong><p v-if="draft.gloss" class="sub">{{draft.gloss.sourceLine}} · 保留或手动调整释义组</p><template v-if="draft.gloss"><label>词性 <input v-model="draft.part" maxlength="100" required></label><label>例句（可稍后补充） <textarea v-model="draft.example" maxlength="4000"></textarea></label></template><template v-else><p class="sub">语料关联仅为参考，请自行输入实际搭配、词形及冠词。</p><label>所属义项 <select v-model="draft.senseId" required><option value="">请选择</option><option v-for="s in row.activeSenses" :key="s.id" :value="s.id">{{s.part}} {{s.meaning}}</option></select></label><label>真实搭配 <input v-model="draft.phrase" maxlength="200" required></label></template><label>中文释义 <textarea v-model="draft.meaning" :maxlength="draft.gloss?2000:1000" required></textarea></label><div class="row"><button :disabled="busy">确认保存为生词资料</button><button type="button" class="quiet" :disabled="busy" @click="draft=null">取消</button></div></form></article>
<div v-if="result.total>20" class="row"><button :disabled="busy||!!draft||page<=1" @click="load(page-1)">上一页</button><span>{{page}} / {{Math.ceil(result.total/20)}}</span><button :disabled="busy||!!draft||page*20>=result.total" @click="load(page+1)">下一页</button></div></template>
<p class="sub"><a href="https://github.com/skywind3000/ECDICT" target="_blank" rel="noopener noreferrer">ECDICT</a> · <a href="https://lingevo.com/resources/" target="_blank" rel="noopener noreferrer">Lingevo / OANC</a>。候选只反映资料缺口，不推断真实未知义项或自动升星。</p>
</template></section></template>
<style scoped>.gap-panel{display:grid;gap:10px}.gap-panel h2,.gap-panel p{margin:0}.gap-controls{flex-wrap:wrap}.gap-controls label{display:flex;align-items:center;gap:5px}.gap-metrics{display:flex;flex-wrap:wrap;gap:12px;font-size:.85rem}.gap-row{border-top:1px solid #8883;padding:12px 0;display:grid;gap:6px}.candidate{justify-content:space-between;flex-wrap:wrap;padding:4px 0}.gap-draft{display:grid;gap:8px;padding:12px;border:1px solid #8883;border-radius:8px}.gap-draft label{display:grid;gap:4px}.gap-draft input,.gap-draft textarea,.gap-draft select{width:100%;box-sizing:border-box}</style>
