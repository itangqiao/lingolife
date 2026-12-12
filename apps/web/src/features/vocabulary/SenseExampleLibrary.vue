<script setup lang="ts">
import LoadingSkeleton from '../../shared/components/LoadingSkeleton.vue';
import { computed, ref } from 'vue';
const props=defineProps<{wordId:string;wordText:string;senseId:string;version:number;primary:string;archived:boolean;managementOnly?:boolean}>();
const emit=defineEmits<{'primary-changed':[]}>();
type Score={attempts:number;correct:number;accuracy:number|null;lastAnsweredAt:string|null;meaning:{attempts:number;correct:number};blank:{attempts:number;correct:number}};
type Example={id:string;text:string;sourceKind:string;sourceLabel:string|null;sourceLocation:string|null;sourceLevel:string|null;archivedAt:string|null;score:Score};
type Report={primary:string;primaryScore:Score;rows:Example[];summary:{contexts:number;covered:number;unpracticed:number;correctContexts:number;attempts:number;correct:number;accuracy:number|null};historical:{text:string;score:Score}[]};
const report=ref<Report|null>(null);
function scoreLabel(s:Score){return s.attempts?'答对 '+s.correct+' / '+s.attempts+' · '+Math.round((s.accuracy??0)*100)+'%':'尚无已答记录'}
function lastLabel(s:Score){return s.lastAnsweredAt?new Date(s.lastAnsweredAt).toLocaleString():'—'}
type Action='primary'|'archive'|'restore'|'replace';
const opened=ref(false),busy=ref(false),error=ref(''),draft=ref(''),rows=ref<Example[]>([]);
const showArchived=ref(false),editing=ref<string|null>(null),replacement=ref('');
function isStudioLocked(){return busy.value}
function hasStudioDraft(){return !!draft.value.trim()||!!editing.value}
defineExpose({isStudioLocked,hasStudioDraft});
const visible=computed(()=>rows.value.filter(row=>showArchived.value||!row.archivedAt));
const base='/api/words/'+encodeURIComponent(props.wordId)+'/senses/'+encodeURIComponent(props.senseId)+'/examples';
const showPrimary=computed(()=>!!props.primary&&!rows.value.some(row=>row.text===props.primary));
async function request<T>(init?:RequestInit,suffix=''):Promise<T>{
 const res=await fetch(base+suffix,{...init,headers:{'Content-Type':'application/json'}});
 const body=await res.json().catch(()=>null);
 if(!res.ok)throw Error(Array.isArray(body?.message)?body.message.join('；'):body?.message||'请求失败');
 return body;
}
async function readReport(){const next=await request<Report>(undefined,'/report');report.value=next;rows.value=next.rows}
async function load(){if(busy.value)return;busy.value=true;error.value='';try{await readReport()}catch(e){error.value=e instanceof Error?e.message:'读取失败'}finally{busy.value=false}}
function toggle(){opened.value=!opened.value;if(opened.value)void load()}
function edit(row:Example){if(busy.value)return;editing.value=row.id;replacement.value=row.text}
function cancel(){editing.value=null;replacement.value=''}
async function manage(row:Example,action:Action){
 if(busy.value||props.archived)return;
 if(action==='archive'&&!window.confirm('归档此辅助例句？之后仍可恢复。'))return;
 if(action==='primary'&&!window.confirm('设为主例句？后续复习与客观题将使用此语境，已发出的旧题可能失效，历史及日程保持不变。'))return;
 busy.value=true;error.value='';
 try{
  await request({method:'PATCH',body:JSON.stringify({action,version:props.version,...(action==='replace'?{replacement:replacement.value}:{})})},'/'+encodeURIComponent(row.id));
  cancel();
  if(action==='primary'){emit('primary-changed');return}
  await readReport();
 }catch(e){error.value=e instanceof Error?e.message:'操作失败，请重新读取'}finally{busy.value=false}
}
async function save(){
 if(busy.value||props.archived||!draft.value.trim())return;
 busy.value=true;error.value='';
 try{await request({method:'POST',body:JSON.stringify({example:draft.value,version:props.version,text:props.wordText})});draft.value='';await readReport()}catch(e){error.value=e instanceof Error?e.message:'保存失败'}finally{busy.value=false}
}
</script>
<template>
 <div class="example-library">
  <button type="button" class="quiet" :aria-expanded="opened" :disabled="busy" @click="toggle">{{opened?'收起':'查看多语境例句'}}</button>
  <template v-if="opened">
   <p class="sub">主例句用于 FSRS 回忆，客观题可轮换有效语境；编辑辅助例句保留旧版本及出处。</p>
   <p v-if="error" role="alert">{{error}}</p>
   <LoadingSkeleton v-if="busy&&!report&&!rows.length" layout="lines" label="正在读取例句" /><LoadingSkeleton v-else-if="busy" layout="lines" :rows="1" label="正在读取或保存例句"/>
   <div v-if="report&&!managementOnly" class="context-report">
    <div class="row"><strong>语境学习诊断</strong><button type="button" class="quiet" :disabled="busy" @click="load">刷新统计</button></div>
    <div class="context-metrics"><div><strong>{{report.summary.covered}} / {{report.summary.contexts}}</strong><span>已答语境</span></div><div><strong>{{report.summary.unpracticed}}</strong><span>未作答语境</span></div><div><strong>{{report.summary.accuracy===null?'—':Math.round(report.summary.accuracy*100)+'%'}}</strong><span>累计正确率</span></div></div>
    <p class="sub">当前语境中 {{report.summary.correctContexts}} 个至少答对过一次。共 {{report.summary.correct}} / {{report.summary.attempts}} 次答对。大小写及连续空格差异合并统计；归档语境和旧语境不计入当前覆盖。已答正确率仅反映客观题表现。</p>
   </div>
   <article v-if="showPrimary"><span class="sub">当前主例句 · 原有记录</span><p>{{primary}}</p><template v-if="report&&!managementOnly"><p class="sub">{{scoreLabel(report.primaryScore)}}</p><p v-if="report.primaryScore.attempts" class="sub">辨析 {{report.primaryScore.meaning.correct}} / {{report.primaryScore.meaning.attempts}} · 填空 {{report.primaryScore.blank.correct}} / {{report.primaryScore.blank.attempts}} · 最近 {{lastLabel(report.primaryScore)}}</p></template></article>
   <label class="sub"><input v-model="showArchived" type="checkbox"> 显示归档例句</label>
   <article v-for="row in visible" :key="row.id"><span class="sub">{{row.archivedAt?'已归档 · ':''}}{{row.text===primary?'主例句 · ':''}}{{row.sourceKind==='story'?'故事':row.sourceKind==='reading'?'阅读收藏':row.sourceKind==='legacy'?'历史例句':'人工例句'}}<template v-if="row.sourceLabel"> · {{row.sourceLevel}} · {{row.sourceLabel}} · {{row.sourceLocation}}</template></span><p>{{row.text}}</p>
    <p v-if="!managementOnly" class="sub">{{scoreLabel(row.score)}}</p><progress v-if="!managementOnly&&row.score.attempts" :value="row.score.correct" :max="row.score.attempts" :aria-label="scoreLabel(row.score)"/><p v-if="!managementOnly&&row.score.attempts" class="sub">辨析 {{row.score.meaning.correct}} / {{row.score.meaning.attempts}} · 填空 {{row.score.blank.correct}} / {{row.score.blank.attempts}} · 最近 {{lastLabel(row.score)}}</p>
    <div v-if="!archived" class="row"><button v-if="row.archivedAt" type="button" class="quiet" :disabled="busy" @click="manage(row,'restore')">恢复</button><template v-else-if="row.text!==primary"><button type="button" class="quiet" :disabled="busy" @click="manage(row,'primary')">设为主例句</button><button type="button" class="quiet" :disabled="busy" @click="edit(row)">编辑副本</button><button type="button" class="quiet" :disabled="busy" @click="manage(row,'archive')">归档</button></template></div>
    <form v-if="editing===row.id" @submit.prevent="manage(row,'replace')"><label>修改后的例句<textarea v-model="replacement" maxlength="4000" :disabled="busy" rows="2" required/></label><div class="row"><button type="submit" :disabled="busy||!replacement.trim()">保存新版本</button><button type="button" class="quiet" :disabled="busy" @click="cancel">取消</button></div></form>
   </article>
   <details v-if="!managementOnly&&report?.historical.length"><summary>旧语境作答记录（{{report.historical.length}}）</summary><p class="sub">这些原文快照已不在当前例句库，历史成绩保留。</p><article v-for="item in report.historical" :key="item.text"><p>{{item.text}}</p><p class="sub">{{scoreLabel(item.score)}} · 最近 {{lastLabel(item.score)}}</p></article></details>
   <form v-if="!archived" @submit.prevent="save"><label>新增辅助例句<textarea v-model="draft" maxlength="4000" rows="2" :disabled="busy" required placeholder="包含一次完整目标词原形的例句"></textarea></label><button type="submit" :disabled="busy||!draft.trim()">保存辅助例句</button></form>
  </template>
 </div>
</template>
<style scoped>
.example-library{margin:8px 0;overflow-wrap:anywhere}.example-library article{border-top:1px solid #8884;padding:8px 0}.example-library form{display:grid;gap:6px}.example-library label{display:grid;gap:4px}.example-library textarea{width:100%;box-sizing:border-box}.example-library .row{flex-wrap:wrap}.context-report{margin:12px 0;padding:10px;border:1px solid #8884;border-radius:8px}.context-metrics{display:grid;grid-template-columns:repeat(3,minmax(0,1fr));gap:8px;margin:8px 0}.context-metrics div{display:grid;gap:3px}.context-metrics span{font-size:.8rem;color:var(--muted,#777)}.context-metrics strong{font-variant-numeric:tabular-nums}.example-library progress{width:100%;height:8px}
</style>
