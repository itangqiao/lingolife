<script setup lang="ts">
import {ref} from 'vue';
import LoadingSkeleton from '../../shared/components/LoadingSkeleton.vue';
const props=defineProps<{sessionId:string;term:string;paragraphs:number[]}>();
const emit=defineEmits<{saving:[pending:boolean]}>();
type Choice={id:string;fingerprint:string;part:string;meaning:string;mastery:string};
type Saved={id:string;term:string;paragraph:number;part:string;meaning:string;result:'recognized'|'reinforce';context:string;createdAt:string};
type Context={context:string;items:Choice[];saved:Saved|null};
const open=ref(false),paragraph=ref(props.paragraphs[0]??1),data=ref<Context|null>(null),selected=ref(''),busy=ref(false),error=ref('');
const endpoint='/api/vocabulary/reading/'+encodeURIComponent(props.sessionId)+'/sense-recognition';
async function request<T>(url:string,init?:RequestInit):Promise<T>{
 const r=await fetch(url,init),body=await r.json().catch(()=>null);
 if(!r.ok)throw Error(Array.isArray(body?.message)?body.message.join('；'):body?.message||'义项记录请求失败');
 return body;
}
async function load(){
 if(busy.value)return;busy.value=true;error.value='';data.value=null;selected.value='';
 try{data.value=await request<Context>(endpoint+'?'+new URLSearchParams({term:props.term,paragraph:String(paragraph.value)}))}
 catch(e){error.value=e instanceof Error?e.message:'读取失败'}finally{busy.value=false}
}
function toggle(){open.value=!open.value;if(open.value&&!data.value)void load()}
async function save(result:Saved['result']){
 const sense=data.value?.items.find(row=>row.id===selected.value);
 if(busy.value||!sense||data.value?.saved)return;
 busy.value=true;error.value='';emit('saving',true);
 try{
  const saved=await request<Saved>(endpoint,{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({term:props.term,paragraph:paragraph.value,senseId:sense.id,senseFingerprint:sense.fingerprint,result})});
  if(saved.term!==props.term||saved.paragraph!==paragraph.value)throw Error('保存结果无法确认');
  data.value={context:saved.context,items:[],saved};
 }catch(e){error.value=e instanceof Error?e.message:'保存失败；请重试或重新读取'}finally{busy.value=false;emit('saving',false)}
}
</script>
<template>
 <section class="sense-recognition">
  <button class="quiet" type="button" :aria-expanded="open" :disabled="busy" @click="toggle">{{open?'收起义项核对':'记录具体义项'}}</button>
  <template v-if="open">
   <p class="sub">选择本段中实际遇到的已学义项，自评能辨认或待巩固。每段每个词形在本次阅读中仅记录一次；无法判断或不匹配时可跳过。选择属于学习者自评，与理解题、星级和 FSRS 独立。</p>
   <label>原文段落 <select v-model.number="paragraph" :disabled="busy" @change="load"><option v-for="n in paragraphs" :key="n" :value="n">第 {{n}} 段</option></select></label>
   <LoadingSkeleton v-if="busy" layout="lines" :rows="2" label="正在读取或保存义项记录"/>
   <p v-if="error" role="alert">{{error}} <button class="quiet" type="button" :disabled="busy" @click="load">重新读取记录</button></p>
   <template v-if="data">
    <p lang="en">{{data.context}}</p>
    <p v-if="data.saved" role="status">已保存 · {{data.saved.part}} {{data.saved.meaning}} · {{data.saved.result==='recognized'?'能辨认':'待巩固'}}</p>
    <p v-else-if="!data.items.length" class="sub">当前词形暂无已标记理解的有效个人义项。</p>
    <template v-else>
     <label>此处的具体含义 <select v-model="selected" :disabled="busy"><option value="">选择实际义项</option><option v-for="item in data.items" :key="item.id" :value="item.id">{{item.part}} {{item.meaning}}</option></select></label>
     <div class="row"><button class="quiet" type="button" :disabled="busy||!selected" @click="save('reinforce')">待巩固</button><button type="button" :disabled="busy||!selected" @click="save('recognized')">能辨认</button></div>
    </template>
   </template>
  </template>
 </section>
</template>
<style scoped>.sense-recognition{display:grid;gap:6px;border-top:1px solid #8883;padding:8px 0}.sense-recognition>button{justify-self:start}.sense-recognition label{display:grid;gap:4px}.sense-recognition select{max-width:100%;min-width:0}.sense-recognition p{margin:0;overflow-wrap:anywhere}.sense-recognition .row{flex-wrap:wrap}</style>
