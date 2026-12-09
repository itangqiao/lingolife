<script setup lang="ts">
import { computed, nextTick, ref } from 'vue';
import StudioCardHandoff from './StudioCardHandoff.vue';
import { shouldSendOnEnter } from './chat-compose';
type Mode='cards'|'reading'|'exercise'|'story';
type Level='A1'|'A2'|'B1'|'B2'|'C1'|'C2';
type Turn={role:'user'|'assistant';content:string};
const props=defineProps<{disabled:boolean;banks:{id:string;name:string}[];currentBankId:string|null}>();
const emit=defineEmits<{busy:[value:boolean];dirty:[value:boolean];navigate:[tab:'edit'|'banks'];cards:[bankId:string,count:number]}>();
const modes:{value:Mode;label:string;prompt:string}[]=[
 {value:'cards',label:'词卡',prompt:'生成 20 条职场高频词汇和搭配，每条包含词性、中文释义及自然例句。'},
 {value:'reading',label:'阅读',prompt:'创作一篇完整的日常职场故事，附主旨题、信息定位题和参考答案。'},
 {value:'exercise',label:'练习',prompt:'设计一组高频搭配识别练习，附答案和简短解释。'},
 {value:'story',label:'故事策划',prompt:'策划一个连续三章的生活故事，保持人物和情节连贯。'}
];
const provider=ref<'codex'|'api'>('codex'),mode=ref<Mode>('cards'),level=ref<Level>('B1');
const turns=ref<Turn[]>([]),draft=ref(''),pending=ref(''),busy=ref(false),error=ref(''),copied=ref(''),list=ref<HTMLElement|null>(null),input=ref<HTMLTextAreaElement|null>(null);
const handoff=ref<string|null>(null),handoffBusy=ref(false);
const locked=computed(()=>props.disabled||busy.value||handoffBusy.value);
function handoffStatus(value:boolean){handoffBusy.value=value;emit('busy',value)}
function startHandoff(text:string){if(locked.value)return;if(handoff.value!==null&&!window.confirm('替换正在审核的词卡候选？'))return;handoff.value=text}
function finishHandoff(bankId:string,count:number){handoff.value=null;emit('cards',bankId,count)}
const contextSize=computed(()=>turns.value.reduce((n,t)=>n+t.content.length,0)+draft.value.trim().length);
const canSend=computed(()=>!locked.value&&!!draft.value.trim()&&draft.value.length<=3000&&turns.value.length<10&&contextSize.value<=30000);
const hasContent=()=>!!(draft.value.trim()||turns.value.length||pending.value);
function changed(){emit('dirty',hasContent())}
function reset(){if(locked.value||(hasContent()&&!window.confirm('清空本次创作对话及候选？请先复制需要保留的内容。')))return;turns.value=[];draft.value='';handoff.value=null;error.value='';copied.value='';changed()}
function fillPrompt(){if(locked.value)return;if(draft.value.trim()&&!window.confirm('替换当前未发送指令？'))return;draft.value=modes.find(m=>m.value===mode.value)?.prompt||'';changed();void nextTick(()=>input.value?.focus())}
async function bottom(){await nextTick();if(list.value)list.value.scrollTop=list.value.scrollHeight}
async function send(){
 if(!canSend.value)return;
 const text=draft.value.trim();
 if(!window.confirm('将本次创作指令和本对话历史发送给 '+(provider.value==='codex'?'本机 Codex 所用模型':'已配置的第三方模型')+'，可能消耗额度。继续？'))return;
 busy.value=true;emit('busy',true);pending.value=text;error.value='';copied.value='';changed();void bottom();
 const requestedMode=mode.value,requestedLevel=level.value;
 const messages:Turn[]=[...turns.value,{role:'user',content:text}];
 try{
  const res=await fetch('/api/cms/story/assistant',{method:'POST',headers:{'Content-Type':'application/json','X-Lingo-Local-Studio':'1'},body:JSON.stringify({provider:provider.value,mode:requestedMode,level:requestedLevel,messages,consent:true})});
  const body=await res.json();
  if(!res.ok)throw Error(Array.isArray(body.message)?body.message.join('；'):body.message||'模型调用失败');
  if(body.mode!==requestedMode||body.level!==requestedLevel||typeof body.reply!=='string'||!body.reply.trim()||body.reply.length>12000)throw Error('模型响应与当前创作请求不匹配');
  turns.value=[...messages,{role:'assistant',content:body.reply}];draft.value='';
 }catch(e){error.value=e instanceof Error?e.message:'生成失败，指令已保留'}finally{pending.value='';busy.value=false;emit('busy',false);changed();void bottom();void nextTick(()=>input.value?.focus())}
}
function onKey(event:KeyboardEvent){if(shouldSendOnEnter(event)){event.preventDefault();void send()}}
async function copyCandidate(text:string){
 copied.value='';try{await navigator.clipboard.writeText(text);copied.value='已复制候选内容'}catch{copied.value='无法访问剪贴板，请选中文本手动复制'}
}
</script>
<template>
<section class="panel studio-assistant" aria-label="AI 内容创作助手">
 <div class="section-title"><div><h2>AI 内容创作助手</h2><p class="sub">独立创作对话 · 候选内容需人工审核</p></div><button type="button" class="quiet" :disabled="locked" @click="reset">新创作</button></div>
 <div class="assistant-controls">
  <label>创作类型<select v-model="mode" :disabled="locked||!!turns.length"><option v-for="m in modes" :key="m.value" :value="m.value">{{m.label}}</option></select></label>
  <label>目标等级<select v-model="level" :disabled="locked||!!turns.length"><option v-for="l in ['A1','A2','B1','B2','C1','C2']" :key="l" :value="l">{{l}}</option></select></label>
  <label>模型<select v-model="provider" :disabled="locked||!!turns.length"><option value="codex">本地 Codex CLI</option><option value="api">第三方 API</option></select></label>
 </div>
 <p class="sub">仅发送本次创作对话；不自动附加个人词库、历史学习记录或当前章节。生成内容未经来源及难度验证。每次最多 5 轮，切换类型或等级请开始新创作。</p>
 <div ref="list" class="assistant-messages" role="log" aria-live="polite" :aria-busy="busy">
  <div v-if="!turns.length&&!pending" class="assistant-empty"><strong>从一条创作指令开始</strong><p class="sub">可进一步要求调整难度、内容长度、词汇覆盖或题型。</p><button type="button" class="quiet" :disabled="locked" @click="fillPrompt">使用 {{modes.find(m=>m.value===mode)?.label}} 示例指令</button></div>
  <article v-for="(turn,i) in turns" :key="i" class="assistant-turn" :class="turn.role"><small>{{turn.role==='user'?'你':'AI · 待审核候选'}}</small><div>{{turn.content}}</div><button v-if="turn.role==='assistant'" type="button" class="quiet" @click="copyCandidate(turn.content)">复制候选</button><button v-if="turn.role==='assistant'&&mode==='cards'" type="button" class="quiet" :disabled="locked" @click="startHandoff(turn.content)">匹配并加入建卡</button></article>
  <article v-if="pending" class="assistant-turn user"><small>你 · 发送中</small><div>{{pending}}</div></article><p v-if="busy" class="sub">正在生成候选内容…</p>
 </div>
 <StudioCardHandoff v-if="handoff!==null" :key="handoff" :raw="handoff" :banks="banks" :current-bank-id="currentBankId" :disabled="disabled||busy" @busy="handoffStatus" @cancel="handoff=null" @staged="finishHandoff"/>
 <p v-if="error" class="error" role="alert">{{error}} · 可重试当前指令（可能再次消耗额度）。</p>
 <p v-if="copied" class="sub" role="status">{{copied}}</p>
 <form class="assistant-compose" @submit.prevent="send"><textarea ref="input" v-model="draft" aria-label="创作指令" placeholder="输入生成要求或修改意见…" maxlength="3000" rows="4" :disabled="locked" @input="changed" @keydown="onKey"></textarea><div class="row"><span class="sub">Enter 发送 · Shift+Enter 换行 · {{draft.length}} / 3000</span><button type="submit" :disabled="!canSend">{{busy?'生成中…':'发送'}}</button></div></form>
 <p v-if="turns.length>=10||contextSize>30000" class="sub">达到本次对话上限，请复制候选后新建创作。</p>
 <div class="row"><button type="button" class="quiet" :disabled="locked" @click="emit('navigate','banks')">进入词库管理</button><button type="button" class="quiet" :disabled="locked" @click="emit('navigate','edit')">进入正式章节编辑</button></div>
 <p class="sub">本次对话保留在当前管理台内存中；复制候选后可进入对应编辑或导入工具。故事策划与正式章节生成各自独立。</p>
</section>
</template>
<style scoped>
.assistant-controls{display:grid;grid-template-columns:repeat(3,minmax(0,1fr));gap:12px}.assistant-controls label{display:grid;gap:6px;font-size:13px}.assistant-controls select{width:100%;min-width:0}.assistant-messages{min-height:220px;max-height:55vh;overflow:auto;display:flex;flex-direction:column;gap:12px;padding:14px 0;border-block:1px solid #9994}.assistant-empty{padding:16px;text-align:center}.assistant-turn{max-width:92%;padding:12px;border:1px solid #9994;border-radius:10px;white-space:pre-wrap;overflow-wrap:anywhere;line-height:1.65}.assistant-turn small{display:block;margin-bottom:6px;color:inherit;opacity:.7}.assistant-turn.user{align-self:flex-end;background:#5268d811}.assistant-turn.assistant{align-self:flex-start}.assistant-turn button{margin-top:8px}.assistant-compose textarea{width:100%;box-sizing:border-box;resize:vertical;margin:10px 0}.assistant-compose .row{justify-content:space-between;flex-wrap:wrap;gap:8px}.assistant-compose button{min-width:100px}.studio-assistant .section-title{flex-wrap:wrap}@media(max-width:600px){.assistant-controls{grid-template-columns:1fr}}
</style>
