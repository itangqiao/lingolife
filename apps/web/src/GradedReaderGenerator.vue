<script setup lang="ts">
import {ref,computed} from 'vue';
type Bank={id:string;name:string};
const props=defineProps<{banks:Bank[];current:string|null}>();
const emit=defineEmits<{created:[id:string]}>();
const levels=['A1','A2','B1','B2','C1','C2'] as const;
const level=ref<(typeof levels)[number]>('B1'),bank=ref(props.current??''),theme=ref(''),provider=ref<'codex'|'api'>('codex'),chapters=ref(5),busy=ref(false),error=ref('');
const themes=['都市生活','职场故事','悬疑冒险','科幻未来','旅行与文化','商业与社会'];
const ready=computed(()=>!!theme.value.trim()&&!busy.value);
async function generate(){
 if(!ready.value)return;
 if(!window.confirm('将主题及少量符合目标等级的词汇、词性和释义发送至所选模型，可能消耗模型额度。生成成功后会保存为读物。继续？'))return;
 busy.value=true;error.value='';
 try{
  const res=await fetch('/api/graded-readers/generate',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({level:level.value,theme:theme.value,provider:provider.value,chapters:chapters.value,...(bank.value?{bankId:bank.value}:{})})});
  const data=await res.json();
  if(!res.ok)throw Error(Array.isArray(data.message)?data.message.join('；'):data.message||'生成失败');
  emit('created',data.id);
 }catch(e){error.value=e instanceof Error?e.message:'生成失败'}finally{busy.value=false}
}
</script>
<template>
 <section class="panel graded-create">
  <div><h2>定制分级读物</h2><p class="sub">从现有词库选择有 CEFR 词头参考与释义的目标词，优先目标等级和待学词。单篇或连载；连载逐章生成并轮换新词与复现词。</p></div>
  <form class="create-form" @submit.prevent="generate">
   <div class="levels" role="group" aria-label="目标阅读等级"><button v-for="l in levels" :key="l" type="button" class="quiet" :class="{chosen:l===level}" :aria-pressed="l===level" :disabled="busy" @click="level=l">{{l}}</button></div>
   <div class="fields"><label>词汇范围<select v-model="bank" :disabled="busy"><option value="">全部个人词汇</option><option v-for="b in banks" :key="b.id" :value="b.id">{{b.name}}</option></select></label><label>生成模型<select v-model="provider" :disabled="busy"><option value="codex">Codex CLI</option><option value="api">第三方 API</option></select></label></div>
   <label>阅读形式<select v-model.number="chapters" :disabled="busy"><option :value="1">单篇完整故事</option><option :value="3">短篇连载 · 3 章</option><option :value="5">标准连载 · 5 章</option><option :value="8">长篇连载 · 8 章</option></select></label>
   <label>故事主题<input v-model="theme" maxlength="300" placeholder="例如：在陌生城市寻找失踪的朋友" :disabled="busy" required></label>
   <div class="themes"><button v-for="t in themes" :key="t" type="button" class="quiet" :disabled="busy" @click="theme=t">{{t}}</button></div>
   <div class="row"><button :disabled="!ready">{{busy?'正在生成读物…':chapters>1?'生成第一章':'生成并开始阅读'}}</button><small class="sub">模型生成 · 目标 CEFR 待审核</small></div>
   <p v-if="error" role="alert" class="generate-error">{{error}}</p>
  </form>
 </section>
</template>
<style scoped>
.graded-create{display:grid;gap:12px}.create-form{display:grid;gap:12px}.levels,.themes{display:flex;flex-wrap:wrap;gap:6px}.levels button{min-width:44px}.levels .chosen{background:#e5ece8;color:#214b3b;border-color:#829b89}.fields{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:12px}label{display:grid;gap:6px}.generate-error{color:#a12d28}@media(max-width:620px){.fields{grid-template-columns:1fr}}
</style>
