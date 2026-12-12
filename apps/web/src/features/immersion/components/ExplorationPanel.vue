<script setup lang="ts">
import { computed, onUnmounted, ref, watch } from 'vue';
import { levels, sites, clues, fresh, loadSave, answer, finish, type Level } from '../model/exploration';
import ExplorationScene from './ExplorationScene.vue';
const props=defineProps<{banks:{id:string;words:{id:string;text:string;meaning:string;part:string;mastery:string}[]}[];current:string|null}>();
const emit=defineEmits<{review:[id:string]}>();
const level=ref<Level>('A2'), site=ref(0), feedback=ref(''), hint=ref(false), final=ref(false), storageError=ref(false);
function read(l:Level){try{return loadSave(localStorage.getItem('lingolife:exploration:v1:'+l))}catch{storageError.value=true;return fresh()}}
const state=ref(read(level.value));
const talking=ref(false), inspected=ref(false), listening=ref(false), transcript=ref(false);
const speechAvailable=typeof window!=='undefined'&&'speechSynthesis' in window&&typeof SpeechSynthesisUtterance!=='undefined';
const observations=[
 {text:'A timetable hangs above the ticket counter. Some of the departures are marked in pencil.',gloss:'售票柜台上方挂着时刻表，部分发车班次用铅笔做了标记。'},
 {text:'An old clock hangs on the wall. The owner keeps the counter clean.',gloss:'墙上挂着一座老钟，店主把柜台保持得很干净。'},
 {text:'Rows of drawers fill the room. A loose sheet of paper lies on the desk.',gloss:'房间里排满了抽屉，桌上放着一张散页。'}
];
function stopSpeech(){if(speechAvailable)window.speechSynthesis.cancel()}
function playEvidence(){if(!speechAvailable)return;stopSpeech();const u=new SpeechSynthesisUtterance(clue.value.text);u.lang='en-US';u.rate=level.value==='A2'?0.85:0.95;window.speechSynthesis.speak(u)}
function resetScene(){stopSpeech();talking.value=false;inspected.value=false;transcript.value=false}
function toggleTalk(){if(talking.value)stopSpeech();talking.value=!talking.value}
watch(listening,()=>{stopSpeech();transcript.value=false});
onUnmounted(stopSpeech);
const clue=computed(()=>clues[level.value][site.value]!);
const complete=computed(()=>state.value.solved.includes(site.value));
const word=computed(()=>{const bank=props.banks.find(b=>b.id===props.current);return (bank?[bank]:props.banks).flatMap(b=>b.words).find(w=>w.text.toLowerCase()===clue.value.word)});
watch(level,l=>{state.value=read(l);site.value=0;feedback.value='';hint.value=false;final.value=false;resetScene()});
watch(state,s=>{try{localStorage.setItem('lingolife:exploration:v1:'+level.value,JSON.stringify(s));storageError.value=false}catch{storageError.value=true}},{flush:'sync'});
function visit(i:number){resetScene();site.value=i;final.value=false;feedback.value='';hint.value=false}
function select(i:number){if(complete.value)return;state.value=answer(state.value,level.value,site.value,i);feedback.value=complete.value?'线索已记录。':'再读一次证词，找出直接支持答案的词句。'}
function checkFinal(i:number){state.value=finish(state.value,i);feedback.value=state.value.finished?'任务完成：你找到了约定地点。':'检查档案馆的留言，再试一次。'}
function reset(){if(!window.confirm('重置当前难度的探索记录？'))return;state.value=fresh();visit(0)}
</script>
<template>
<main class="explore">
 <header class="hero"><div><p class="kicker">THE CITY OF GREYHAVEN · CASE 01</p><h1>灰港 · 无名信件</h1><p>一封没有署名的信，把你带进这座陌生城市。循着证词，找出下一次见面的时间和地点。</p></div><div class="controls"><label>语言难度 <select v-model="level"><option v-for="l in levels" :key="l">{{l}}</option></select></label><button class="secondary" @click="reset">重置本章</button></div></header>
 <div class="stats"><span>调查进度 <b>{{state.solved.length}} / 3</b></span><span>探索经验 <b>{{state.solved.length*25+(state.finished?25:0)}} XP</b></span><span>线索答题次数 <b>{{state.attempts}}</b></span></div>
 <p v-if="storageError" role="alert">浏览器存储不可用，本次进度可能无法保存。</p>
 <div class="world">
  <section class="map" aria-label="灰港探索地图">
   <svg viewBox="0 0 600 350" preserveAspectRatio="xMidYMid slice" aria-hidden="true"><defs><pattern id="city-grid" width="24" height="24" patternUnits="userSpaceOnUse"><path d="M24 0H0V24" fill="none" stroke="#c9b486" stroke-opacity=".12"/></pattern></defs><rect width="600" height="350" fill="#263e40"/><rect width="600" height="350" fill="url(#city-grid)"/><path d="M-20 315Q145 178 310 266T640 133" stroke="#5e8280" stroke-width="54" fill="none"/><path d="M-20 315Q145 178 310 266T640 133" stroke="#abc3af" stroke-opacity=".3" stroke-width="2" fill="none"/><g fill="#a7a17b" opacity=".4" stroke="#d9c397"><path d="M28 25h94v47H28zM143 18h70v44h-70zM370 30h155v52H370zM42 106h82v58H42zM160 112h72v60h-72zM376 115h70v48h-70zM474 114h85v57h-85zM30 210h62v34H30zM335 287h78v43h-78zM478 272h85v54h-85z"/></g><path d="M120 238L294 98 480 228" stroke="#dfc58a" stroke-width="3" stroke-dasharray="7 8" fill="none"/><circle cx="294" cy="98" r="40" fill="none" stroke="#dfc58a" stroke-opacity=".35"/><text x="22" y="330" fill="#c9b486" font-size="12" letter-spacing="3">GREYHAVEN</text></svg>
   <button v-for="(s,i) in sites" :key="s.id" class="pin" :class="{selected:site===i&&!final,solved:state.solved.includes(i)}" :style="{left:s.x+'%',top:s.y+'%'}" :aria-pressed="site===i&&!final" @click="visit(i)"><span>{{state.solved.includes(i)?'✓':s.icon}}</span>{{s.name}}</button>
  </section>
  <section class="journal"><p class="kicker">FIELD JOURNAL</p><h2>调查日志</h2><button v-for="(s,i) in sites" :key="s.id" class="journal-row" @click="visit(i)"><span>{{state.solved.includes(i)?'✓':'○'}}</span><span>{{s.name}}<small>{{state.solved.includes(i)?clues[level][i]?.options[clues[level][i]!.correct]:s.en}}</small></span></button><button class="primary" :disabled="state.solved.length!==3" @click="stopSpeech();final=true;feedback=''">{{state.finished?'查看结局':'汇总线索'}}</button><p class="muted">自由探索三处地点，收集线索后解锁结局。</p></section>
 </div>
 <section class="evidence" v-if="!final">
  <p class="kicker">EVIDENCE {{site+1}} · {{level}}</p><h2>{{sites[site]?.name}}</h2>
  <ExplorationScene :site="site" :inspected="inspected" :talking="talking" @inspect="inspected=!inspected" @talk="toggleTalk"/>
  <div v-if="inspected" class="observation"><p class="kicker">ENVIRONMENT</p><p lang="en">{{observations[site]?.text}}</p><details><summary>查看中文</summary><p>{{observations[site]?.gloss}}</p></details></div>
  <p v-if="!talking" class="muted">与目击者交谈以获取证词，或先观察房间。</p>
  <template v-if="talking">
   <div class="mode"><label><input type="checkbox" v-model="listening" :disabled="!speechAvailable"> 听力模式</label><button v-if="speechAvailable" class="secondary" @click="playEvidence">播放英文证词</button><button v-if="speechAvailable" class="secondary" @click="stopSpeech">停止</button><button v-if="listening" class="secondary" @click="transcript=!transcript">{{transcript?'隐藏原文':'查看原文'}}</button></div>
   <p v-if="!listening||transcript||complete" class="english" lang="en">{{clue.text}}</p><p v-else class="muted">听完证词后选择答案。需要帮助时可查看原文。</p>
  <h3 lang="en">{{clue.question}}</h3><div class="options"><button v-for="(o,i) in clue.options" :key="o" :disabled="complete" :class="{correct:complete&&i===clue.correct}" lang="en" @click="select(i)">{{o}}</button></div>
  <p v-if="feedback" role="status">{{feedback}}</p><button class="secondary" @click="hint=!hint">{{hint?'隐藏提示':'查看提示'}}</button><p v-if="hint">{{clue.hint}}</p>
  <div v-if="complete" class="vocab"><div><p class="kicker">VOCABULARY DISCOVERY</p><strong lang="en">{{clue.word}}</strong> · {{clue.meaning}}<p class="muted">{{word?'已匹配个人目标词汇 · '+(word.meaning||clue.meaning):'本任务原创新词提示'}}</p></div><button v-if="word" class="secondary" @click="emit('review',word.id)">前往词汇复习</button></div>
  </template>
 </section>
 <section class="evidence" v-else><p class="kicker">FINAL DEDUCTION</p><template v-if="state.finished"><h2>河岸之约</h2><p class="english" lang="en">You reach the river at eight. A woman in a blue coat is waiting beneath a street lamp. “You found me,” she says. “Now we can begin.”</p><p>第一章完成 · 探索经验 100 XP。你可以切换语言难度体验同一案件。</p></template><template v-else><h2>最后的推理</h2><p lang="en" class="english">Where and when should you meet the sender?</p><div class="options"><button v-for="(o,i) in ['At the café at six','By the river at eight','At the station at seven']" :key="o" @click="checkFinal(i)">{{o}}</button></div><p role="status">{{feedback}}</p></template></section>
 <footer>实验模块 · 原创预设内容，A2–B2 为目标难度，尚未经过独立 CEFR 审核。探索存档仅保存在本浏览器；经验不代表语言水平，且不自动修改个人词汇星级。</footer>
</main>
</template>
<style scoped>
.explore{max-width:1200px;width:100%;min-width:0;color:#eee4cf;background:#172c2f;border-radius:14px;padding:clamp(16px,3vw,32px);margin:0 auto;align-self:flex-start;box-sizing:border-box}.explore .hero{display:flex;flex-wrap:wrap;align-items:start;justify-content:space-between;gap:16px;margin-bottom:18px}.explore h1,.explore h2{font-family:Georgia,'Noto Serif SC',serif;color:#f3e6c7;letter-spacing:.035em}.explore h1{font-size:clamp(28px,4vw,44px);margin:8px 0}.explore h2{margin:8px 0 14px}.explore p{color:#e5dcc8;line-height:1.75}.explore .kicker{font-size:11px;letter-spacing:.18em;color:#d8bd83;margin:0}.controls{display:flex;align-items:center;gap:8px;flex-wrap:wrap}.controls select{width:auto;background:#263e40;color:#f4e6c6;border:1px solid #827454;border-radius:4px;padding:8px}.stats{display:flex;gap:16px;flex-wrap:wrap;padding:12px 0;border-block:1px solid #6d715b;font-size:13px;color:#c6c8b9;margin-bottom:20px}.stats b{color:#f6d799;margin-left:5px}.world{display:grid;grid-template-columns:minmax(0,1.8fr) minmax(0,1fr);gap:16px}.map{position:relative;min-height:300px;aspect-ratio:12/7;overflow:hidden;border:1px solid #8c7954;border-radius:6px}.map svg{position:absolute;width:100%;height:100%;inset:0}.pin{position:absolute;transform:translate(-50%,-50%);display:grid;justify-items:center;gap:4px;background:#172c2f;color:#f3dfb2;border:1px solid #9c8a61;padding:7px;border-radius:6px;white-space:nowrap;font-size:12px}.pin span{font-family:Georgia,serif;font-size:18px}.pin.selected,.pin.solved{border-color:#f3d78b}.pin.selected{box-shadow:0 0 0 3px #e8cb803f}.journal,.evidence{background:#20383a;border:1px solid #726a4f;border-radius:6px;padding:20px}.journal-row{width:100%;display:flex;text-align:left;align-items:center;gap:12px;background:transparent;color:#f3e7cb;border-bottom:1px solid #5e6b61;border-radius:0;padding:12px 4px}.journal-row small{display:block;color:#b9c7b9;font-weight:400}.explore .primary,.explore .secondary{background:#d1b477;color:#172c2f;border-radius:4px;padding:10px 14px;font-weight:650}.explore .secondary{background:transparent;color:#f2dfb6;border:1px solid #9b8a65}.journal .primary{width:100%;margin-top:16px}.explore button:disabled{opacity:.55;cursor:default}.explore .muted,.explore footer{color:#b8c4b8;font-size:12px}.evidence{margin-top:16px}.english{font-size:clamp(17px,2vw,21px);max-width:78ch}.options{display:grid;gap:8px;margin:12px 0}.options button{background:#294548;color:#f6edd8;border:1px solid #76877c;padding:12px;text-align:left;border-radius:4px}.options button.correct{background:#416553;border-color:#bad19c;opacity:1}.vocab{display:flex;align-items:center;justify-content:space-between;flex-wrap:wrap;gap:12px;border-top:1px solid #6d715b;margin-top:16px;padding-top:16px}.vocab strong{font-size:21px}.explore footer{margin-top:16px;text-align:left}@media(max-width:850px){.world{grid-template-columns:1fr}.map{min-height:220px}.journal{padding:14px}.explore .hero{display:block}.controls{margin-top:10px}}
.observation{border-left:2px solid #b69b66;background:#182f31;padding:12px 16px;margin-bottom:16px}.observation p{margin:6px 0}.observation summary{cursor:pointer;color:#d8bd83;font-size:13px}.mode{display:flex;align-items:center;gap:8px;flex-wrap:wrap;margin:12px 0}.mode label{display:flex;gap:5px;align-items:center;font-size:13px}.mode input{width:auto;accent-color:#d1b477}.explore button:focus-visible{outline:2px solid #f2d395;outline-offset:2px}
@media(prefers-reduced-motion:no-preference){.explore .pin,.options button{transition:background-color .16s,border-color .16s,box-shadow .16s}.options button:not(:disabled):hover{border-color:#d1b477;background:#365254}}
</style>
