<script setup lang="ts">
import {ref,watch} from 'vue';
const props=defineProps<{documentId:string}>();
type Result={name:string;tokens:number;unique:number;exactPercent:number;withFormsPercent:number;recordedNew:number;unassessed:number;unknown:{token:string;count:number;state:string;lemma:string|null}[]};
const result=ref<Result|null>(null),busy=ref(false),error=ref('');
watch(()=>props.documentId,()=>{result.value=null;error.value=''});
async function load(){if(busy.value)return;const id=props.documentId;busy.value=true;error.value='';try{const r=await fetch('/api/reading/'+encodeURIComponent(id)+'/coverage');if(!r.ok)throw Error('无法读取全文覆盖率');const data=await r.json() as Result;if(id===props.documentId)result.value=data}catch(e){if(id===props.documentId)error.value=e instanceof Error?e.message:'读取失败'}finally{busy.value=false}}
</script>
<template><section class="panel"><div class="row"><h2>全文词汇覆盖率</h2><button class="quiet" :disabled="busy" @click="load">{{busy?'分析中…':'分析 / 更新'}}</button></div><p v-if="error" role="alert">{{error}}</p><template v-if="result"><p>{{result.tokens}} 词次 · {{result.unique}} 个不同词形</p><p>精确已认识 {{result.exactPercent}}% · 含明确词形映射的推定覆盖 {{result.withFormsPercent}}%</p><p class="sub">已录入生词 {{result.recordedNew}} 词次 · 未评估 {{result.unassessed}} 词次。覆盖率反映个人记录，具体义项及全文理解独立测量。</p><details><summary>优先积累的高频待学 / 未评估词</summary><p v-for="w in result.unknown" :key="w.token"><b>{{w.token}}</b> · {{w.count}} 次 · {{w.state==='new'?'待学':'未评估'}} <span v-if="w.lemma">· 原型参考 {{w.lemma}}</span></p></details></template></section></template>
