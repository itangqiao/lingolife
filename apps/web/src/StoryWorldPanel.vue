<script setup lang="ts">
import { computed, onMounted, onUnmounted, ref, watch } from 'vue';
type Level='A2'|'B1'|'B2';
type Relationship={trust:number;closeness:number;cooperation:number;relationship:'acquaintance'|'familiar'|'collaborator'|'friends'|'dating'|'study-partners';events:number};
type Character={id:string;name:string;profile:{role:string;place:string;description:string};relationship:Relationship};
type Event={id:string;characterId:string;chapterId:string;chapterIndex:number;title:string;category:string;status:'ready'|'completed'|'chapter-locked'|'choice-locked'|'alternate-path'|'waiting'|'relationship-locked';optionalRomance:boolean;message?:string;choices?:{reply:string}[]};
type History={id:string;eventId:string;day:number;characterId:string;characterName:string;title:string;reply:string;outcome:string;trust:number;closeness:number;cooperation:number;relationship?:string};
type World={day:number;version:number;ready:number;canAdvance:boolean;characters:Character[];events:Event[];history:History[];notice:string};
const props=defineProps<{level:Level}>();
const world=ref<World|null>(null),busy=ref(false),error=ref(''),tab=ref<'events'|'people'|'history'>('events'),selected=ref(''),showLocked=ref(false),allowRomance=ref(false),category=ref(''),choice=ref<number|null>(null),pending=ref<{path:string;body:Record<string,unknown>}|null>(null),lastOutcome=ref<History|null>(null);
let epoch=0;
const categories:Record<string,string>={friendship:'友谊',work:'工作合作',home:'合租生活',daily:'日常出行',education:'学习成长',community:'社区服务'};
const places:Record<string,string>={home:'住处',library:'图书馆',café:'咖啡馆',centre:'社区中心',office:'办公室',transport:'交通站点'};
const statuses:Record<string,string>={ready:'可参与',completed:'已完成','chapter-locked':'等待主线进度','choice-locked':'等待前置事件','alternate-path':'另一剧情分支',waiting:'等待下一模拟日','relationship-locked':'等待关系发展'};
const relationshipNames:Record<string,string>={acquaintance:'相识',familiar:'熟悉',collaborator:'合作伙伴',friends:'朋友',dating:'尝试约会', 'study-partners':'学习伙伴'};
const events=computed(()=>world.value?.events.filter(e=>(allowRomance.value||!e.optionalRomance)&&(showLocked.value||e.status==='ready')&&(!category.value||e.category===category.value))||[]);
const active=computed(()=>world.value?.events.find(e=>e.id===selected.value&&e.status==='ready'));
const character=(id:string)=>world.value?.characters.find(c=>c.id===id);
const readyCount=computed(()=>world.value?.events.filter(e=>e.status==='ready'&&(allowRomance.value||!e.optionalRomance)).length??0);
const canAdvance=computed(()=>world.value?.events.some(e=>e.status==='waiting'&&(allowRomance.value||!e.optionalRomance))??false);
async function request(path='',body?:unknown){const r=await fetch('/api/story/world'+path+'?level='+props.level,body===undefined?{}:{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify(body)});const data=await r.json();if(!r.ok)throw Error(Array.isArray(data.message)?data.message.join('；'):data.message||'世界读取失败');return data as World}
async function load(){const e=++epoch;busy.value=true;error.value='';pending.value=null;try{const w=await request();if(e===epoch)world.value=w}catch(err){if(e===epoch)error.value=err instanceof Error?err.message:'读取失败'}finally{if(e===epoch)busy.value=false}}
async function submit(path:string,body:Record<string,unknown>){if(busy.value)return;const e=epoch;busy.value=true;error.value='';pending.value={path,body};try{const w=await request(path,body);if(e!==epoch)return;world.value=w;lastOutcome.value=path==='/choice'?w.history.find(h=>h.id===body.id)??null:null;pending.value=null;selected.value='';choice.value=null}catch(err){if(e===epoch)error.value=(err instanceof Error?err.message:'保存失败')+'。可以重试同一请求，或刷新最新状态。'}finally{if(e===epoch)busy.value=false}}
function choose(e:Event){if(busy.value||pending.value||e.status!=='ready')return;selected.value=e.id;choice.value=null;lastOutcome.value=null}
function confirmChoice(){const e=active.value,w=world.value;if(!e||!w||choice.value===null||pending.value)return;void submit('/choice',{id:crypto.randomUUID(),eventId:e.id,choice:choice.value,version:w.version})}
function nextDay(){if(world.value&&canAdvance.value&&!pending.value)void submit('/day',{version:world.value.version})}
function retry(){const p=pending.value;if(p)void submit(p.path,p.body)}
function switchTab(t:typeof tab.value){tab.value=t;selected.value='';choice.value=null}
watch(()=>props.level,()=>{world.value=null;selected.value='';choice.value=null;lastOutcome.value=null;tab.value='events';category.value='';showLocked.value=false;allowRomance.value=false;void load()});onMounted(()=>void load());onUnmounted(()=>{epoch++});
</script>
<template>
<section class="panel world">
 <header class="world-header"><div><p class="eyebrow">LINGOLIFE · OPEN WORLD</p><h2>开放世界 · {{level}}</h2><p class="note">角色记忆、生活选择与关系发展；与主线等级独立。</p></div><button class="quiet" :disabled="busy" @click="load">刷新世界</button></header>
 <p v-if="error" class="note" role="alert">{{error}}</p><button v-if="pending" class="quiet" :disabled="busy" @click="retry">重试同一请求</button>
 <template v-if="world">
 <div class="world-stats"><div><small>模拟日期</small><strong>Day {{world.day}}</strong></div><div><small>可参与事件</small><strong>{{readyCount}}</strong></div><div><small>已相识人物</small><strong>{{world.characters.length}}</strong></div><div><small>已完成支线</small><strong>{{world.history.length}}</strong></div></div>
 <div class="actions"><button v-for="t in [{id:'events',label:'生活事件'},{id:'people',label:'人物关系'},{id:'history',label:'故事日记'}] as const" :key="t.id" class="quiet" :class="{selected:tab===t.id}" :aria-pressed="tab===t.id" :disabled="busy||!!pending" @click="switchTab(t.id)">{{t.label}}</button><button :disabled="busy||!!pending||!canAdvance" @click="nextDay">进入下一模拟日</button></div>
 <p class="note">{{world.notice}}</p>
 <div v-if="tab==='events'">
  <div v-if="lastOutcome" class="outcome"><strong>{{lastOutcome.characterName}} · {{lastOutcome.title}}</strong><p lang="en">{{lastOutcome.reply}}</p><p>{{lastOutcome.outcome}}</p><small>信任 +{{lastOutcome.trust}} · 亲近 +{{lastOutcome.closeness}} · 合作 +{{lastOutcome.cooperation}}</small></div>
  <div class="filters"><label>事件类型<select v-model="category"><option value="">全部</option><option v-for="(label,key) in categories" :key="key" :value="key">{{label}}</option></select></label><label><input v-model="showLocked" type="checkbox"> 显示未解锁事件</label><label><input v-model="allowRomance" type="checkbox" :disabled="busy||!!pending" @change="selected='';choice=null"> 显示可选成年约会支线</label></div>
  <article v-if="active" class="event-detail"><small>{{character(active.characterId)?.name}} · {{categories[active.category]}}</small><h3>{{active.title}}</h3><p lang="en" class="message">{{active.message}}</p><p class="note">选择你真正想表达的回应。这里记录生活选择，不判断英语对错。</p><button v-for="(c,i) in active.choices" :key="i" class="quiet choice" :class="{selected:choice===i}" :aria-pressed="choice===i" :disabled="busy||!!pending" @click="choice=i">{{c.reply}}</button><button :disabled="choice===null||busy||!!pending" @click="confirmChoice">确认选择</button></article>
  <div class="world-grid"><article v-for="e in events" :key="e.id" class="event-card"><small>{{categories[e.category]||e.category}} · 第 {{e.chapterIndex+1}} 章</small><h3>{{e.title}}</h3><p class="note">{{character(e.characterId)?.name||'待相识人物'}} · {{statuses[e.status]}}</p><p v-if="e.status==='ready'" lang="en">{{e.message}}</p><button class="quiet" :disabled="e.status!=='ready'||busy||!!pending" @click="choose(e)">{{e.status==='ready'?'参与事件':statuses[e.status]}}</button></article></div>
  <p v-if="!events.length" class="note">当前没有符合筛选条件的事件。继续完成主线或查看等待中的支线。</p>
 </div>
 <div v-else-if="tab==='people'" class="world-grid"><article v-for="c in world.characters" :key="c.id" class="event-card"><div class="person-head"><div class="initial">{{c.name[0]}}</div><div><h3>{{c.name}}</h3><small>{{c.profile.role}} · {{places[c.profile.place]||c.profile.place}}</small></div></div><p class="note">{{c.profile.description}}</p><p><strong>{{relationshipNames[c.relationship.relationship]}}</strong> · {{c.relationship.events}} 次生活互动</p><div class="relations"><span>信任 <strong>{{c.relationship.trust}}</strong></span><span>亲近 <strong>{{c.relationship.closeness}}</strong></span><span>合作 <strong>{{c.relationship.cooperation}}</strong></span></div><p v-if="c.relationship.events" class="note">最近互动：{{world.history.find(h=>h.characterId===c.id)?.outcome}}</p></article><p v-if="!world.characters.length" class="note">完成主线章节后相识人物。</p></div>
 <div v-else><article v-for="h in world.history" :key="h.id" class="diary"><small>Day {{h.day}} · {{h.characterName}}</small><h3>{{h.title}}</h3><p lang="en">{{h.reply}}</p><p>{{h.outcome}}</p></article><p v-if="!world.history.length" class="note">尚无支线选择记录。</p></div>
 </template><p v-else class="note">正在读取开放世界…</p>
</section>
</template>
<style scoped>
.world-header,.actions,.filters,.person-head{display:flex;align-items:center;gap:10px;flex-wrap:wrap}.world-header{justify-content:space-between;align-items:flex-start}.note,small{font-size:13px;opacity:.8;line-height:1.6}.world-stats{display:grid;grid-template-columns:repeat(auto-fit,minmax(110px,1fr));gap:8px;margin:12px 0}.world-stats>div,.event-card,.event-detail,.outcome,.diary{border:1px solid #99999940;border-radius:10px;padding:12px}.world-stats strong{display:block;font-size:22px;margin-top:5px}.world-grid{display:grid;grid-template-columns:repeat(auto-fit,minmax(220px,1fr));gap:12px}.event-card h3,.diary h3{margin:6px 0}.event-card button{width:100%}.filters{margin:12px 0;font-size:13px}.filters label{display:flex;gap:6px;align-items:center}.event-detail,.outcome,.diary{margin:12px 0}.event-detail .message{font-size:18px;line-height:1.7}.choice{display:block;width:100%;text-align:left;margin:8px 0;white-space:normal}.selected{outline:2px solid #6276c7;outline-offset:-2px}.initial{width:40px;height:40px;display:grid;place-items:center;border-radius:12px;background:#6276c71c;font-weight:600;font-size:20px}.relations{display:grid;grid-template-columns:repeat(3,minmax(0,1fr));gap:6px;font-size:12px}.relations span{padding:7px;background:#88888812;border-radius:6px}.relations strong{display:block;font-size:18px}.diary p,.event-card p{line-height:1.6}
</style>
