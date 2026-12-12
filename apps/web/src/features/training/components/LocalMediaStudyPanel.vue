<script setup lang="ts">
import { computed, nextTick, onUnmounted, ref, watch } from 'vue';
import { parseSubtitles, cueAt, playableCue, formatMediaTime, MAX_SUBTITLE_BYTES, type SubtitleCue } from '../model/local-subtitles';
import { gradeLocalDictation, speechTokens } from '../../../utils/speech-comparison';
import MediaVocabularyPanel from './MediaVocabularyPanel.vue';
import AdaptiveMediaPanel from '../../immersion/components/AdaptiveMediaPanel.vue';
const emit=defineEmits<{back:[];saved:[]}>();
const props=defineProps<{targetBankId:string|null}>();
const captureBusy=ref(false),vocabRevision=ref(0);
function captureSaved(){vocabRevision.value++;emit('saved')}
type Score=NonNullable<ReturnType<typeof gradeLocalDictation>>;
type Attempt={cueId:string;start:number;end:number;reference:string;response:string;score:Score;createdAt:string};
const media=ref<HTMLMediaElement|null>(null),mediaUrl=ref(''),mediaName=ref(''),mediaKind=ref<'audio'|'video'>('video');
const cues=ref<SubtitleCue[]>([]),subtitleName=ref(''),skipped=ref(0),format=ref(''),selected=ref(''),time=ref(0),duration=ref(0),rate=ref(1),loop=ref(false),showText=ref(false);
const segment=ref(false),playing=ref(false),heard=ref(false),input=ref(''),result=ref<Score|null>(null),attempts=ref<Attempt[]>([]),error=ref(''),query=ref(''),page=ref(1),wrongOnly=ref(false);
let loadEpoch=0,playEpoch=0,disposed=false,frame:number|null=null,internalSeek:number|null=null;
const current=computed(()=>cues.value.find(c=>c.id===selected.value));
const latest=computed(()=>new Map(attempts.value.map(a=>[a.cueId,a])));
const latestWer=computed(()=>new Map([...latest.value].map(([id,a])=>[id,a.score.wordErrorRate])));
const filtered=computed(()=>cues.value.filter(c=>(!wrongOnly.value||(latest.value.get(c.id)?.score.wordErrorRate??0)>0)&&(!query.value.trim()||c.text.toLowerCase().includes(query.value.trim().toLowerCase()))));
const pages=computed(()=>Math.max(1,Math.ceil(filtered.value.length/50)));
const visible=computed(()=>filtered.value.slice((page.value-1)*50,page.value*50));
watch(pages,n=>page.value=Math.min(page.value,n));
const activeCue=computed(()=>cueAt(cues.value,time.value));
const bounds=computed(()=>current.value?playableCue(current.value,duration.value):null);
const eligible=computed(()=>{const n=speechTokens(current.value?.text||'').length;return n>0&&n<=200});
function pause(){playEpoch++;internalSeek=null;segment.value=false;media.value?.pause();playing.value=false;stopFrame()}
function stopFrame(){if(frame!==null){cancelAnimationFrame(frame);frame=null}}
function resetExercise(){input.value='';result.value=null;heard.value=false;showText.value=false}
const capturePanel=ref<InstanceType<typeof MediaVocabularyPanel>|null>(null);
function confirmReset(){return !captureBusy.value&&(capturePanel.value?.allowLeave()??true)&&((!attempts.value.length&&!input.value.trim())||window.confirm('更换材料会清空当前会话练习记录，建议先导出。继续？'))}
function clearMedia(){loadEpoch++;pause();if(mediaUrl.value)URL.revokeObjectURL(mediaUrl.value);mediaUrl.value='';mediaName.value='';time.value=0;duration.value=0}
async function pickMedia(event:Event){
 const element=event.target as HTMLInputElement,file=element.files?.[0];element.value='';
 if(!file)return;
 const ext=file.name.toLowerCase().split('.').pop()||'';
 const kind=file.type.startsWith('audio/')||((!file.type||file.type==='application/octet-stream')&&['mp3','m4a','aac','wav','ogg','flac','opus'].includes(ext))?'audio':file.type.startsWith('video/')||((!file.type||file.type==='application/octet-stream')&&['mp4','webm','mov','mkv','m4v'].includes(ext))?'video':null;
 if(!kind){error.value='请选择浏览器支持的本地音频或视频文件。';return}
 if(!confirmReset())return;
 clearMedia();attempts.value=[];resetExercise();error.value='';
 mediaKind.value=kind;mediaName.value=file.name;mediaUrl.value=URL.createObjectURL(file);
 await nextTick();if(media.value)media.value.playbackRate=rate.value;
}
async function pickSubtitle(event:Event){
 const element=event.target as HTMLInputElement,file=element.files?.[0];element.value='';
 if(!file)return;
 if(!/\.(srt|vtt)$/i.test(file.name)||file.size>MAX_SUBTITLE_BYTES){error.value='请选择不超过 2 MiB 的 UTF-8 SRT/VTT 字幕。';return}
 if(!confirmReset())return;
 const token=++loadEpoch;error.value='';
 try{
  const parsed=parseSubtitles(await file.text());
  if(token!==loadEpoch||disposed)return;
  pause();attempts.value=[];resetExercise();cues.value=parsed.cues;format.value=parsed.format;skipped.value=parsed.skipped;subtitleName.value=file.name;
  selected.value=cues.value[0]?.id||'';query.value='';wrongOnly.value=false;page.value=1;
 }catch(e){if(token===loadEpoch&&!disposed)error.value=e instanceof Error?e.message:'字幕读取失败'}
}
function loaded(){const m=media.value;if(!m)return;duration.value=m.duration;time.value=m.currentTime;m.playbackRate=rate.value;if(!Number.isFinite(m.duration))error.value='无法获取有限媒体时长，片段播放暂不可用。'}
function choose(cue:SubtitleCue){
 if(captureBusy.value||selected.value===cue.id||!(capturePanel.value?.allowLeave()??true))return;
 if(input.value.trim()&&!result.value&&!window.confirm('切换片段会丢弃未提交听写，继续？'))return;
 pause();selected.value=cue.id;resetExercise();
}
function chooseRecommended(id:string){const target=cues.value.find(c=>c.id===id);if(!target)return;choose(target);if(selected.value===id){query.value='';wrongOnly.value=false;page.value=Math.floor(cues.value.findIndex(c=>c.id===id)/50)+1}}
function move(step:number){const i=cues.value.findIndex(c=>c.id===selected.value),target=cues.value[i+step];if(target)choose(target)}
function changeRate(){if(media.value)media.value.playbackRate=rate.value}
function tick(){
 const m=media.value;if(!m)return;time.value=m.currentTime;
 const range=bounds.value;
 if(segment.value&&range&&!m.seeking&&m.currentTime>=range.end-.025){
  heard.value=true;
  if(loop.value&&!m.ended){internalSeek=range.start;m.currentTime=range.start}
  else{pause();m.currentTime=range.end;time.value=range.end}
 }
}
function animate(){frame=null;tick();if(playing.value)frame=requestAnimationFrame(animate)}
function onPlay(){playing.value=true;stopFrame();frame=requestAnimationFrame(animate)}
function onPause(){playing.value=false;stopFrame()}
function onEnded(){const m=media.value,range=bounds.value;if(segment.value&&range&&m&&m.currentTime>=range.end-.1){heard.value=true;if(loop.value){internalSeek=range.start;m.currentTime=range.start;void m.play().catch(()=>{pause();error.value='循环播放已中断。'});return}}pause()}
function onSeeked(){internalSeek=null}
function onSeeking(){
 const m=media.value,range=bounds.value;
 if(!segment.value||!m||!range)return;
 if(internalSeek!==null&&Math.abs(m.currentTime-internalSeek)<.1)return;
 segment.value=false;heard.value=false;internalSeek=null;
}
async function playRange(){
 const m=media.value,range=bounds.value;if(!m||!range)return;
 pause();error.value='';heard.value=false;const token=++playEpoch;
 try{internalSeek=range.start;m.currentTime=range.start;segment.value=true;await m.play();if(token!==playEpoch)return}
 catch{if(token===playEpoch){pause();error.value='无法播放此片段，请检查媒体格式或浏览器权限。'}}
}
async function playFull(){
 const m=media.value;if(!m)return;
 pause();error.value='';const token=++playEpoch;
 try{await m.play()}catch{if(token===playEpoch)error.value='无法播放媒体，请检查格式。'}
}
function mediaError(){pause();error.value='浏览器无法解码该媒体，请尝试 MP4、WebM、MP3 或其他受支持格式。'}
function check(blank=false){
 if(!current.value||!heard.value||playing.value||result.value||!eligible.value||(!blank&&!input.value.trim()))return;
 const response=blank?'':input.value;
 const score=gradeLocalDictation(current.value.text,response);
 if(!score){error.value='答案或字幕词数超过限制。';return}
 if(attempts.value.length>=2000){error.value='本次记录已达 2,000 条，请导出后重新开启会话。';return}
 result.value=score;attempts.value.push({cueId:current.value.id,start:current.value.start,end:current.value.end,reference:current.value.text,response,score,createdAt:new Date().toISOString()});
}
function retry(){if(captureBusy.value)return;pause();resetExercise()}
function exportSession(){
 if(!attempts.value.length)return;
 const data={version:1,kind:'local-media-dictation',mediaName:mediaName.value,subtitleName:subtitleName.value,exportedAt:new Date().toISOString(),attempts:attempts.value};
 const url=URL.createObjectURL(new Blob([JSON.stringify(data,null,2)],{type:'application/json'})),a=document.createElement('a');
 a.href=url;a.download='lingolife-media-practice.json';a.click();setTimeout(()=>URL.revokeObjectURL(url),1000);
}
function back(){if(!confirmReset())return;emit('back')}
onUnmounted(()=>{disposed=true;loadEpoch++;clearMedia()});
function setShowText(event:Event){const control=event.target as HTMLInputElement;if(!control.checked&&!result.value&&!(capturePanel.value?.allowLeave()??true)){control.checked=true;return}showText.value=control.checked}
function hasUnsavedWork(){return captureBusy.value||!!capturePanel.value?.hasUnsavedWork()||!!attempts.value.length||!!input.value.trim()}
defineExpose({allowLeave:confirmReset,hasUnsavedWork});
</script>
<template>
<section class="panel media-study" aria-label="真实音视频精听">
 <div class="section-title"><div><h2>真实音视频精听</h2><p class="sub">电影 · 访谈 · 播客 · 自有音视频和英文字幕</p></div><button type="button" class="quiet" :disabled="captureBusy" @click="back">返回练习中心</button></div>
 <p class="sub privacy">仅导入你有权使用的本地文件。媒体文件、完整字幕和听写记录保留在当前浏览器页面；主动确认词汇收藏时，选中的字幕语境及来源信息会写入数据库。离开或更换材料会清除会话；可先导出 JSON 练习记录。</p>
 <div class="import-grid"><label>选择音频或视频<input type="file" :disabled="captureBusy" accept="audio/*,video/*,.mp3,.m4a,.wav,.mp4,.webm,.mov" @change="pickMedia"><small>{{mediaName||'尚未选择媒体'}}</small></label><label>选择英文字幕（SRT / VTT）<input type="file" :disabled="captureBusy" accept=".srt,.vtt,text/vtt" @change="pickSubtitle"><small>{{subtitleName?subtitleName+' · '+format+' · '+cues.length+' 个有效片段':'尚未选择字幕'}}</small></label></div>
 <p v-if="skipped" class="sub">跳过 {{skipped}} 个无效字幕块。请核对时间轴和字幕内容。</p><p v-if="error" class="error" role="alert">{{error}}</p>
 <div v-if="mediaUrl" class="player">
  <video v-if="mediaKind==='video'" :key="mediaUrl" ref="media" :src="mediaUrl" playsinline controls preload="metadata" @loadedmetadata="loaded" @durationchange="loaded" @play="onPlay" @pause="onPause" @timeupdate="tick" @seeking="onSeeking" @seeked="onSeeked" @ended="onEnded" @error="mediaError"/>
  <audio v-else :key="mediaUrl" ref="media" :src="mediaUrl" controls preload="metadata" @loadedmetadata="loaded" @durationchange="loaded" @play="onPlay" @pause="onPause" @timeupdate="tick" @seeking="onSeeking" @seeked="onSeeked" @ended="onEnded" @error="mediaError"/>
  <div class="row controls"><button type="button" class="quiet" @click="playFull">连续播放</button><button type="button" class="quiet" @click="pause">暂停</button><label>语速 <select v-model.number="rate" @change="changeRate"><option v-for="r in [.5,.75,1,1.25,1.5]" :key="r" :value="r">{{r}}×</option></select></label><span class="sub">{{formatMediaTime(time)}} / {{formatMediaTime(duration)}}</span></div>
  <p v-if="showText&&activeCue" class="caption-text" lang="en">{{activeCue.text}}</p>
 </div>
 <AdaptiveMediaPanel v-if="cues.length" :key="subtitleName" :cues="cues" :target-bank-id="props.targetBankId" :duration="mediaUrl&&Number.isFinite(duration)&&duration>0?duration:null" :latest="latestWer" :selected="selected" :disabled="captureBusy" :revision="vocabRevision" @choose="chooseRecommended"/>
 <div v-if="cues.length" class="workspace">
  <aside><div class="row controls"><label><input :checked="showText" @change="setShowText" type="checkbox" :disabled="captureBusy"> 显示原文</label><label><input v-model="wrongOnly" type="checkbox" @change="page=1"> 本次错句</label></div>
   <input v-model="query" type="search" placeholder="搜索字幕文本（可能透露答案）" aria-label="搜索字幕" @input="page=1">
   <p class="sub">{{filtered.length}} / {{cues.length}} 个片段</p>
   <div class="cue-list"><button v-for="cue in visible" :key="cue.id" type="button" class="quiet" :aria-pressed="selected===cue.id" @click="choose(cue)"><span>{{formatMediaTime(cue.start)}} – {{formatMediaTime(cue.end)}}</span><small v-if="latest.has(cue.id)">{{latest.get(cue.id)?.score.wordErrorRate===0?'已全对':'待复听'}}</small><span v-if="showText" lang="en">{{cue.text}}</span></button></div>
   <div class="row controls"><button type="button" class="quiet" :disabled="page<=1" @click="page--">上一页</button><small>{{page}} / {{pages}}</small><button type="button" class="quiet" :disabled="page>=pages" @click="page++">下一页</button></div>
  </aside>
  <div v-if="current" class="exercise">
   <div class="row controls"><h3>{{formatMediaTime(current.start)}} – {{formatMediaTime(current.end)}}</h3><button type="button" class="quiet" @click="move(-1)">上一片段</button><button type="button" class="quiet" @click="move(1)">下一片段</button></div>
   <div class="row controls"><button type="button" :disabled="!bounds" @click="playRange">播放当前片段</button><button type="button" class="quiet" @click="pause">停止</button><label><input v-model="loop" type="checkbox"> 循环播放</label></div>
   <p v-if="!bounds" class="sub">请先加载匹配媒体，当前片段必须在有效时长内。</p><p v-else class="sub" aria-live="polite">{{heard?'已播放至片段末尾，可听写':'完整播放一次后解锁听写'}}</p>
   <p v-if="showText" class="caption-text" lang="en">{{current.text}}</p>
   <p v-if="!eligible" class="sub">此片段无有效词或超过 200 词，只提供播放。</p>
   <template v-else><label>听写英文<textarea v-model="input" rows="4" maxlength="4000" :disabled="!heard||!!result" placeholder="输入实际听到的文本"></textarea></label><div v-if="!result" class="row controls"><button type="button" :disabled="!heard||playing||!input.trim()" @click="check()">检查听写</button><button type="button" class="quiet" :disabled="!heard||playing" @click="check(true)">没听懂</button></div>
   <div v-else class="feedback" role="status"><p lang="en">{{current.text}}</p><p>匹配 {{result.matches}} / {{result.expectedCount}} · 漏词 {{result.missing}} · 多词 {{result.extra}} · 替换 {{result.substitutions}} · WER {{Math.round(result.wordErrorRate*100)}}%</p><div class="alignment"><div v-for="(word,i) in result.alignment" :key="i" :class="word.kind"><span>{{word.expected||'—'}}</span><span>{{word.actual||'—'}}</span></div></div><button type="button" class="quiet" :disabled="captureBusy" @click="retry">遮住原文再练</button></div></template>
   <MediaVocabularyPanel ref="capturePanel" v-if="showText||result" :key="subtitleName+current.id" :cue="current" :cues="cues" :media-name="mediaName" :subtitle-name="subtitleName" :target-bank-id="props.targetBankId" @saved="captureSaved" @busy="captureBusy=$event"/>
  </div>
 </div>
 <div class="row controls"><span class="sub">本次 {{attempts.length}} 次提交 · {{latest.size}} 个不同片段</span><button type="button" class="quiet" :disabled="!attempts.length" @click="exportSession">导出本次练习 JSON</button></div>
 <p class="sub">使用用户字幕作为参考文本；字幕可能与实际发音不同，非英文、双语或音效说明会影响评分。词级错误率仅用于文本差异反馈，非发音或 IELTS 成绩。</p>
</section>
</template>
<style scoped>
.media-study{min-width:0}.privacy,.player,.exercise,.import-grid label{border:1px solid #8884;padding:12px;border-radius:8px}.import-grid,.workspace{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:12px;margin:12px 0}.workspace{grid-template-columns:minmax(180px,260px) minmax(0,1fr)}.import-grid input{display:block;max-width:100%;margin:8px 0}.import-grid small{overflow-wrap:anywhere}.player video,.player audio{display:block;width:100%;max-height:460px}.player video{background:#111;object-fit:contain}.controls{flex-wrap:wrap;align-items:center;gap:8px;margin:8px 0}.cue-list{display:grid;gap:6px;max-height:380px;overflow:auto}.cue-list button{display:grid;text-align:left;white-space:normal;gap:4px}.media-study button[aria-pressed=true]{outline:2px solid currentColor;outline-offset:-2px}.caption-text{white-space:pre-wrap;font-size:1.1rem;line-height:1.55}.exercise textarea{display:block;width:100%;box-sizing:border-box;font:inherit;margin:8px 0}.alignment{display:flex;gap:5px;flex-wrap:wrap;margin:10px 0}.alignment>div{display:grid;border:1px solid #8884;border-radius:5px;padding:6px}.alignment>div:not(.match){border-style:dashed}.error{color:#b42318}@media(max-width:760px){.import-grid,.workspace{grid-template-columns:1fr}}
</style>
