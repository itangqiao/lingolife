<script setup lang="ts">
import LoadingSkeleton from '../../shared/components/LoadingSkeleton.vue';
import { computed, ref } from 'vue';
const props=defineProps<{wordId:string;wordText:string}>();
type Partner={partner:string;count:number;logDice:number;rank:number};
type Group={headword:string;pos:string;frequency:number;partners:{relation:string;items:Partner[]}[]};
type Result={snapshot:null|{id:string;sourceUrl:string;attribution:string;license:string;sourceSha256:string};groups:Group[]};
const open=ref(false),busy=ref(false),error=ref(''),data=ref<Result|null>(null),sort=ref<'strength'|'count'>('strength'),low=ref(false);
const labels:Record<string,string>={NOUN:'名词',VERB:'动词',ADJ:'形容词',ADV:'副词'};
const relLabels:Record<string,string>={adj:'形容词关联',verb:'动词关联',noun_before:'前置名词',noun_after:'后置名词',prep_after:'后接介词',noun_object:'宾语名词',noun:'名词关联',adv:'副词关联'};
const visible=computed(()=> (data.value?.groups??[]).map(g=>({...g,partners:g.partners.map(r=>({...r,items:r.items.filter(p=>low.value||p.count>=10).sort((a,b)=>sort.value==='count'?b.count-a.count||a.rank-b.rank:a.rank-b.rank)})).filter(r=>r.items.length)})).filter(g=>g.partners.length));
function phrase(g:Group,relation:string,p:string){
 const before=(g.pos==='NOUN'&&['adj','verb','noun_before'].includes(relation))||(g.pos==='ADJ'&&relation==='adv');
 return before?p+' · '+g.headword:g.headword+' · '+p;
}
const selected=ref<{group:Group;relation:string;partner:Partner}|null>(null),senses=ref<{id:string;part:string;meaning:string;archivedAt:string|null}[]>([]),draft=ref({senseId:'',phrase:'',meaning:''}),saved=ref('');
async function choose(g:Group,relation:string,p:Partner){
 if(busy.value)return;
 selected.value={group:g,relation,partner:p};draft.value={senseId:'',phrase:phrase(g,relation,p.partner).replace(' · ',' '),meaning:''};saved.value='';error.value='';busy.value=true;
 try{const r=await fetch('/api/words/'+encodeURIComponent(props.wordId)+'/senses');if(!r.ok)throw Error('无法读取个人义项');senses.value=(await r.json() as typeof senses.value).filter(s=>!s.archivedAt);if(senses.value.length===1)draft.value.senseId=senses.value[0].id}
 catch(e){error.value=e instanceof Error?e.message:'读取失败'}finally{busy.value=false}
}
async function save(){
 const source=data.value?.snapshot,item=selected.value;
 if(!source||!item||!draft.value.senseId||!draft.value.phrase.trim()||!draft.value.meaning.trim()||busy.value)return;
 busy.value=true;error.value='';
 try{const r=await fetch('/api/words/'+encodeURIComponent(props.wordId)+'/corpus-collocations/save',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({snapshotId:source.id,pos:item.group.pos,relation:item.relation,partner:item.partner.partner,...draft.value})});if(!r.ok){const body=await r.json().catch(()=>null);throw Error(typeof body?.message==='string'?body.message:'收藏失败')}selected.value=null;saved.value='已收藏至个人义项搭配库，可在该义项内刷新查看并标记掌握度。'}
 catch(e){error.value=e instanceof Error?e.message:'保存失败'}finally{busy.value=false}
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
  <LoadingSkeleton v-if="busy&&!data" layout="list" :rows="3" label="读取搭配参考" /><LoadingSkeleton v-else-if="busy" layout="lines" :rows="1" label="正在读取个人义项或保存搭配"/><p v-if="error" role="alert">{{error}}（收起后重试）</p>
  <template v-if="data">
   <p v-if="!data.snapshot" class="sub">尚未导入 OANC 搭配数据。</p>
   <p v-else-if="!data.groups.length" class="sub">当前快照暂无这个词头的搭配记录。</p>
   <template v-else>
    <div class="row"><label>排序 <select v-model="sort"><option value="strength">关联强度</option><option value="count">共现次数</option></select></label><label><input v-model="low" type="checkbox"> 包含少于 10 次的低频项</label></div>
    <p v-if="!visible.length" class="sub">暂无共现至少 10 次的记录，可显示低频项。</p>
    <article v-for="g in visible" :key="g.pos" class="corpus-group">
     <strong>{{labels[g.pos]||g.pos}}</strong><span class="sub"> · 词头词频 {{g.frequency}}</span>
     <div v-for="r in g.partners" :key="r.relation" class="relation"><span class="sub">{{relLabels[r.relation]||r.relation}}</span>
      <div class="partners"><div v-for="p in r.items" :key="p.partner" class="partner"><strong>{{phrase(g,r.relation,p.partner)}}</strong><span class="sub">{{p.count}} 次 · logDice {{p.logDice.toFixed(2)}}</span><button type="button" class="quiet" :disabled="busy" @click="choose(g,r.relation,p)">收藏</button></div></div>
     </div>
    </article>
    <form v-if="selected" class="corpus-save" @submit.prevent="save">
     <strong>确认实际搭配与中文释义</strong><p class="sub">请核对冠词、词形及实际用法。语料关系仅提供参考。</p>
     <p v-if="!busy&&!senses.length" class="sub">请先在目标词库编辑词条并创建具体个人义项。</p>
     <label>所属义项 <select v-model="draft.senseId" required><option value="">请选择</option><option v-for="s in senses" :key="s.id" :value="s.id">{{s.part}} {{s.meaning}}</option></select></label>
     <label>实际搭配 <input v-model="draft.phrase" required maxlength="200"></label><label>中文释义 <textarea v-model="draft.meaning" required maxlength="1000" rows="2"></textarea></label>
     <div class="row"><button :disabled="busy||!draft.senseId||!draft.phrase.trim()||!draft.meaning.trim()">确认收藏</button><button type="button" class="quiet" :disabled="busy" @click="selected=null">取消</button></div>
    </form><p v-if="saved" role="status">{{saved}}</p>
    <p class="sub"><a href="https://lingevo.com/resources/" target="_blank" rel="noopener noreferrer">Lingevo / OANC 数据来源</a> · {{data.snapshot?.attribution}}</p>
   </template>
  </template>
 </template>
</section>
</template>
<style scoped>
.corpus-reference{padding:12px 0;border-bottom:1px solid #e5e8ef;margin-bottom:16px}.corpus-reference h3{margin:0}.corpus-group{padding:12px 0;border-top:1px solid #e5e8ef}.relation{margin-top:10px}.partners{display:grid;grid-template-columns:repeat(auto-fit,minmax(160px,1fr));gap:6px;margin-top:5px}.partner{display:grid;gap:3px;padding:8px;border:1px solid #e5e8ef;border-radius:6px;overflow-wrap:anywhere}.partner strong{font-size:.92rem}.corpus-save,.corpus-save label{display:grid;gap:6px}.corpus-save{padding:10px;border:1px solid #e5e8ef;margin-top:10px}.corpus-save input,.corpus-save select,.corpus-save textarea{width:100%;box-sizing:border-box}
</style>
