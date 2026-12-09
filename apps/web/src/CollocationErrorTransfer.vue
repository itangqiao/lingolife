<script setup lang="ts">
import { computed,ref } from 'vue';
const props=defineProps<{bankId?:string;senseId?:string}>();
type Item={id:string;prompt:string;options:string[];level:string;sourceCount:number;seen:boolean};
type Answer={correct:boolean;answerIndex:number;explanation:string;ruleLabel:string};
type Batch={items:Item[];scanned:number;limited:boolean;matchedRules:number};
const category=ref(''),batch=ref<Batch|null>(null),index=ref(0),answers=ref<Answer[]>([]),pending=ref<number|null>(null),busy=ref(false),error=ref('');
const item=computed(()=>batch.value?.items[index.value]),feedback=computed(()=>answers.value[index.value]),active=computed(()=>!!item.value);
async function api<T>(path:string,data:unknown):Promise<T>{
 const r=await fetch('/api/practice/collocation-error-transfer'+path,{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify(data)});
 const body=await r.json().catch(()=>null);if(!r.ok)throw Error(Array.isArray(body?.message)?body.message.join('；'):body?.message||'请求失败');return body;
}
async function start(){
 if(busy.value||active.value)return;busy.value=true;error.value='';
 try{batch.value=await api<Batch>('',{...(props.bankId?{bankId:props.bankId}:{}),...(props.senseId?{senseId:props.senseId}:{}),...(category.value?{category:category.value}:{})});index.value=0;answers.value=[];pending.value=null}catch(e){error.value=e instanceof Error?e.message:'出题失败'}finally{busy.value=false}
}
async function submit(selected:number){
 if(busy.value||!item.value||feedback.value)return;busy.value=true;error.value='';pending.value??=selected;
 try{const a=await api<Answer>('/'+encodeURIComponent(item.value.id)+'/answer',{selected:pending.value});answers.value.push(a);pending.value=null}catch(e){error.value=e instanceof Error?e.message:'保存失败'}finally{busy.value=false}
}
function stop(){if(!busy.value&&(!item.value||window.confirm('结束本轮？已保存的答题记录会保留。'))){batch.value=null;index.value=0;answers.value=[];pending.value=null;error.value=''}}
</script>
<template>
 <section class="transfer">
  <h3>错误迁移测试</h3>
  <p class="sub">从最近最多 500 条已检查表达中，匹配明确的语法与搭配结构。每轮最多六题，优先上次答错及未练知识点。使用预编写的不同语境题，独立记录成绩；模型原建议仍需核对。</p>
  <template v-if="!active"><label>训练范围 <select v-model="category" :disabled="busy"><option value="">语法与搭配</option><option value="grammar">语法</option><option value="collocation">搭配</option></select></label> <button type="button" :disabled="busy" @click="start">开始迁移测试</button></template>
  <template v-if="batch"><p class="sub">检查 {{batch.scanned}} 条反馈 · 匹配 {{batch.matchedRules}} 个知识点{{batch.limited?' · 仅最近 500 条':''}}</p><p v-if="!batch.items.length" class="sub">暂无符合现有知识点规则的反馈及可用不同语境题。</p>
   <template v-if="item">
    <div class="row"><span>{{index+1}} / {{batch.items.length}} · {{item.level}} · {{item.seen?'本模块复练':'本模块未作答'}} · {{item.sourceCount}} 条相关表达</span><button type="button" class="quiet" :disabled="busy" @click="stop">结束</button></div>
    <p class="transfer-prompt">{{item.prompt}}</p>
    <div class="transfer-options"><button v-for="(option,i) in item.options" :key="i" class="quiet" type="button" :disabled="busy||!!feedback||pending!==null&&pending!==i" @click="submit(i)">{{option}}</button></div>
    <div v-if="feedback" role="status"><strong>{{feedback.correct?'回答正确':'正确选项：'+item.options[feedback.answerIndex]}}</strong><p>{{feedback.ruleLabel}} · {{feedback.explanation}}</p><button type="button" @click="index++">下一题 / 完成</button></div>
   </template>
   <p v-else-if="batch.items.length">本轮答对 {{answers.filter(a=>a.correct).length}} / {{answers.length}}；仅反映这些客观题表现。</p>
  </template>
  <p v-if="error" role="alert">{{error}}</p><p v-if="busy" role="status" class="sub">正在处理…</p>
  <button v-if="pending!==null&&!busy&&!feedback" type="button" @click="submit(pending)">重试原选项</button>
 </section>
</template>
<style scoped>
.transfer{border-top:1px solid #8884;margin:14px 0;padding-top:12px}.transfer-options{display:grid;gap:8px}.transfer-options button{text-align:left;white-space:normal}.transfer-prompt{font-size:1.1rem;line-height:1.6}.transfer .row{flex-wrap:wrap}
</style>
