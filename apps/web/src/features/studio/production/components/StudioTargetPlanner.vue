<script setup lang="ts">
import LoadingSkeleton from '../../../../components/LoadingSkeleton.vue';
import {computed,ref,watch} from 'vue';
import {targetInstruction,type TargetWord,type Level} from '../../model/studio-i-plus-one';
const props=defineProps<{banks:{id:string;name:string}[];currentBankId:string|null;level:Level;disabled:boolean}>();
const emit=defineEmits<{apply:[instruction:string];busy:[value:boolean]}>();
type Pool={bank:{id:string;name:string};level:Level;scanned:number;limited:boolean;eligible:number;verified:number;unverified:number;frequencySource:string|null;recommended:string[];rows:TargetWord[];notice:string};
const bankId=ref(props.currentBankId||''),limit=ref(10),includeUnknown=ref(false),open=ref(false),busy=ref(false),error=ref(''),pool=ref<Pool|null>(null),selected=ref<string[]>([]),query=ref('');
const locked=computed(()=>props.disabled||busy.value);
const chosen=computed(()=>pool.value?.rows.filter(w=>selected.value.includes(w.id))||[]);
const visible=computed(()=>pool.value?.rows.filter(w=>[w.text,w.meaning,w.part].some(v=>v.toLowerCase().includes(query.value.trim().toLowerCase())))||[]);
watch(()=>props.banks,()=>{if(!props.banks.some(b=>b.id===bankId.value))bankId.value=props.banks.find(b=>b.id===props.currentBankId)?.id||props.banks[0]?.id||''},{immediate:true});
watch([bankId,()=>props.level,limit,includeUnknown],()=>{pool.value=null;selected.value=[];error.value=''});
async function load(){
 if(locked.value||!bankId.value)return;busy.value=true;emit('busy',true);error.value='';pool.value=null;selected.value=[];
 const snapshot=JSON.stringify([bankId.value,props.level,limit.value,includeUnknown.value]);
 try{
  const r=await fetch('/api/cms/story/target-pool',{method:'POST',headers:{'Content-Type':'application/json','X-Lingo-Local-Studio':'1'},body:JSON.stringify({bankId:bankId.value,level:props.level,limit:limit.value,includeUnknown:includeUnknown.value})});
  const body=await r.json();if(!r.ok)throw Error(Array.isArray(body.message)?body.message.join('；'):body.message||'选词失败');
  if(snapshot!==JSON.stringify([bankId.value,props.level,limit.value,includeUnknown.value]))return;
  pool.value=body;selected.value=body.recommended;
 }catch(e){error.value=e instanceof Error?e.message:'读取失败'}finally{busy.value=false;emit('busy',false)}
}
function toggle(id:string,checked:boolean){if(checked&&selected.value.length<16)selected.value=[...new Set([...selected.value,id])];else if(!checked)selected.value=selected.value.filter(x=>x!==id)}
function apply(){if(locked.value||!chosen.value.length)return;try{emit('apply',targetInstruction(chosen.value,props.level))}catch(e){error.value=e instanceof Error?e.message:'指令生成失败'}}
</script>
<template>
<section class="target-planner">
<div class="section-title"><div><strong>个人词库 · i+1 选词计划</strong><p class="sub">按当前 {{level}} 等级推荐新增及复现目标词，人工调整后加入创作指令。</p></div><button type="button" class="quiet" :disabled="locked" @click="open=!open">{{open?'收起':'打开选词计划'}}</button></div>
<template v-if="open"><div class="row"><label>目标词库<select v-model="bankId" :disabled="locked"><option value="" disabled>选择词库</option><option v-for="b in banks" :key="b.id" :value="b.id">{{b.name}}</option></select></label><label>推荐数量<select v-model.number="limit" :disabled="locked"><option v-for="n in [6,10,12,16]" :key="n" :value="n">{{n}}</option></select></label><button type="button" :disabled="locked||!bankId" @click="load">分析并推荐</button></div><label class="target-check"><input v-model="includeUnknown" type="checkbox" :disabled="locked"> 同时查看未确认或跨级词（须人工选择）</label>
<p v-if="error" class="error" role="alert">{{error}}</p><LoadingSkeleton v-if="busy&&!pool" layout="list" label="正在读取词库证据" />
<template v-if="pool"><p class="sub">{{pool.bank.name}} · 扫描 {{pool.scanned}} 项待掌握词 · {{pool.verified}} 项等级线索明确<span v-if="pool.limited"> · 扫描达到上限</span></p><p class="sub">展示最多80个明确等级与40个未确认候选；词频来源：{{pool.frequencySource||'未导入'}}。{{pool.notice}}</p><div class="row"><input v-model="query" placeholder="搜索词汇或释义"><button type="button" class="quiet" :disabled="locked" @click="selected=[...pool.recommended]">恢复推荐</button><button type="button" class="quiet" :disabled="locked" @click="selected=[]">清空选择</button><span class="sub">{{selected.length}} / 16 已选 · 新增 {{chosen.filter(w=>w.role==='new').length}} · 复现 {{chosen.filter(w=>w.role==='review').length}}</span></div>
<div class="target-list"><label v-for="w in visible" :key="w.id" class="target-word"><input type="checkbox" :checked="selected.includes(w.id)" :disabled="locked||!selected.includes(w.id)&&selected.length>=16" @change="toggle(w.id,($event.target as HTMLInputElement).checked)"><div><strong>{{w.text}}</strong> <span class="sub">{{w.part}} · {{w.meaning}}</span><p class="sub">{{w.level||'等级待核对'}} · {{w.evidence==='reviewed'?'审核义项':w.evidence==='profile'?'词表线索':w.evidence==='ambiguous'?'跨级':'未收录'}} · {{w.role==='new'?'新增':'复现'}}<span v-if="w.due"> · 已到期</span><span v-if="w.frequencyRank"> · 词频排名 {{w.frequencyRank}}</span></p></div></label><p v-if="!visible.length" class="sub">当前没有匹配词汇，可更换词库或查看未确认词。</p></div>
<button type="button" :disabled="locked||!chosen.length" @click="apply">加入当前创作指令</button><p class="sub">预览和选词在本地服务完成。加入指令后可编辑；点击发送并确认时，选中的词及释义才会随指令发送给所选模型。不会自动修改词汇掌握度。</p></template></template>
</section>
</template>
<style scoped>.target-planner{border:1px solid #9994;border-radius:8px;padding:12px;margin:12px 0}.target-planner .row{flex-wrap:wrap;gap:8px}.target-planner .target-check,.target-word{display:flex!important;align-items:flex-start;gap:8px;margin:8px 0}.target-check input,.target-word input{width:auto!important;flex:none}.target-list{max-height:330px;overflow:auto;margin:8px 0}.target-word{border-bottom:1px solid #9994;padding:8px 0}.target-word p{margin:4px 0;overflow-wrap:anywhere}.target-word div{min-width:0}</style>
