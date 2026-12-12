<script setup lang="ts">
import LoadingSkeleton from '../../shared/components/LoadingSkeleton.vue';
import { ref, computed } from 'vue';
type Group={sourceId:string;locale:string;title:string;version:string;sourceUrl:string;license:string;attribution:string;variants:string[]};
type Result={normalized:string;groups:Group[];summary:string};
const props=defineProps<{wordId:string;wordText:string;currentValue:string}>();
const emit=defineEmits<{fill:[value:string]}>();
const data=ref<Result|null>(null),loading=ref(false),error=ref(''),open=ref(false);
const exact=computed(()=>data.value?.normalized===props.wordText.trim().replace(/\s+/gu,' ').toLocaleLowerCase('en-US'));
async function toggle(){
  open.value=!open.value;
  if(!open.value||data.value||loading.value)return;
  loading.value=true;error.value='';
  try{
    const response=await fetch('/api/words/'+encodeURIComponent(props.wordId)+'/pronunciations');
    if(!response.ok)throw Error('无法读取发音参考');
    data.value=await response.json() as Result;
  }catch(e){error.value=e instanceof Error?e.message:'读取失败'}finally{loading.value=false}
}
function fill(){
  if(!data.value?.summary||!exact.value)return;
  if(props.currentValue.trim()&&props.currentValue!==data.value.summary&&!window.confirm('替换当前音标草稿？保存词条后才写入数据库。'))return;
  emit('fill',data.value.summary);
}
</script>
<template>
<section class="pronunciation-reference" aria-label="英美音标参考">
  <div class="row"><strong>英美音标参考</strong><button type="button" class="quiet" :aria-expanded="open" @click="toggle">{{open?'收起':'查看参考'}}</button></div>
  <template v-if="open">
    <LoadingSkeleton v-if="loading&&!data" layout="lines" :rows="2" label="读取发音参考" />
    <p v-if="error" class="sub" role="alert">{{error}}（收起后重新打开可重试）</p>
    <template v-if="data">
      <p v-if="!exact" class="sub">词形已修改，请先保存词条并重新导入对应发音参考。</p>
      <template v-else>
        <p v-if="!data.groups.length" class="sub">暂无精确词头的发音参考。可在本地导入 ipa-dict，或手动填写。</p>
        <article v-for="group in data.groups" :key="group.sourceId">
          <strong>{{group.locale==='en-GB'?'英式 RP':group.locale==='en-US'?'美式 GA':group.locale}}</strong>
          <span v-for="ipa in group.variants" :key="ipa" class="ipa">{{ipa}}</span>
          <details class="sub"><summary>来源与许可证</summary><p><a :href="group.sourceUrl" target="_blank" rel="noopener noreferrer">{{group.title}}</a> · {{group.version.slice(0,12)}} · {{group.license}}</p><p>{{group.attribution}}</p></details>
        </article>
        <button v-if="data.summary" type="button" class="quiet" @click="fill">填入音标草稿</button>
        <p v-else-if="data.groups.length" class="sub">读音变体超过词条音标长度限制，请手动选择。</p>
        <p v-if="data.groups.length" class="sub">来源为参考发音词表，读音变体未绑定具体词性或义项。</p>
      </template>
    </template>
  </template>
</section>
</template>
<style scoped>
.pronunciation-reference{margin:12px 0;padding:12px;border:1px solid #8884;border-radius:8px}
.pronunciation-reference article{margin:10px 0;display:flex;flex-wrap:wrap;gap:8px;align-items:baseline}
.pronunciation-reference details{flex-basis:100%;overflow-wrap:anywhere}
.ipa{font-size:1rem;background:#8882;padding:3px 8px;border-radius:5px;overflow-wrap:anywhere}
</style>
