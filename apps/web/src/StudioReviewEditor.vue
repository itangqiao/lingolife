<script setup lang="ts">
import {computed,onMounted,ref,watch} from 'vue';
import {initialReview,allowedStatuses,parseReview,sameReview,checks,checkLabels,statusLabels,priorityLabels,priorities,type Review} from './studio-review-rules';
type Current=Review&{targetKey:string;version:number;updatedAt:string};
type Event=Review&{version:number;createdAt:string};
const props=defineProps<{targetKey:string;title:string;disabled:boolean;canAdvance?:boolean;approvalVersion?:number}>();
const emit=defineEmits<{busy:[value:boolean];dirty:[value:boolean];saved:[value:Current|null];advance:[]}>();
const current=ref<Current|null>(null),form=ref<Review>(initialReview()),tagText=ref(''),events=ref<Event[]>([]),before=ref<number|null>(null),ready=ref(false),busy=ref(false),error=ref(''),notice=ref('');
const base=computed(()=>current.value||initialReview());
const draft=computed(()=>({...form.value,tags:tagText.value.split(/[,，、]/u).map(t=>t.trim()).filter(Boolean)}));
const dirty=computed(()=>ready.value&&!sameReview(base.value,draft.value));
const locked=computed(()=>props.disabled||busy.value);
const validation=computed(()=>{try{return {value:parseReview(draft.value,base.value),error:''}}catch(e){return {value:null,error:e instanceof Error?e.message:'审核参数无效'}}});
watch(dirty,value=>emit('dirty',value),{immediate:true,flush:'sync'});
watch(()=>props.disabled,(value,previous)=>{if(previous&&!value)reload()});
async function request<T>(path:string,body?:unknown):Promise<T>{
 const r=await fetch('/api/cms/story/content-review/'+path,{method:body===undefined?'GET':'POST',headers:{'Content-Type':'application/json','X-Lingo-Local-Studio':'1'},...(body===undefined?{}:{body:JSON.stringify(body)})});
 const data=await r.json().catch(()=>null);if(!r.ok)throw Error(Array.isArray(data?.message)?data.message.join('；'):data?.message||'审核操作失败');return data;
}
function reset(){form.value={status:base.value.status,priority:base.value.priority,tags:[...base.value.tags],checks:[...base.value.checks],note:base.value.note};tagText.value=base.value.tags.join('，')}
async function history(more=false){
 const result=await request<{items:Event[];nextBefore:number|null}>('history?key='+encodeURIComponent(props.targetKey)+(more&&before.value?'&before='+before.value:''));
 events.value=more?[...events.value,...result.items]:result.items;before.value=result.nextBefore;
}
async function run(fn:()=>Promise<void>){if(locked.value)return;busy.value=true;emit('busy',true);error.value='';notice.value='';try{await fn()}catch(e){error.value=e instanceof Error?e.message:'审核操作失败'}finally{busy.value=false;emit('busy',false)}}
function reload(){if(dirty.value&&!window.confirm('放弃未保存的审核修改并重新读取？'))return;void run(async()=>{const rows=await request<Current[]>('lookup',{keys:[props.targetKey]});current.value=rows[0]??null;reset();ready.value=true;emit('saved',current.value);await history()})}
async function save(advance=false){if(locked.value||!ready.value||!dirty.value||!validation.value.value)return;const review=validation.value.value;let success=false;await run(async()=>{
 current.value=await request<Current|null>('save',{key:props.targetKey,expectedVersion:current.value?.version??0,review,...(review.status==='approved'&&props.approvalVersion!==undefined?{expectedDraftVersion:props.approvalVersion}:{})});reset();emit('saved',current.value);notice.value='审核记录已保存，发布状态保持原样。';success=true;try{await history()}catch{error.value='记录已保存，历史刷新失败'}
});if(success&&advance&&props.canAdvance)emit('advance')}
onMounted(reload);
</script>
<template>
<section class="review-editor">
<h3>版本审核 · {{title}}</h3><p class="sub">审核结论与发布独立；审核通过后仍使用原发布入口。</p>
<p v-if="error" class="error" role="alert">{{error}}</p><p v-if="notice" class="sub" role="status">{{notice}}</p>
<div class="row"><button type="button" class="quiet" :disabled="locked" @click="reload">重新读取</button><span v-if="ready" class="sub">审核记录 V{{current?.version??0}}</span></div>
<template v-if="ready">
<div class="fields"><label>审核状态<select v-model="form.status" aria-label="审核状态" :disabled="locked" @change="base.status==='approved'&&form.status==='in_review'&&(form.checks=[])"><option v-for="s in allowedStatuses(base.status)" :key="s" :value="s">{{statusLabels[s]}}</option></select></label><label>优先级<select v-model="form.priority" aria-label="优先级" :disabled="locked"><option v-for="p in priorities" :key="p" :value="p">{{priorityLabels[p]}}</option></select></label></div>
<label>分类标签（逗号分隔）<input v-model="tagText" maxlength="200" :disabled="locked" placeholder="职场，雅思，重点搭配"></label>
<fieldset :disabled="locked"><legend>人工质量检查</legend><label v-for="c in checks" :key="c" class="review-check"><input v-model="form.checks" type="checkbox" :value="c">{{checkLabels[c]}}</label></fieldset>
<label>审核意见<textarea v-model="form.note" maxlength="2000" rows="4" :disabled="locked"></textarea></label>
<p v-if="validation.error" class="sub">{{validation.error}}</p><div class="row"><button type="button" :disabled="locked||!dirty||!validation.value" @click="save()">保存审核记录</button><button v-if="canAdvance" type="button" class="quiet" :disabled="locked||!dirty||!validation.value" @click="save(true)">保存并审核下一条</button><button v-if="dirty" type="button" class="quiet" :disabled="locked" @click="reset">放弃修改</button></div>
<details><summary>审核历史 · 已加载 {{events.length}} 条</summary><p v-if="!events.length" class="sub">尚无审核变更。</p><article v-for="e in events" :key="e.version" class="event"><strong>V{{e.version}} · {{statusLabels[e.status]}} · {{priorityLabels[e.priority]}}优先级</strong><p class="sub">{{new Date(e.createdAt).toLocaleString('zh-CN')}} · {{e.checks.length}} / {{checks.length}} 项检查</p><p v-if="e.tags.length" class="sub">{{e.tags.join(' · ')}}</p><p v-if="e.note">{{e.note}}</p></article><button v-if="before" type="button" class="quiet" :disabled="locked" @click="run(()=>history(true))">加载更早记录</button></details>
</template><p v-if="busy" role="status" class="sub">正在处理审核记录…</p>
</section>
</template>
<style scoped>.review-editor{border:1px solid #9994;padding:12px;border-radius:8px;margin:12px 0}.review-editor label{display:grid;gap:5px;margin:8px 0}.review-editor .review-check{display:flex;align-items:center;gap:8px}.review-check input{width:auto!important}.review-editor fieldset{border:1px solid #9994;padding:8px;margin:12px 0}.review-editor textarea,.review-editor label>input:not([type=checkbox]){width:100%;box-sizing:border-box}.event{border-top:1px solid #9994;padding:8px 0;white-space:pre-wrap;overflow-wrap:anywhere}</style>
