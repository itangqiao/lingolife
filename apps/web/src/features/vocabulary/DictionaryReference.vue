<script setup lang="ts">
import LoadingSkeleton from '../../shared/components/LoadingSkeleton.vue';
import {ref} from 'vue';
const props=defineProps<{wordId:string}>();
type Entry={headword:string;translation:string;definition:string;phonetic:string;part:string;exchange:string;filledFields:string[];snapshot:{id:string;sourceUrl:string;sourceSha256:string;attribution:string}};
const open=ref(false),busy=ref(false),error=ref(''),entries=ref<Entry[]|null>(null);
async function toggle(){open.value=!open.value;if(!open.value||busy.value||entries.value)return;busy.value=true;error.value='';
 try{const r=await fetch('/api/words/'+encodeURIComponent(props.wordId)+'/dictionary-references');if(!r.ok)throw Error('无法读取词典参考');entries.value=(await r.json() as {entries:Entry[]}).entries}
 catch(e){error.value=e instanceof Error?e.message:'读取失败'}finally{busy.value=false}}
</script>
<template><section class="dictionary-ref"><button type="button" class="quiet" :aria-expanded="open" @click="toggle">{{open?'收起词典参考':'ECDICT 释义与词形参考'}}</button>
<template v-if="open"><LoadingSkeleton v-if="busy&&!entries" layout="lines" label="读取词典参考" /><p v-if="error" role="alert">{{error}}</p><p v-if="entries&&!entries.length" class="sub">暂无导入的词典参考。</p>
<article v-for="e in entries||[]" :key="e.snapshot.id"><p class="sub">{{e.part}} {{e.phonetic}}</p><p class="multiline">{{e.translation}}</p><p class="multiline">{{e.definition}}</p><p v-if="e.exchange" class="sub">上游词形记录：{{e.exchange}}</p><p class="sub"><a href="https://github.com/skywind3000/ECDICT" target="_blank" rel="noopener noreferrer">ECDICT</a> · {{e.snapshot.sourceSha256.slice(0,12)}} · {{e.snapshot.attribution}}。词典参考未经逐项人工审校；保留个人修改。</p></article>
</template></section></template>
<style scoped>.dictionary-ref{padding:6px 0}.multiline{white-space:pre-wrap;overflow-wrap:anywhere}.dictionary-ref article{padding:8px 0;border-top:1px solid #e5e8ef}</style>
