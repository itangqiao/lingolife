<script setup lang="ts">
import LoadingSkeleton from '../../shared/components/LoadingSkeleton.vue';
import { computed, onMounted,onUnmounted, ref, watch } from 'vue';
import TrainingModuleHeader from '../../shared/components/TrainingModuleHeader.vue';
type Level='A2'|'B1'|'B2';
type Item={senseId:string;revisionId:string;chapterId:string;title:string;meaning:string;blank:string;options:string[]};
type Queue={items:Item[];available:number;choiceAttempts:number;choiceCorrect:number;expressionAttempts:number;independentExpressions:number;notice:string};
type Result={correct:boolean|null;targetPresent:boolean|null;selfAssessment:string|null;context:string;meaning:string;text:string;notice:string};
const props=defineProps<{level:Level}>();
const queue=ref<Queue|null>(null),items=ref<Item[]>([]),index=ref(0),busy=ref(false),error=ref(''),started=ref(false),chosen=ref<Result|null>(null),expression=ref(''),assessment=ref(''),result=ref<Result|null>(null),id=ref(''),pending=ref<{kind:'choice'|'expression';answer:string;selfAssessment?:string}|null>(null);
const item=computed(()=>items.value[index.value]);
let epoch=0;
async function request<T>(body?:unknown):Promise<T>{const r=await fetch('/api/story/sense-usage?level='+props.level,body===undefined?{}:{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify(body)});const data=await r.json();if(!r.ok)throw Error(Array.isArray(data.message)?data.message.join('；'):data.message||'请求失败');return data}
async function load(){const e=++epoch;busy.value=true;error.value='';try{const q=await request<Queue>();if(e===epoch)queue.value=q}catch(err){if(e===epoch)error.value=err instanceof Error?err.message:'读取失败'}finally{if(e===epoch)busy.value=false}}
function reset(){started.value=false;items.value=[];index.value=0;clearCard()}
function clearCard(){chosen.value=null;expression.value='';assessment.value='';result.value=null;pending.value=null;id.value=crypto.randomUUID()}
function start(){if(busy.value||!queue.value?.items.length)return;reset();items.value=[...queue.value.items];started.value=true}
async function stop(){reset();await load()}
async function submit(kind:'choice'|'expression',answer:string,selfAssessment?:string){
 const current=item.value;if(!current||busy.value)return;
 const data={kind,answer,selfAssessment};if(pending.value&&JSON.stringify(pending.value)!==JSON.stringify(data))return;
 const e=epoch;pending.value=data;busy.value=true;error.value='';
 try{const reply=await request<Result>({id:id.value,senseId:current.senseId,revisionId:current.revisionId,...data});if(e!==epoch)return;
 if(kind==='choice'){chosen.value=reply;id.value=crypto.randomUUID()}else result.value=reply;
 pending.value=null;
 }catch(err){if(e===epoch)error.value=(err instanceof Error?err.message:'提交失败')+'；请重试同一答案，或退出后刷新。'}finally{if(e===epoch)busy.value=false}
}
function next(){if(busy.value||!result.value)return;index.value++;clearCard()}
watch(()=>props.level,()=>{reset();queue.value=null;void load()});onMounted(()=>void load());onUnmounted(()=>{epoch++});
function allowLeave(){if(busy.value)return false;return !(started.value&&!!item.value)||window.confirm('离开此练习？已经保存的记录会保留，当前未提交内容将丢失。')}
function hasUnsavedWork(){return busy.value||!!pending.value||!!(started.value&&item.value)}
defineExpose({allowLeave,hasUnsavedWork});
</script>
<template>
<section class="panel usage training-module">
 <TrainingModuleHeader eyebrow="USE IN CONTEXT" title="语境运用练习" description="原句选词与迁移表达 · 每组最多 5 个义项" :level="level" :stage="4">
  <template #actions><button class="quiet" :disabled="busy" @click="stop">{{started?'退出并刷新':'刷新'}}</button></template>
 </TrainingModuleHeader>
 <p v-if="error" class="note" role="alert">{{error}}</p>
 <template v-if="!started&&queue"><div class="usage-stats training-metrics"><div class="training-metric"><small>可练义项</small><strong>{{queue.available}}</strong></div><div class="training-metric"><small>原句选词正确 / 总次</small><strong>{{queue.choiceCorrect}} / {{queue.choiceAttempts}}</strong></div><div class="training-metric"><small>独立表达自评 / 总次</small><strong>{{queue.independentExpressions}} / {{queue.expressionAttempts}}</strong></div></div><p class="note">{{queue.notice}}</p><button v-if="queue.items.length" :disabled="busy" @click="start">开始练习 · {{queue.items.length}} 项</button><p v-else class="note">先在故事中确认理解或完成回忆，积累真实练习语境。</p></template>
 <template v-else-if="started"><p class="note">已完成 {{index}} / {{items.length}} 项</p><progress class="training-progress" :value="index" :max="items.length"/>
 <div v-if="item" class="usage-card training-practice-card"><small>{{item.title}}</small><h3>1 · 还原故事原句</h3><p lang="en" class="sentence">{{item.blank}}</p><p class="note">目标含义：{{item.meaning}}</p><div v-if="!chosen" class="choices"><button v-for="option in item.options" :key="option" class="quiet training-choice" :disabled="busy||(pending!==null&&pending.answer!==option)" @click="submit('choice',option)">{{option}}</button></div><template v-else><p class="note">{{chosen.correct?'原句还原正确':'请对照原句复习'}}</p><p lang="en">{{chosen.context}}</p><h3>2 · 换一个真实生活情境</h3><p class="note">假设你正在与朋友、同事或店员交谈，用 <strong>{{chosen.text}}</strong>（{{chosen.meaning}}）用相同义项表达新的内容或回应。写1–2句英文，无需复述原句。</p><textarea v-model="expression" rows="4" maxlength="2000" :disabled="busy||!!pending||!!result" placeholder="Write your own response..." aria-label="英文表达"></textarea><p class="note">核对：是否使用了当前含义？句子是否完整？表达是否适合这个情境？</p><div class="choices"><label v-for="a in [{v:'independent',t:'独立完成'},{v:'assisted',t:'借助示例或帮助'},{v:'uncertain',t:'不确定是否正确'}]" :key="a.v"><input v-model="assessment" type="radio" :value="a.v" :disabled="busy||!!pending||!!result"> {{a.t}}</label></div><button v-if="!result" :disabled="busy||!expression.trim()||!assessment" @click="submit('expression',expression,assessment)">保存表达及自评</button><div v-else><p class="note">已记录自评。{{result.targetPresent?'检测到原词形。':'未检测到原词形（可能使用了变形）。'}}{{result.notice}}</p><button :disabled="busy" @click="next">下一项</button></div></template></div><div v-else><h3>本组练习完成</h3><button :disabled="busy" @click="stop">返回并更新学习记录</button></div></template><LoadingSkeleton v-else-if="busy" layout="word" label="正在读取练习" />
</section>
</template>
<style scoped>
.usage header{display:flex;justify-content:space-between;gap:12px;align-items:flex-start}.note{font-size:13px;opacity:.78;line-height:1.6}.usage-stats{display:grid;grid-template-columns:repeat(3,minmax(0,1fr));gap:8px;margin:12px 0}.usage-stats>div,.usage-card{border:1px solid #a0a0a044;border-radius:10px;padding:12px}.usage-stats strong{display:block;font-size:20px;margin-top:5px}.usage progress{width:100%;margin-bottom:12px}.choices{display:flex;flex-wrap:wrap;gap:8px;margin:10px 0}.sentence{font-size:20px;line-height:1.8}.usage textarea{width:100%;resize:vertical}.usage-card h3{margin-top:14px}.usage label{font-size:13px;display:flex;align-items:center;gap:4px}
</style>
