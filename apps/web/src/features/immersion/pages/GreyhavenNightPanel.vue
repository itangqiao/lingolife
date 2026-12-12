<script setup lang="ts">
import {computed,nextTick,onUnmounted,ref,watch} from 'vue';
import {gsap} from 'gsap';
import {DialogRoot,DialogPortal,DialogOverlay,DialogContent,DialogTitle,DialogDescription,DialogClose,ProgressRoot,ProgressIndicator} from 'reka-ui';
import {scenes,cast,restoreNight,encodeNight,chooseNight,relationship,ending,nightContext,availableNightChoices} from '../model/exploration-night';
const props=defineProps<{banks:{id:string;words:{id:string;text:string;meaning:string}[]}[];current:string|null}>();
const emit=defineEmits<{review:[id:string]}>();
import {greyhavenArt} from '../model/greyhaven-art';
import RouteBreadcrumbs from '../../../layouts/RouteBreadcrumbs.vue';
const key='lingolife:greyhaven-night:v2',legacyKey='lingolife:greyhaven-night:v1';
const chapterRef=ref<HTMLElement|null>(null),portraitRef=ref<SVGGElement|null>(null);
let motionContext:gsap.Context|undefined,motionTimeline:gsap.core.Timeline|undefined,reactionTween:gsap.core.Tween|undefined;
const motionEnabled=ref(false),legacyAmbiguous=ref(false),artFailed=ref(false);
const storageError=ref(false);
function read(){try{const restored=restoreNight(localStorage.getItem(key),localStorage.getItem(legacyKey));legacyAmbiguous.value=restored.ambiguous;return restored.state}catch{storageError.value=true;return {choices:[]}}}
const state=ref(read()), step=ref(Math.min(state.value.choices.length,scenes.length-1));
const consent=ref(false), notice=ref(true), translation=ref(false), showEnding=ref(false), speechError=ref('');
const scene=computed(()=>scenes[step.value]!);
const art=computed(()=>greyhavenArt[scene.value.id]);
const backgroundUrl=computed(()=>import.meta.env.BASE_URL+art.value.background);
const selected=computed(()=>state.value.choices[step.value]);
const reaction=computed(()=>selected.value===undefined?undefined:scene.value.choices[selected.value]);
const stats=computed(()=>relationship(state.value));
function bondLabel(id:string){const score=id==='vesper'?stats.value.vesper:id==='silas'?stats.value.silas:stats.value.dahlia;return score>=4?'建立信任':score>=2?'开始合作':score>=1?'相互试探':'保持距离'}
const result=computed(()=>ending(state.value));
const beforeScene=computed(()=>({choices:state.value.choices.slice(0,step.value)}));
const context=computed(()=>nightContext(beforeScene.value));
const labels=computed(()=>availableNightChoices(beforeScene.value));
const epilogue=computed(()=>result.value?nightContext(state.value):'');
const word=computed(()=>{const b=props.banks.find(x=>x.id===props.current);return (b?[b]:props.banks).flatMap(x=>x.words).find(w=>w.text.trim().toLowerCase()===scene.value.word)});
const canSpeak=typeof window!=='undefined'&&'speechSynthesis' in window&&typeof SpeechSynthesisUtterance!=='undefined';
function stop(){if(canSpeak)window.speechSynthesis.cancel()}
function speak(text:string){if(!canSpeak)return;stop();speechError.value='';const u=new SpeechSynthesisUtterance(text);u.lang='en-US';u.rate=.92;u.onerror=e=>{if(e.error!=='canceled'&&e.error!=='interrupted')speechError.value='当前语音播放失败，可继续阅读原文。'};window.speechSynthesis.speak(u)}
watch(state,s=>{try{localStorage.setItem(key,encodeNight(s));storageError.value=false;legacyAmbiguous.value=false}catch{storageError.value=true}},{flush:'sync'});
watch(step,()=>{stop();translation.value=false;speechError.value='';artFailed.value=false});
function clearMotion(){reactionTween?.kill();reactionTween=undefined;motionTimeline?.kill();motionTimeline=undefined;motionContext?.revert();motionContext=undefined;}
function reducedMotion(){return window.matchMedia?.('(prefers-reduced-motion: reduce)').matches??false}
watch([step,consent,showEnding,motionEnabled],async()=>{clearMotion();await nextTick();if(consent.value&&!showEnding.value&&motionEnabled.value&&!reducedMotion())playScene()});
watch(reaction,async(value)=>{await nextTick();if(!motionEnabled.value||!consent.value||showEnding.value||!portraitRef.value||reducedMotion())return;reactionTween?.kill();reactionTween=gsap.to(portraitRef.value,{rotation:value?.expression==='angry'?-1.1:value?.expression==='soft'?.6:0,duration:.45,ease:'power2.out',transformOrigin:'50% 45%'});});
function playScene(){
 const root=chapterRef.value;if(!root)return;
 motionContext=gsap.context(()=>{
  const sceneArt=root.querySelector('.stage svg'),location=root.querySelector('.location'),dialogue=root.querySelector('.dialogue');
  if(!sceneArt||!location||!dialogue)return;
  motionTimeline=gsap.timeline({defaults:{ease:'power2.out'}});
  motionTimeline.fromTo(sceneArt,{autoAlpha:0,y:8,scale:1.012},{autoAlpha:1,y:0,scale:1,duration:.55});
  motionTimeline.fromTo(location,{autoAlpha:0,x:-8},{autoAlpha:1,x:0,duration:.32},'-.25');
  motionTimeline.fromTo(dialogue,{autoAlpha:0,y:6},{autoAlpha:1,y:0,duration:.35},'-.15');
 },root);
}
onUnmounted(()=>{stop();clearMotion()});
function choose(i:number){if(!consent.value||selected.value!==undefined||step.value!==state.value.choices.length)return;state.value=chooseNight(state.value,i)}
function next(){if(!reaction.value)return;stop();if(step.value===scenes.length-1)showEnding.value=true;else step.value++}
function reset(){if(!window.confirm('重新体验本章？仅重置灰港夜话的选择记录。'))return;stop();state.value={choices:[]};step.value=0;showEnding.value=false;translation.value=false}
const expressions={guarded:'警觉 · 克制',soft:'放松 · 微笑',angry:'恼怒 · 紧绷'};
</script>
<template>
<main class="night">
 <header class="hero"><div><p class="kicker">GREYHAVEN / NIGHT CHRONICLES</p><h1>灰港 · 夜话</h1><p>一夜之间，交易、背叛和私人关系迫使你作出选择。</p><RouteBreadcrumbs/></div><div class="view-controls"><label><input type="checkbox" v-model="motionEnabled"> 电影式过场</label><button class="ghost" @click="reset">重新体验</button></div></header>
 <DialogRoot v-model:open="notice">
  <DialogPortal><DialogOverlay class="night-overlay"/><DialogContent class="night-dialog">
   <DialogTitle>成人向剧情提示</DialogTitle><DialogDescription>本章面向成年玩家，包含酒馆、粗俗语言、威胁、背叛、浪漫张力和人际边界。角色均为成年人。可随时退出。</DialogDescription>
   <div class="dialog-actions"><DialogClose as-child><button type="button" @click="consent=true">进入夜话</button></DialogClose><DialogClose as-child><button type="button" class="quiet">暂不进入</button></DialogClose></div>
  </DialogContent></DialogPortal>
 </DialogRoot>
 <p v-if="storageError" role="alert">浏览器存储不可用，本次选择可能无法保存。</p><p v-if="legacyAmbiguous" class="recovery" role="status">发现旧版三项选择记录。已恢复前两幕；第三项可能来自旧结局或新增包厢，需重新选择。原始记录仍保留。</p>
 <section v-if="!consent" class="chapter"><h2>午夜之前</h2><p>阅读内容提示后进入剧情。</p><button @click="notice=true">查看内容提示</button></section>
 <template v-else>
  <div class="status"><div><span>章节进度 · {{state.choices.length}} / {{scenes.length}}</span><ProgressRoot class="track" :model-value="state.choices.length" :max="scenes.length" aria-label="剧情进度"><ProgressIndicator class="fill" :style="{width:state.choices.length/scenes.length*100+'%'}"/></ProgressRoot></div><div>Vesper <b>{{bondLabel('vesper')}}</b></div><div>Silas <b>{{bondLabel('silas')}}</b></div><div>Dahlia <b>{{bondLabel('dahlia')}}</b></div><div>立场 <b>{{stats.resolve}}</b></div></div>
  <details class="cast-dossier"><summary>人物档案 / CHARACTER DOSSIER</summary><div class="cast-grid"><article v-for="person in cast" :key="person.id" class="cast-card"><span class="cast-monogram">{{person.name.charAt(0)}}</span><div><h3>{{person.name}} · {{person.age}}</h3><strong>{{person.role}}</strong><p>{{person.publicFace}}</p><p>{{person.privateDrive}}</p><small>关系状态：{{bondLabel(person.id)}}</small><small>表达风格：{{person.voice}}</small><small>个人边界：{{person.boundary}}</small></div></article></div></details>
  <section v-if="!showEnding" ref="chapterRef" class="chapter">
   <div class="stage" :class="'place-'+step">
    <svg viewBox="0 0 700 260" role="img" :aria-label="scene.place+'风格化场景与角色剪影'">
      <rect width="700" height="260" fill="#192831"/><ellipse class="ambient-glow" cx="510" cy="58" rx="180" ry="112" fill="#d9b477" opacity=".09"/>
      <g v-if="step===0" fill="#453039" stroke="#b59562" stroke-width="2"><path d="M34 216V50Q34 28 56 28H176Q198 28 198 50V216ZM220 216V50Q220 28 242 28H362Q384 28 384 50V216Z"/><path d="M0 200H460V260H0Z" fill="#352726"/><path d="M60 110H172M60 150H172M246 110H358M246 150H358"/></g>
      <g v-else-if="step===1" stroke="#53656a"><path d="M0 0H230L180 260H0ZM700 0H490L540 260H700Z" fill="#233b42"/><path d="M235 0 190 260M295 0 270 260M365 0 350 260M435 0 420 260" stroke="#a5bbc0" stroke-opacity=".22"/><path d="M0 260 350 170 700 260" fill="#253139"/></g>
      <g v-else-if="step===2" stroke="#b49a70" stroke-width="2"><path d="M20 0H680V260H20Z" fill="#302a35"/><path d="M45 0V260M655 0V260" stroke="#9b6571" stroke-width="12" opacity=".55"/><path d="M65 26H290V178H65Z" fill="#182a35"/><path d="M75 36H280V168H75Z" fill="#29434b"/><path d="M75 36 175 110 280 36" fill="none" stroke="#b8a078" opacity=".4"/><path d="M335 158Q430 105 535 158L565 193H305Z" fill="#171d23" stroke="#b79b6c"/><path d="M326 190H556V205H326Z" fill="#71513f"/><path d="M382 155Q410 130 438 155L450 184H370Z" fill="#9b7650"/><path d="M395 148Q412 128 430 148" fill="none" stroke="#e0bd87" stroke-width="3"/></g>
      <g v-else fill="#223f4a" stroke="#9e865f" stroke-width="2"><path d="M35 220V42Q35 17 60 17H400Q425 17 425 42V220Z"/><path d="M230 17V220M35 120H425"/><path d="M48 197 85 145 125 197 160 105 205 197 250 165 300 197 340 120 410 197" fill="#172b36"/><circle cx="530" cy="64" r="34" fill="#d4bd8a" stroke="#d4bd8a"/><path d="M530 30V98M496 64H564" stroke="#7b6b51" opacity=".7"/></g>
      <image v-if="!artFailed" :href="backgroundUrl" x="0" y="0" width="700" height="260" preserveAspectRatio="xMidYMid slice" @error="artFailed=true"/>
      <g v-if="step===0 || step===3" ref="portraitRef" transform="translate(510 20)">
       <path d="M-68 239Q-61 156-30 136L-26 103H26L31 136Q65 156 72 239Z" fill="#293940" stroke="#a58b69" stroke-width="2"/>
       <path d="M-43 80Q-49 17 0 13Q48 13 48 82L36 120-36 120Z" fill="#c4c8c5"/>
       <path d="M-28 48Q0 19 29 48L32 83Q28 120 0 128Q-29 117-32 83Z" fill="#cdb7a2"/>
       <path d="M-46 68Q-50 12 0 13Q39 14 48 50L17 30-12 56-40 90Z" fill="#d5d9d4"/>
       <path d="M-31 140 0 162 31 140M0 162V239" stroke="#ac9874" stroke-width="2" fill="none"/>
       <path :d="reaction?.expression==='angry'?'M-23 70l14 4M9 74l14 -4':'M-23 70h14M9 70h14'" stroke="#54413b" stroke-width="2"/>
       <path :d="reaction?.expression==='soft'?'M-9 105Q0 111 9 105':'M-9 106H9'" fill="none" stroke="#875f59" stroke-width="2"/>
      </g>
      <g v-else-if="step===1" ref="portraitRef" transform="translate(510 20)"><path d="M-80 239Q-75 155-33 140L-28 100H28L33 140Q75 155 80 239Z" fill="#26343b" stroke="#8d7b61" stroke-width="2"/><path d="M-36 47Q0 19 36 47L32 108 15 130H-15L-32 108Z" fill="#b39880"/><path d="M-38 61Q-43 16 1 17Q39 17 39 54L18 41-36 64Z" fill="#39332e"/><path :d="reaction?.expression==='angry'?'M-24 77l14 -3m20 -3 14 3':'M-24 75h14m20 0h14'" stroke="#40332d" stroke-width="3"/><path :d="reaction?.expression==='soft'?'M-12 105Q0 115 12 105':'M-12 108H12'" stroke="#5f4a3b" stroke-width="2" fill="none"/><path d="M-33 140 0 173 33 140" stroke="#5f4a3b" stroke-width="2" fill="none"/></g>
      <g v-else ref="portraitRef" transform="translate(510 20)">
       <path d="M-78 239Q-72 158-31 137L-26 104H26L32 137Q72 158 78 239Z" fill="#422c36" stroke="#b99a75" stroke-width="2"/>
       <path d="M-36 48Q0 18 36 48L31 108 14 130H-14L-31 108Z" fill="#d0ae91"/>
       <path d="M-48 76Q-58 15-3 10Q48 10 47 65L42 113 29 94 32 49 5 29-19 47-38 106Z" fill="#25252a"/>
       <path :d="reaction?.expression==='angry'?'M-29 77l15 -3m28 -3 15 3':'M-29 75h15m28 0h15'" stroke="#4b3031" stroke-width="3"/>
       <path :d="reaction?.expression==='soft'?'M-12 105Q0 119 12 105':'M-11 107H11'" fill="none" stroke="#8c4c50" stroke-width="2"/>
       <path d="M-37 140 0 168 37 140M0 168V239" stroke="#c09b7b" stroke-width="2" fill="none"/>
       <circle cx="-34" cy="116" r="3" fill="#d7b878"/><circle cx="34" cy="116" r="3" fill="#d7b878"/>
      </g>
      <rect x="7" y="7" width="686" height="246" fill="none" stroke="#bda778" stroke-opacity=".55"/>
    </svg>
    <div class="location"><span class="kicker">{{scene.time}} / {{scene.theme}}</span><h2>{{scene.place}}</h2><strong>{{scene.name}} · {{scene.age}} 岁</strong><p>{{scene.role}} · {{reaction?expressions[reaction.expression]:'观察中'}}</p><small>{{art.subtitle}}</small></div>
   </div>
   <div class="dialogue"><nav class="act-strip" aria-label="章节时间线"><span v-for="(act,i) in scenes" :key="act.id" :aria-current="i===step?'step':undefined" :class="{active:i===step,done:i<state.choices.length}">{{act.time}}<small>{{act.place}}</small></span></nav>
    <p class="direction" lang="en">{{scene.action}}</p><p v-if="translation" class="translation">{{scene.actionZh}}</p>
    <p v-if="context" class="direction" lang="en">{{context}}</p>
    <p class="line" lang="en">“{{scene.dialogue}}”</p><p v-if="translation" class="translation">{{scene.zh}}</p>
    <div class="tools"><button class="ghost" @click="translation=!translation">{{translation?'隐藏中文':'显示中文'}}</button><button v-if="canSpeak" class="ghost" @click="speak(scene.dialogue)">听角色台词</button><button v-if="canSpeak" class="ghost" @click="stop">停止</button></div>
    <p v-if="speechError" role="status">{{speechError}}</p>
    <div class="choices" aria-label="选择你的回应"><button v-for="(c,i) in scene.choices" :key="c.line" :disabled="selected!==undefined" :class="{chosen:selected===i}" @click="choose(i)"><span lang="en">{{labels[i]??c.line}}</span><small v-if="translation">{{c.zh}}</small></button></div>
    <div v-if="reaction" class="reaction" role="status"><p class="kicker">{{scene.name}} · {{expressions[reaction.expression]}}</p><p lang="en">{{reaction.reaction}}</p><p v-if="translation" class="translation">{{reaction.zhReaction}}</p><button v-if="canSpeak" class="ghost" @click="speak(reaction.reaction)">听角色反应</button><button @click="next">{{step===scenes.length-1?'查看结局':'继续剧情'}}</button></div>
    <div class="phrase"><strong lang="en">{{scene.word}}</strong> · {{scene.meaning}} <button v-if="word" class="ghost" @click="emit('review',word.id)">进入个人词汇复习</button></div>
   </div>
  </section>
  <section v-else class="chapter ending"><p class="kicker">END OF THE NIGHT</p><h2>{{result}}</h2><p v-if="epilogue" lang="en" class="line">{{epilogue}}</p><p>你的选择已保存。角色关系与立场仅反映本章剧情结果。</p><button @click="reset">体验另一条路线</button></section>
 </template>
 <footer>InkJS 分支剧情引擎 · 原创成人向剧情实验 · B1–B2 目标难度，未独立审核。存档仅在当前浏览器；剧情指标独立于真实学习能力和词汇星级。</footer>
</main>
</template>
<style scoped>
.night{width:100%;max-width:1100px;min-width:0;box-sizing:border-box;background:#17272d;color:#f0e4d3;padding:clamp(16px,3vw,32px);border-radius:12px;align-self:flex-start;margin:0 auto}.night h1,.night h2{font-family:Georgia,'Noto Serif SC',serif;color:#f6deb0}.night h1{font-size:clamp(30px,4vw,45px);margin:7px 0}.night p{color:#e3d7c5;line-height:1.75}.night .kicker{color:#d1b27c;font-size:11px;letter-spacing:.12em}.hero{display:flex;justify-content:space-between;align-items:start;gap:12px;flex-wrap:wrap;margin-bottom:18px}.night button{background:#cfb078;color:#17272d;padding:10px 15px;border:1px solid #b29b73;border-radius:4px}.night .ghost{background:#263b40;color:#efddbd}.status{display:grid;grid-template-columns:2fr 1fr 1fr 1fr 1fr;gap:12px;font-size:13px;border-block:1px solid #786b54;padding:14px 0;margin:16px 0}.status b{color:#f0d49e}.track{height:5px;background:#3b4b4a;margin-top:8px;overflow:hidden;border-radius:6px}.fill{height:100%;background:#cfb078}.chapter{border:1px solid #82715a;border-radius:6px;overflow:hidden;background:#21363b}.cast-dossier{margin:14px 0;border:1px solid #786b54;background:#1c3035}.cast-dossier summary{padding:12px 14px;cursor:pointer;color:#d9bd83;letter-spacing:.08em;font-size:12px}.cast-grid{display:grid;grid-template-columns:repeat(3,minmax(0,1fr));gap:10px;padding:0 12px 12px}.cast-card{display:flex;gap:10px;padding:12px;background:#24393e;border:1px solid #5d6257;min-width:0}.cast-card h3{margin:0 0 5px;color:#f1d9a9;font:18px Georgia,serif}.cast-card p{font-size:12px;margin:6px 0}.cast-card strong,.cast-card small{display:block;font-size:11px;color:#d3bd91;margin:4px 0}.cast-monogram{flex:0 0 34px;height:34px;border:1px solid #b39a6c;border-radius:50%;display:grid;place-items:center;color:#ead3a5;font:20px Georgia,serif}.view-controls{display:flex;align-items:center;gap:12px;flex-wrap:wrap}.view-controls label{font-size:12px;color:#d7c8ab;display:flex;align-items:center;gap:6px}.view-controls input{width:auto;accent-color:#cfb078}.recovery{border-left:2px solid #cfb078;background:#24393e;padding:12px}.act-strip{display:grid;grid-template-columns:repeat(4,minmax(0,1fr));gap:8px;margin:0 0 18px}.act-strip span{padding:8px 10px;border-top:2px solid #53666a;color:#b4bdb8;font-size:12px}.act-strip small{display:block;overflow-wrap:anywhere}.act-strip .done{border-color:#937e59}.act-strip .active{color:#f6deb0;border-color:#f6deb0;background:#263c40}.location small{font-size:10px;color:#d6c59f;letter-spacing:.12em}.stage{position:relative;background:#14242a;overflow:hidden}.stage svg{width:100%;display:block;max-height:360px}.location{position:absolute;left:5%;bottom:8%;max-width:52%;padding:10px 14px;background:#12232be8;border-left:2px solid #cfb078}.location h2{margin:4px 0}.location p{font-size:12px;margin:4px 0}.dialogue,.ending{padding:clamp(14px,3vw,26px)}.direction{font-size:14px;font-style:italic;color:#b7c3bc!important}.line{font-family:Georgia,serif;font-size:clamp(19px,2.4vw,25px);max-width:70ch}.translation{font-size:14px;color:#c8c6b8!important}.tools{display:flex;gap:8px;flex-wrap:wrap}.choices{display:grid;gap:8px;margin:18px 0}.choices button{background:#293e45;color:#f3e3c8;border-color:#7e8173;text-align:left}.choices button small{display:block;font-weight:400;color:#c4c9bb;margin-top:4px}.choices button:disabled{opacity:.55}.choices button.chosen{opacity:1;background:#465b50;border-color:#d7c18d}.reaction{padding:16px;background:#182c30;border-left:3px solid #d1b27c}.reaction button{margin-right:8px}.phrase{margin-top:16px;border-top:1px solid #6c6d59;padding-top:14px}.phrase button{margin-left:8px}.night footer{font-size:12px;color:#bbc1b3;text-align:left;margin-top:16px}.night button:focus-visible{outline:2px solid #efcf8c;outline-offset:2px}@media(max-width:760px){.cast-grid{grid-template-columns:1fr 1fr}}@media(max-width:650px){.act-strip{grid-template-columns:repeat(2,minmax(0,1fr))}.status{grid-template-columns:1fr 1fr}.cast-grid{grid-template-columns:1fr}.location{padding:5px 8px}.location h2{font-size:18px}.location p{font-size:11px}.location .kicker{font-size:9px}}
</style>
<style>
.night-overlay{position:fixed;inset:0;background:#101b21bb;z-index:1000}.night-dialog{position:fixed;left:50%;top:50%;transform:translate(-50%,-50%);width:min(90vw,440px);box-sizing:border-box;background:#21363b;color:#f5e3c4;padding:24px;border:1px solid #b29b73;border-radius:8px;z-index:1001}.night-dialog h2{color:#f5e3c4}.night-dialog p{color:#e1d5c0;line-height:1.7}.night-dialog .dialog-actions{display:flex;gap:10px;flex-wrap:wrap;margin-top:16px}.night-dialog button{background:#d1b27c;color:#17272d}.night-dialog button.quiet{background:transparent;color:#f5e3c4;border:1px solid #b29b73}
</style>
