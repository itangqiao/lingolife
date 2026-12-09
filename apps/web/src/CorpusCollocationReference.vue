<script setup lang="ts">
import { computed, ref } from 'vue';
const props=defineProps<{wordId:string;wordText:string}>();
type Partner={partner:string;count:number;logDice:number;rank:number};
type Group={headword:string;pos:string;frequency:number;partners:{relation:string;items:Partner[]}[]};
type Result={snapshot:null|{sourceUrl:string;attribution:string;license:string;sourceSha256:string};groups:Group[]};
const open=ref(false),busy=ref(false),error=ref(''),data=ref<Result|null>(null),sort=ref<'strength'|'count'>('strength'),low=ref(false);
const labels:Record<string,string>={NOUN:'名词',VERB:'动词',ADJ:'形容词',ADV:'副词'};
const relLabels:Record<string,string>={adj:'形容词关联',verb:'动词关联',noun_before:'前置名词',noun_after:'后置名词',prep_after:'后接介词',noun_object:'宾语名词',noun:'名词关联',adv:'副词关联'};
const visible=computed(()=> (data.value?.groups??[]).map(g=>({...g,partners:g.partners.map(r=>({...r,items:r.items.filter(p=>low.value||p.count>=10).sort((a,b)=>sort.value==='count'?b.count-a.count||a.rank-b.rank:a.rank-b.rank)})).filter(r=>r.items.length)})).filter(g=>g.partners.length));
function phrase(g:Group,relation:string,p:string){
 const before=(g.pos==='NOUN'&&['adj','verb','noun_before'].includes(relation))||(g.pos==='ADJ'&&relation==='adv');
 return before?p+' · '+g.headword:g.headword+' · '+p;
}
async function toggle(){
 open.value=!open.value;
 if(!open.value||busy.value||data.value)return;
 busy.value=true;error.value='';
 try{const response=await fetch('/api/words/'+encodeURIComponent(props.wordId)+'/corpus-collocations');if(!response.ok)throw Error('无法读取搭配参考');data.value=await response.json() as Result}
 catch(e){error.value=e instanceof Error?e.message:'读取失败'}finally{busy.value=false}
}
</script>
<template>
<section class="corpus-reference">
 <div class="row"><h3>语料搭配参考</h3><button type="button" class="quiet" :aria-expanded="open" @click="toggle">{{open?'收起':'扩展 '+wordText+' 的搭配'}}</button></div>
 <template v-if="open">
  <p class="sub">来自 OANC 自动语料统计；词元关联提示并非完整原句。共现次数和 logDice 强度提供独立证据。个人收藏与掌握度保持不变。</p>
  <p v-if="busy" role="status">读取中…</p><p v-if="error" role="alert">{{error}}（收起后重试）</p>
  <template v-if="data">
   <p v-if="!data.snapshot" class="sub">尚未导入 OANC 搭配数据。</p>
   <p v-else-if="!data.groups.length" class="sub">当前快照暂无这个词头的搭配记录。</p>
   <template v-else>
    <div class="row"><label>排序 <select v-model="sort"><option value="strength">关联强度</option><option value="count">共现次数</option></select></label><label><input v-model="low" type="checkbox"> 包含少于 10 次的低频项</label></div>
    <p v-if="!visible.length" class="sub">暂无共现至少 10 次的记录，可显示低频项。</p>
    <article v-for="g in visible" :key="g.pos" class="corpus-group">
     <strong>{{labels[g.pos]||g.pos}}</strong><span class="sub"> · 词头词频 {{g.frequency}}</span>
     <div v-for="r in g.partners" :key="r.relation" class="relation"><span class="sub">{{relLabels[r.relation]||r.relation}}</span>
      <div class="partners"><div v-for="p in r.items" :key="p.partner" class="partner"><strong>{{phrase(g,r.relation,p.partner)}}</strong><span class="sub">{{p.count}} 次 · logDice {{p.logDice.toFixed(2)}}</span></div></div>
     </div>
    </article>
    <p class="sub"><a href="https://lingevo.com/resources/" target="_blank" rel="noopener noreferrer">Lingevo / OANC 数据来源</a> · {{data.snapshot?.attribution}}</p>
   </template>
  </template>
 </template>
</section>
</template>
<style scoped>
.corpus-reference{padding:12px 0;border-bottom:1px solid #e5e8ef;margin-bottom:16px}.corpus-reference h3{margin:0}.corpus-group{padding:12px 0;border-top:1px solid #e5e8ef}.relation{margin-top:10px}.partners{display:grid;grid-template-columns:repeat(auto-fit,minmax(160px,1fr));gap:6px;margin-top:5px}.partner{display:grid;gap:3px;padding:8px;border:1px solid #e5e8ef;border-radius:6px;overflow-wrap:anywhere}.partner strong{font-size:.92rem}
</style>
