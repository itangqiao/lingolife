<script setup lang="ts">
import {computed,ref,watch,onMounted} from 'vue';
import {reviewStudioCandidate} from '../../model/studio-candidate';
import type {CreationLevel} from '../../catalog/model/studio-library';
const props=defineProps<{assetId:string;raw:string;level:CreationLevel;saved:boolean;disabled:boolean}>();
const emit=defineEmits<{busy:[value:boolean]}>();
type Revision={id:string;version:number;title:string;level:string;createdAt:string;publishedAt:string|null;digest:string};
const revisions=ref<Revision[]>([]),loaded=ref(false),busy=ref(false),error=ref(''),notice=ref(''),confirmed=ref(false),stagedRaw=ref(''),stagedVersion=ref<number|null>(null);
const candidate=computed(()=>reviewStudioCandidate(props.raw,'exercise',props.level).candidate);
const latest=computed(()=>revisions.value[0]);
const synced=computed(()=>props.saved&&stagedRaw.value===props.raw&&stagedVersion.value!==null&&latest.value?.version===stagedVersion.value);
watch(()=>[props.raw,props.level,props.saved],()=>{confirmed.value=false;stagedRaw.value='';stagedVersion.value=null},{flush:'sync'});
async function request<T>(path:string,body?:unknown):Promise<T>{
 const response=await fetch('/api/cms/story/exercise/'+path,{method:body===undefined?'GET':'POST',headers:{'Content-Type':'application/json','X-Lingo-Local-Studio':'1'},...(body===undefined?{}:{body:JSON.stringify(body)})});
 const data=await response.json().catch(()=>null);if(!response.ok)throw Error(Array.isArray(data?.message)?data.message.join('；'):data?.message||'练习版本操作失败');return data;
}
async function load(){revisions.value=await request<Revision[]>(encodeURIComponent(props.assetId)+'/revisions');loaded.value=true}
async function run(fn:()=>Promise<void>){
 if(busy.value||props.disabled)return;
 busy.value=true;emit('busy',true);error.value='';notice.value='';
 try{await fn()}catch(e){error.value=e instanceof Error?e.message:'操作失败'}finally{busy.value=false;emit('busy',false)}
}
onMounted(()=>void run(load));
function stage(){
 if(!loaded.value||!candidate.value||!props.saved)return;
 void run(async()=>{
  const raw=props.raw;
  const row=await request<Revision&{unchanged:boolean}>('revisions',{assetId:props.assetId,raw,level:props.level,expectedVersion:latest.value?.version??0});
  await load();
  stagedRaw.value=raw;stagedVersion.value=row.version;confirmed.value=false;
  notice.value=row.unchanged?'相同内容已存在，复用当前版本。':'已保存数据库草稿 V'+row.version;
 });
}
function publish(){
 if(!synced.value||!confirmed.value||latest.value?.publishedAt||!window.confirm('发布当前练习版本？已有版本仍保留，练习中心展示最新已发布版本。'))return;
 void run(async()=>{
  const version=stagedVersion.value;
  await request(encodeURIComponent(props.assetId)+'/publish',{version,confirmed:true});
  await load();confirmed.value=false;notice.value='练习 V'+version+' 已发布。';
 });
}
</script>
<template>
<section class="exercise-revisions">
 <div class="section-title"><div><h3>练习版本与发布</h3><p class="sub">保存数据库草稿后，人工核对并发布；已有版本和当前候选原文保留。</p></div><button type="button" class="quiet" :disabled="disabled||busy" @click="run(load)">刷新版本</button></div>
 <p v-if="error" role="alert">{{error}}</p><p v-if="notice" class="sub" role="status">{{notice}}</p>
 <p v-if="!candidate||!saved" class="sub">请先完成结构检查及候选修订保存。</p>
 <button type="button" :disabled="disabled||busy||!loaded||!candidate||!saved" @click="stage">保存 / 匹配数据库草稿</button>
 <template v-if="synced&&!latest?.publishedAt"><label class="revision-confirm"><input v-model="confirmed" type="checkbox" :disabled="disabled||busy">已核对题干、所有答案、解释和目标等级</label><button type="button" :disabled="disabled||busy||!confirmed" @click="publish">发布当前版本</button></template>
 <p v-if="loaded&&!revisions.length" class="sub">暂无数据库版本。</p>
 <div v-for="r in revisions" :key="r.id" class="revision-row"><strong>V{{r.version}} · {{r.title}}</strong><span class="sub">{{r.level}} · {{r.publishedAt?'已发布':'草稿'}} · {{new Date(r.createdAt).toLocaleString()}}</span></div>
 <RouterLink v-if="revisions.some(r=>r.publishedAt)" :to="{name:'practice'}">前往练习中心 →</RouterLink>
 <p class="sub">正式练习只读取已发布版本；草稿不会进入练习中心。最近最多展示 50 个版本。</p>
</section>
</template>
<style scoped>
.exercise-revisions{border:1px solid #8884;border-radius:8px;padding:12px;margin:12px 0}.revision-row{display:grid;gap:4px;border-bottom:1px solid #8884;padding:10px 0;overflow-wrap:anywhere}.revision-confirm{display:flex!important;align-items:center;gap:8px}.revision-confirm input{width:auto!important}
</style>
