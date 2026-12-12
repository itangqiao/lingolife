<script setup lang="ts">
import { computed, ref, watch } from 'vue';
import RouteBreadcrumbs from '../../../layouts/RouteBreadcrumbs.vue';
type Word={id:string;text:string;meaning:string;example:string};type Bank={id:string;name:string;words:Word[]};
const props=defineProps<{banks:Bank[];current:string|null}>();const emit=defineEmits<{back:[];refresh:[]}>();const index=ref(0),answer=ref(''),error=ref(''),busy=ref(false);const bank=computed(()=>props.banks.find(b=>b.id===props.current));const word=computed(()=>bank.value?.words[index.value%(bank.value?.words.length||1)]);
const original=ref(''),loading=ref(false);
let loadVersion=0;
watch([()=>word.value?.id,index],async ([id])=>{
 const version=++loadVersion;answer.value='';original.value='';error.value='';loading.value=!!id;
 if(!id)return;
 try{
  const r=await fetch('/api/words/'+encodeURIComponent(id)+'/mission');if(!r.ok)throw Error();
  const data=await r.json();
  if(version===loadVersion){original.value=typeof data.answer==='string'?data.answer:'';answer.value=original.value}
 }catch{if(version===loadVersion)error.value='无法读取已保存的造句。'}
 finally{if(version===loadVersion)loading.value=false}
},{immediate:true});
const dirty=computed(()=>answer.value!==original.value);
function nextWord(){if(busy.value||loading.value)return;if(dirty.value&&!window.confirm('切换词汇？未提交造句将丢失。'))return;index.value++}
async function finish(mastery:string){if(!word.value||busy.value||loading.value)return;busy.value=true;error.value='';try{const r=await fetch('/api/words/'+word.value.id+'/mission',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({mastery,answer:answer.value})});if(!r.ok)throw Error('无法保存星级');original.value=answer.value;emit('refresh');index.value++;}catch(e){error.value=(e as Error).message}finally{busy.value=false}}
function hasUnsavedWork(){return busy.value||dirty.value}
function allowLeave(){return !busy.value&&(!dirty.value||window.confirm('离开今日片段？未提交的造句可能丢失。'))}
defineExpose({allowLeave,hasUnsavedWork});
</script>
<template><main class="mission"><header><div><RouteBreadcrumbs/><h1>自由造句</h1><p>围绕一个词写出自己的英文句子，再评估实际掌握程度。</p></div><button class="quiet" @click="emit('back')">返回练习中心</button></header><div class="layout"><section class="panel"><h2>让一个词，进入你的生活。</h2><p v-if="error" class="notice error">{{error}}</p><template v-if="word"><p class="sub">{{bank?.name}} · {{index%(bank?.words.length||1)+1}} / {{bank?.words.length}}</p><h3>{{word.text}}</h3><p>{{word.meaning||'暂无释义'}}</p><p class="sub">{{word.example||'试着想一想：这个词可以出现在你生活中的哪个场景？'}}</p><label>写一句与你有关的英文<textarea v-model="answer" :disabled="loading||busy" rows="3" placeholder="I ..."></textarea></label><p class="sub">造句和星级会保存；星级同步到各词库。</p><div class="row"><button v-for="level in [{name:'0 星 · 生词',value:'NEW'},{name:'1 星 · 能理解',value:'PASSIVE'},{name:'2 星 · 正在运用',value:'LEARNING'},{name:'3 星 · 主动使用',value:'ACTIVE'}]" :key="level.value" class="quiet" :disabled="busy||loading" @click="finish(level.value)">{{level.name}}</button></div><button class="quiet" :disabled="busy||loading" @click="nextWord">换一个词 →</button></template><p v-else class="sub">请先选择包含词汇的目标词库。</p></section><section class="panel"><h2>为什么这样练？</h2><p>先理解词汇，再联系自己的生活，最后诚实地判断掌握程度。</p><p class="sub">这是本地练习，不自动评判语法。</p></section></div></main></template>
<style scoped>.mission{align-self:flex-start}.mission .row{margin:16px 0}</style>
