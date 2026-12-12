<script setup lang="ts">
import LoadingSkeleton from '../../../components/LoadingSkeleton.vue';
import {reviewStudioCandidate} from '../../studio/model/studio-candidate';
import StudioReadingPractice from '../../studio/reading/components/StudioReadingPractice.vue';
import StudioReadingSeriesNav from '../../studio/reading/components/StudioReadingSeriesNav.vue';
import ReadingIllustrationFigure from '../components/ReadingIllustrationFigure.vue';
import {readingPieces} from '../../studio/reading/model/studio-reading-illustrations';
import { useRoute } from 'vue-router';
import {type ReadingAttemptInput,emptyReadingTimer,startReadingTimer,pauseReadingTimer,clickReadingTimer,readingTimerSnapshot,maxReadingSeconds} from '../../studio/reading/model/studio-reading-attempt-rules';
import type {CreationLevel} from '../../studio/catalog/model/studio-library';
import ReadingSentenceCapture from '../components/ReadingSentenceCapture.vue';
import { computed, nextTick, onMounted, onUnmounted, ref, watch, type CSSProperties } from 'vue';
import VocabularyTags from '../../vocabulary/components/VocabularyTags.vue';
import LearningCenterTabs from '../../learning/components/LearningCenterTabs.vue';
import {readingTabs} from '../../../routes/route-state';
import RouteBreadcrumbs from '../../../layouts/RouteBreadcrumbs.vue';
import GradedReaderGenerator from '../components/GradedReaderGenerator.vue';
import ReaderLoadReport from '../components/ReaderLoadReport.vue';
import { buildReadingShelves } from '../model/reading-shelves';
import ReadingCoverage from '../components/ReadingCoverage.vue';
import ReadingPreview from '../components/ReadingPreview.vue';
import CrossReadingPanel from '../components/CrossReadingPanel.vue';
import { buildVocabularyTags } from '../../vocabulary/model/vocabulary-tags';
import { getRecurrence, recordReadingEncounter, type RecurrenceTarget } from '../../learning/model/recurrence';
type Word={id:string;text:string;meaning:string;example:string;part:string;phonetic:string;mastery:string};
type Bank={id:string;name:string;words:Word[]};
type LoadReport=InstanceType<typeof ReaderLoadReport>['$props']['report'];
type Generation={difficulty?:LoadReport;level:string;theme:string;zh:string;provider:string;wordCount:number;planned:number;series?:{total:number;bookTitle:string;bookZh:string}|null;targets:{text:string;meaning:string;part:string;levels:string[];role?:'introduced'|'repeated'|'support'}[];coverage:{recognizedPercent:number;recordedPercent:number}};
const route=useRoute();
type Doc={studioContent?:{level:CreationLevel;candidate:unknown}|null;id:string;name:string;text:string;position:number;generation?:Generation|null;seriesKey?:string|null;chapterIndex?:number|null;completedAt?:string|null};
type Summary={id:string;name:string;updatedAt:string;position:number;generation?:Generation|null;seriesKey?:string|null;chapterIndex?:number|null;completedAt?:string|null};
const props=defineProps<{banks:Bank[];current:string|null}>();
const tagIndex=computed(()=>buildVocabularyTags(props.banks));
const emit=defineEmits<{refresh:[]}>();
const backups=ref<{id:string;importedAt:string}[]>([]);
const libraryLoading=ref(true),libraryLoaded=ref(false);
const docs=ref<Summary[]>([]),doc=ref<Doc|null>(null),error=ref(''),notice=ref(''),busy=ref(false),selected=ref('');
const allWords=ref<Word[]>([]);
const practice=ref<InstanceType<typeof StudioReadingPractice>|null>(null),practiceBusy=ref(false),timer=ref(emptyReadingTimer()),timerFrozen=ref(false),timerNow=ref(0);
const materialLocked=computed(()=>busy.value||previewSaving.value||practiceBusy.value||completionBusy.value);
const running=computed(()=>timer.value.startedAt!==null);
// Recovered timing is display-only: do not restart the clock or mark saved work unsaved.
type TimerSnapshot=Pick<ReadingAttemptInput,'activeSeconds'|'lookupClicks'>;
const restoredTimer=ref<TimerSnapshot|null>(null);
const displayedStats=computed(()=>restoredTimer.value??readingTimerSnapshot(timer.value,timerNow.value));
const elapsed=computed(()=>displayedStats.value.activeSeconds??0);
function restoreTimer(snapshot:TimerSnapshot){restoredTimer.value=snapshot;timerFrozen.value=true}
function startTimer(){if(!doc.value?.studioContent||timerFrozen.value||materialLocked.value||elapsed.value>=maxReadingSeconds)return;timerNow.value=performance.now();timer.value=startReadingTimer(timer.value,timerNow.value)}
function pauseTimer(){timerNow.value=performance.now();timer.value=pauseReadingTimer(timer.value,timerNow.value)}
function resetTimer(){restoredTimer.value=null;timer.value=emptyReadingTimer();timerFrozen.value=false;timerNow.value=performance.now()}
function finishReadingStats(){pauseTimer();timerFrozen.value=true;return readingTimerSnapshot(timer.value,timerNow.value)}
function allowMaterialChange(){if(materialLocked.value||practice.value&&!practice.value.allowLeave())return false;return !!practice.value?.hasResult()||!timer.value.used||window.confirm('离开本轮未提交的阅读计时？')}

function pauseHidden(){if(document.hidden)pauseTimer()}
function guardUnload(e:BeforeUnloadEvent){if(practice.value?.hasUnsaved()||timer.value.used&&!practice.value?.hasResult()){e.preventDefault();e.returnValue=''}}
let timerInterval:ReturnType<typeof setInterval>|undefined;
onMounted(()=>{timerInterval=setInterval(()=>{if(!running.value)return;timerNow.value=performance.now();if(elapsed.value>=maxReadingSeconds)pauseTimer()},500);document.addEventListener('visibilitychange',pauseHidden);window.addEventListener('beforeunload',guardUnload)});
onUnmounted(()=>{if(timerInterval)clearInterval(timerInterval);document.removeEventListener('visibilitychange',pauseHidden);window.removeEventListener('beforeunload',guardUnload)});
const tab=ref<'library'|'reader'>('library'),levelFilter=ref('all'),query=ref('');
const libraryView=ref<'books'|'generate'|'analysis'|'import'>(route.hash==='#reading-preview'?'analysis':'books');
const generatorStatus=ref<{busy:boolean;error:string}>({busy:false,error:''});
function returnToBooks(){libraryView.value='books';switchTab('library')}
const shelves=computed(()=>buildReadingShelves(docs.value));
const books=computed(()=>shelves.value.filter(({item:d,chapters})=>(levelFilter.value==='all'||(levelFilter.value==='imported'?!d.generation:d.generation?.level===levelFilter.value))&&[...chapters.map(c=>c.name),d.generation?.series?.bookTitle,d.generation?.series?.bookZh,d.generation?.zh,d.generation?.theme].join(' ').toLowerCase().includes(query.value.trim().toLowerCase())));
const seriesChapters=computed(()=>doc.value?.seriesKey?docs.value.filter(d=>d.seriesKey===doc.value?.seriesKey).sort((a,b)=>(a.chapterIndex??0)-(b.chapterIndex??0)):[]);
const nextSaved=computed(()=>seriesChapters.value.find(d=>d.chapterIndex===(doc.value?.chapterIndex??0)+1));
const canContinue=computed(()=>!!doc.value?.seriesKey&&!!doc.value.generation?.series&&(doc.value.chapterIndex??0)<doc.value.generation.series.total&&!nextSaved.value);
const continuing=ref(false),continueError=ref(''),completionBusy=ref(false);
const lastPage=computed(()=>!!doc.value&&offset.value+4000>=content.value.length);
async function markComplete(){
 const current=doc.value;if(!current?.generation||current.completedAt||!lastPage.value||materialLocked.value||completionBusy.value)return;
 completionBusy.value=true;error.value='';
 try{const result=await request<{completedAt:string}>('/graded-readers/'+encodeURIComponent(current.id)+'/complete',{method:'POST',body:'{}'});if(doc.value===current)current.completedAt=result.completedAt;docs.value=docs.value.map(d=>d.id===current.id?{...d,completedAt:result.completedAt}:d);notice.value='本章阅读完成已记录。'}catch(e){error.value=e instanceof Error?e.message:'保存完成状态失败'}finally{completionBusy.value=false}
}

async function nextChapter(){
 const source=doc.value;if(!source||continuing.value||materialLocked.value||completionBusy.value)return;
 if(nextSaved.value){await open(nextSaved.value.id);return}
 if(!canContinue.value||!window.confirm('将已有章节剧情摘要、上一章结尾、目标词汇及少量已认识参考词发送至所选模型，可能消耗额度。继续生成？'))return;
 continuing.value=true;continueError.value='';
 try{const created=await request<Doc>('/graded-readers/'+encodeURIComponent(source.id)+'/continue',{method:'POST',body:'{}'});await reload();if(doc.value?.id===source.id&&tab.value==='reader')await open(created.id)}
 catch(e){continueError.value=e instanceof Error?e.message:'生成失败';await reload().catch(()=>{})}
 finally{continuing.value=false}
}
function switchTab(value:typeof tab.value){if(tab.value==='reader'&&value!=='reader'&&running.value)pauseTimer();closeCard();tab.value=value}
watch(()=>route.hash,hash=>{if(hash==='#reading-preview'){libraryView.value='analysis';switchTab('library')}});
async function generated(id:string){await open(id);await reload().catch(e=>error.value=(e as Error).message)}

const radar=ref<InstanceType<typeof ReadingCoverage>|null>(null);
const sentenceCapture=ref<InstanceType<typeof ReadingSentenceCapture>|null>(null);
const previewPanel=ref<InstanceType<typeof ReadingPreview>|null>(null);
const previewReady=ref(false),previewSaving=ref(false),previewVersion=ref(0),autoRadarId=ref(''),previewError=ref('');
async function reloadPreviewWords(){previewReady.value=false;previewError.value='';try{allWords.value=await request<Word[]>('/words');previewReady.value=true}catch(e){previewError.value=e instanceof Error?e.message:'个人词库读取失败'}}
async function savePreview(title:string,text:string){
 if(!previewReady.value||!allowMaterialChange())return;
 previewSaving.value=true;previewError.value='';notice.value='';
 try{
  const created=await request<Doc>('/reading',{method:'POST',body:JSON.stringify({name:title,text})});
  selectMaterial(created);autoRadarId.value=created.id;selected.value='';closeCard();previewVersion.value++;
  notice.value='文章已保存，正式词汇雷达正在分析。';
  try{await reload()}catch{notice.value='文章已保存，但材料列表刷新失败。'}
  await nextTick();document.getElementById('saved-reading-radar')?.scrollIntoView({block:'start'});
 }catch(e){previewError.value=e instanceof Error?e.message:'保存文章失败'}finally{previewSaving.value=false}
}
const autoCapture=ref(true),captureMessage=ref(''),captureError=ref(''),capturing=ref(false);
let clickVersion=0;
try{autoCapture.value=localStorage.getItem('lingolife.reading.auto-capture')!=='off'}catch{}
function saveCapturePreference(){try{localStorage.setItem('lingolife.reading.auto-capture',autoCapture.value?'on':'off')}catch{}}
const canonical=(s:string)=>s.normalize('NFKC').toLowerCase().replace(/[’‘]/g,"'");
const targets=ref<RecurrenceTarget[]>([]),recurrenceNotice=ref(''),recurrenceError=ref(''),savingEncounter=ref(false);
async function refreshRadarWords(){emit('refresh');void loadTargets();await reloadPreviewWords()}
async function locateRadar(position:number){if(!await move(Math.max(0,Math.floor(position/4000)*4000)))return;await nextTick();document.querySelector('.reader-layout')?.scrollIntoView({block:'start',behavior:'smooth'})}
async function loadTargets(){try{targets.value=(await getRecurrence()).targets;recurrenceError.value=''}catch(e){recurrenceError.value=(e as Error).message}}
const words=computed(()=>Array.from(new Map([...allWords.value,...props.banks.flatMap(b=>b.words)].map(w=>[w.id,w])).values()));
const sampleLex:Record<string,{meaning:string;part:string;phonetic:string;example:string}>={
  'handle':{phonetic:'/ˈhæn.dəl/',meaning:'处理；应付；掌控',part:'v.',example:'I think I can handle it.'},
  'get out of':{phonetic:'/ɡet aʊt əv/',meaning:'摆脱；逃避；设法免于做某事',part:'phr. v.',example:'He tried to get out of doing the work.'},
  'deal with':{phonetic:'/diːl wɪð/',meaning:'处理；应对；与……打交道',part:'phr. v.',example:'How do you deal with pressure?'},
  'obscene':{phonetic:'/əbˈsiːn/',meaning:'淫秽的；极其过分的',part:'adj.',example:'They were paid an obscene amount of money.'},
  'willing':{phonetic:'/wɪl.ɪŋ/',meaning:'愿意的；乐意的',part:'adj.',example:"I'm willing to take responsibility."}
};
const popup=ref(false),popupStyle=ref<CSSProperties>({left:'12px',top:'12px',visibility:'hidden'}),pinned=ref(false),popupElement=ref<HTMLElement|null>(null);let anchor:HTMLElement|null=null;let closeTimer:ReturnType<typeof setTimeout>|undefined;
function cancelClose(){if(closeTimer)clearTimeout(closeTimer)}
function closeLater(){cancelClose();if(!pinned.value)closeTimer=setTimeout(()=>popup.value=false,700)}
async function positionCard(){await nextTick();if(!popup.value||!anchor||!popupElement.value)return;const r=anchor.getBoundingClientRect(),card=popupElement.value.getBoundingClientRect(),gap=8,margin=12;const below=window.innerHeight-r.bottom-gap-margin;const top=below>=card.height?r.bottom+gap:Math.max(margin,r.top-gap-card.height);const left=Math.max(margin,Math.min(r.left,window.innerWidth-card.width-margin));popupStyle.value={left:left+'px',top:top+'px',visibility:'visible'}}
function showCard(i:number,event:Event,shouldPin=false){if(pinned.value&&!shouldPin)return;cancelClose();selectWord(i);anchor=event.currentTarget as HTMLElement;pinned.value=shouldPin;popupStyle.value.visibility='hidden';popup.value=true;void positionCard()}
function reposition(){if(popup.value)void positionCard()}
function closeCard(){cancelClose();popup.value=false;pinned.value=false}
const readingJump=ref<HTMLButtonElement|null>(null),quizRegion=ref<HTMLElement|null>(null);
const canJumpToQuiz=computed(()=>{
 const studio=doc.value?.studioContent;
 return !!studio&&!!reviewStudioCandidate(JSON.stringify(studio.candidate),'reading',studio.level).candidate;
});
function focusReadingTarget(target:HTMLElement|null){
 if(!target)return;
 closeCard();
 target.scrollIntoView({block:'start',behavior:'auto'});
 target.focus({preventScroll:true});
}
function jumpToQuiz(){
 // Focus the prompt, not a radio: moving to the quiz must not select an answer or stop timing.
 const prompt=quizRegion.value?.querySelector<HTMLElement>('article h3');
 if(prompt)prompt.tabIndex=-1;
 focusReadingTarget(prompt??quizRegion.value);
}
function onKey(event:KeyboardEvent){if(event.key==='Escape')closeCard()}
onUnmounted(()=>{cancelClose();window.removeEventListener('keydown',onKey);window.removeEventListener('resize',reposition);window.removeEventListener('scroll',reposition,true)});
const sample='On her first day, Mia faced a difficult request. She wanted to get out of the meeting, but decided to handle it with care.';
const content=computed(()=>doc.value?.text||sample),offset=computed(()=>doc.value?.position||0),page=computed(()=>content.value.slice(offset.value,offset.value+4000));
const segments=computed(()=>page.value.split(/([A-Za-z]+(?:['’-][A-Za-z]+)*)/g));
const pieces=computed(()=>readingPieces(content.value,segments.value,offset.value,doc.value?.studioContent?.candidate));
const highlights=computed(()=>{const marked=new Set<number>();const tokens=segments.value;for(const w of [...targets.value,...(doc.value?.generation?.targets??[])]){const parts=w.text.toLowerCase().replace(/[’‘]/g,"'").trim().split(/\s+/);for(let i=1;i<tokens.length;i+=2){if(parts.every((p,j)=>tokens[i+2*j]?.toLowerCase().replace(/[’‘]/g,"'")===p&&(j===0||/^\s+$/.test(tokens[i+2*j-1]||''))))for(let j=0;j<parts.length;j++)marked.add(i+2*j)}}return marked});
async function recordEncounter(kind:'reading_lookup'|'reading_understood'){const word=found.value;if(!word||savingEncounter.value)return;const documentId=doc.value?.id,start=offset.value;savingEncounter.value=true;recurrenceError.value='';recurrenceNotice.value='';try{await recordReadingEncounter(word.id,documentId,start,kind);recurrenceNotice.value=kind==='reading_lookup'?'查词已记录':'理解自评已记录'}catch(e){recurrenceError.value=(e as Error).message}finally{savingEncounter.value=false}}
function clickWord(i:number,event:Event){
 showCard(i,event,true);if(doc.value?.studioContent&&!timerFrozen.value)timer.value=clickReadingTimer(timer.value);const version=++clickVersion;captureMessage.value='';captureError.value='';capturing.value=false;
 const documentId=doc.value?.id,token=segments.value[i]??'',pageStart=offset.value;
 if(!autoCapture.value||!documentId||canonical(selected.value)!==canonical(token)){void recordEncounter('reading_lookup');return}
 const at=pageStart+segments.value.slice(0,i).reduce((n,s)=>n+s.length,0);
 capturing.value=true;
 void request<{word:Word;created:boolean;recorded:boolean}>('/reading/'+encodeURIComponent(documentId)+'/lookup',{method:'POST',body:JSON.stringify({token,offset:at,pageStart})}).then(result=>{
  allWords.value=[...allWords.value.filter(w=>w.id!==result.word.id),result.word];
  if(result.created)emit('refresh');
  if(version===clickVersion&&doc.value?.id===documentId&&offset.value===pageStart&&canonical(selected.value)===canonical(token))captureMessage.value=result.created?'已自动收录至个人词汇池 · 待补释义':result.recorded?'查词已记录 · 保留已有掌握状态':'本段今日已记录该词';
 }).catch(e=>{if(version===clickVersion&&doc.value?.id===documentId&&offset.value===pageStart&&canonical(selected.value)===canonical(token))captureError.value=e instanceof Error?e.message:'查词收录失败，请重新点击'}).finally(()=>{if(version===clickVersion)capturing.value=false});
}
const found=computed(()=>allWords.value.find(w=>canonical(w.text)===canonical(selected.value))||words.value.find(w=>canonical(w.text)===canonical(selected.value)));
const details=computed(()=>found.value||sampleLex[selected.value.toLowerCase()]);
async function request<T>(path:string,init?:RequestInit):Promise<T>{const r=await fetch('/api'+path,{...init,headers:{'Content-Type':'application/json'}});const body=await r.json();if(!r.ok)throw Error(Array.isArray(body.message)?body.message.join('；'):body.message||'请求失败');return body}
async function reload(){libraryLoading.value=true;error.value='';try{docs.value=await request('/reading');libraryLoaded.value=true}finally{libraryLoading.value=false}}
function selectMaterial(value:Doc|null){resetTimer();doc.value=value;autoRadarId.value='';selected.value='';closeCard();continueError.value='';captureMessage.value='';captureError.value='';clickVersion++;capturing.value=false;switchTab('reader')}
function showSample(){if(allowMaterialChange()){selectMaterial(null);switchTab('reader')}}
async function restore(id:string){if(!allowMaterialChange())return;busy.value=true;try{error.value='';selectMaterial(await request<Doc>('/reading/from-backup/'+encodeURIComponent(id),{method:'POST'}));await reload();notice.value='已恢复备份中的阅读材料。'}catch(e){error.value=(e as Error).message}finally{busy.value=false}}
async function open(id:string){if(!id||!allowMaterialChange())return;busy.value=true;try{error.value='';selectMaterial(await request<Doc>('/reading/'+encodeURIComponent(id)))}catch(e){error.value=(e as Error).message}finally{busy.value=false}}
async function move(position:number){
 const currentDoc=doc.value;
 if(!currentDoc||materialLocked.value)return false;
 position=Math.max(0,Math.min(position,Math.max(0,currentDoc.text.length-1)));
 busy.value=true;
 try{await request('/reading/'+encodeURIComponent(currentDoc.id)+'/position',{method:'PATCH',body:JSON.stringify({position})});if(doc.value!==currentDoc)return false;currentDoc.position=position;docs.value=docs.value.map(d=>d.id===currentDoc.id?{...d,position}:d);selected.value='';closeCard();return true}catch(e){error.value='阅读位置未保存：'+(e as Error).message;return false}finally{busy.value=false}
}
function selectWord(i:number){const previous=selected.value;const target=segments.value[i]?.toLowerCase();if(!target)return;const tokens=segments.value.map((part,index)=>({part,index})).filter(x=>x.index%2===1);const at=tokens.findIndex(x=>x.index===i);let best='';for(const text of [...words.value.map(w=>w.text),...Object.keys(sampleLex)]){const phrase=text.toLowerCase().split(/\s+/);if(phrase.length<2)continue;for(let start=Math.max(0,at-phrase.length+1);start<=at;start++){const span=tokens.slice(start,start+phrase.length);if(span.length===phrase.length&&span.every((t,k)=>t.part.toLowerCase()===phrase[k])&&span.every((t,k)=>!k||/^\s+$/.test(segments.value[t.index-1]||''))&&text.length>best.length)best=text}}selected.value=best||target;if(canonical(previous)!==canonical(selected.value)){clickVersion++;captureMessage.value='';captureError.value='';capturing.value=false}}
function speak(){if(!selected.value||!('speechSynthesis' in window))return;const utterance=new SpeechSynthesisUtterance(selected.value);utterance.lang='en-US';speechSynthesis.cancel();speechSynthesis.speak(utterance)}
async function add(){if(!props.current)return;try{const entry=details.value;await request('/banks/'+encodeURIComponent(props.current)+'/words',{method:'POST',body:JSON.stringify({words:[{text:selected.value,meaning:entry?.meaning||'',example:entry?.example||''}]})});allWords.value=await request('/words');emit('refresh');notice.value='已加入当前目标词库。'}catch(e){error.value=(e as Error).message}}
function script(src:string){return new Promise<void>((resolve,reject)=>{const old=document.querySelector<HTMLScriptElement>(`script[data-reader="${src}"]`);if(old?.dataset.loaded){resolve();return}const el=old||document.createElement('script');el.src=src;el.dataset.reader=src;el.onload=()=>{el.dataset.loaded='yes';resolve()};el.onerror=()=>{el.remove();reject(Error('无法加载文档解析工具'))};if(!old)document.head.append(el)})}
function xml(text:string){const d=new DOMParser().parseFromString(text,'application/xml');if(d.querySelector('parsererror'))throw Error('文档结构无法解析');return d}
function nodes(root:Document,name:string){return Array.from(root.getElementsByTagName('*')).filter(n=>n.localName===name)}
async function extract(file:File):Promise<string>{const ext=file.name.split('.').pop()?.toLowerCase();if(['txt','md','markdown'].includes(ext||''))return file.text();if(ext==='pdf'){await script('/prototype/vendor/pdf.js');const pdfjs=(window as any).pdfjsLib;pdfjs.GlobalWorkerOptions.workerSrc='/prototype/vendor/pdf.worker.js';const pdf=await pdfjs.getDocument({data:new Uint8Array(await file.arrayBuffer())}).promise;const parts=[];for(let n=1;n<=pdf.numPages;n++){notice.value=`正在读取 PDF：${n} / ${pdf.numPages} 页`;const content=await (await pdf.getPage(n)).getTextContent();parts.push(content.items.map((x:any)=>x.str+(x.hasEOL?'\n':' ')).join(''))}return parts.join('\n\n')}
if(ext==='docx'){await script('/prototype/vendor/mammoth.browser.js');return (await (window as any).mammoth.extractRawText({arrayBuffer:await file.arrayBuffer()})).value}
if(ext==='epub'){await script('/prototype/vendor/jszip.min.js');const zip=await (window as any).JSZip.loadAsync(await file.arrayBuffer()),container=zip.file('META-INF/container.xml');if(!container)throw Error('不是有效的 EPUB');const root=nodes(xml(await container.async('string')),'rootfile')[0]?.getAttribute('full-path');if(!root||!zip.file(root))throw Error('未找到 EPUB 目录');const opf=xml(await zip.file(root).async('string')),base=root.includes('/')?root.slice(0,root.lastIndexOf('/')+1):'',manifest=new Map(nodes(opf,'item').map(n=>[n.getAttribute('id'),n.getAttribute('href')])),parts=[];for(const item of nodes(opf,'itemref')){let href=manifest.get(item.getAttribute('idref'));if(!href)continue;try{href=decodeURIComponent(href.split(/[?#]/)[0]||'')}catch{throw Error('EPUB 路径无效')}const path:string[]=[];for(const part of (base+href).split('/')){if(part==='..')path.pop();else if(part&&part!=='.')path.push(part)}const f=zip.file(path.join('/'));if(!f)continue;const d=new DOMParser().parseFromString(await f.async('string'),'text/html');d.querySelectorAll('script,style,nav,head,svg').forEach(n=>n.remove());d.querySelectorAll('p,div,section,article,h1,h2,h3,li,br').forEach(n=>n.append('\n'));parts.push(d.body.textContent||'')}return parts.join('\n\n')}
throw Error('不支持此格式；旧版 DOC 请先另存为 DOCX')}
async function importFile(event:Event){const input=event.target as HTMLInputElement,file=input.files?.[0];if(!file)return;if(!allowMaterialChange()){input.value='';return}busy.value=true;error.value='';notice.value='正在本机读取…';try{if(file.size>30*1024*1024)throw Error('文件超过 30 MB');const text=(await extract(file)).trim();if(!text)throw Error('未提取到文字，扫描件需要先进行 OCR');if(text.length>8000000)throw Error('正文超过 800 万字符，请拆分文件');selectMaterial(await request<Doc>('/reading',{method:'POST',body:JSON.stringify({name:file.name,text})}));await reload();notice.value='材料已保存到数据库。';selected.value=''}catch(e){error.value='导入失败：'+(e as Error).message;notice.value='原有材料未改变。'}finally{input.value='';busy.value=false}}
onMounted(()=>{void loadTargets();window.addEventListener('keydown',onKey);window.addEventListener('resize',reposition);window.addEventListener('scroll',reposition,true);return Promise.all([reload(),request<{id:string;importedAt:string}[]>('/legacy/backups').then(items=>backups.value=items),reloadPreviewWords()]).then(()=>{if(typeof route.query.document==='string')return open(route.query.document)}).catch(e=>error.value='无法读取材料：'+e.message)});
function openLinkedDocument(id:string){if(!id)return;if(doc.value?.id===id){switchTab('reader');return}void open(id)}
watch(()=>route.query.document,(id,previous)=>{if(route.name==='reading'&&typeof id==='string'&&id!==previous)openLinkedDocument(id)});
function hasUnsavedWork(){return generatorStatus.value.busy||materialLocked.value||savingEncounter.value||capturing.value||!!practice.value?.hasUnsaved()||timer.value.used&&!practice.value?.hasResult()||!!radar.value?.hasUnsavedWork()||!!sentenceCapture.value?.hasUnsavedWork()||!!previewPanel.value?.hasUnsavedWork()}
function allowLeave(){return !generatorStatus.value.busy&&allowMaterialChange()&&!savingEncounter.value&&!capturing.value&&(radar.value?.allowLeave()??true)&&(sentenceCapture.value?.allowLeave()??true)&&(previewPanel.value?.allowLeave()??true)}
defineExpose({allowLeave,hasUnsavedWork});
</script>
<template><main class="reading-page"><header><div><h1>阅读中心</h1><RouteBreadcrumbs/></div></header>
<LearningCenterTabs :items="readingTabs" aria-label="阅读中心视图"/>
<nav class="library-switch" aria-label="读物视图"><button v-for="item in ([{id:'books',label:'我的书架'},{id:'generate',label:'生成故事'},{id:'analysis',label:'词汇分析'},{id:'import',label:'导入材料'}] as const)" :key="item.id" type="button" :aria-pressed="tab==='library'&&libraryView===item.id" @click="libraryView=item.id;switchTab('library')">{{item.label}}</button><button type="button" :aria-pressed="tab==='reader'" @click="switchTab('reader')">阅读器</button></nav>
<section v-show="tab==='library'" class="library-area">
 <div v-show="libraryView==='generate'"><GradedReaderGenerator :banks="banks" :current="current" @created="generated" @status="generatorStatus=$event"/></div>
 <section v-show="libraryView==='books'" class="panel bookshelf"><div class="bookshelf-toolbar"><h2>我的书架 <span v-if="libraryLoaded" class="sub">{{shelves.length}} 本</span></h2>
 <div class="book-filters"><input v-model="query" placeholder="搜索标题或主题" aria-label="搜索读物"><select v-model="levelFilter" aria-label="筛选阅读等级"><option value="all">全部等级</option><option v-for="l in ['A1','A2','B1','B2','C1','C2']" :key="l">{{l}}</option><option value="imported">导入材料</option></select></div></div>
 <LoadingSkeleton v-if="libraryLoading&&!libraryLoaded" layout="cards" :rows="6" label="正在读取书架" /><div v-else-if="books.length" class="book-grid"><button v-for="{item,chapters,resume,completed} in books" :key="item.seriesKey||item.id" type="button" class="book-item" :disabled="materialLocked" @click="open(resume.id)"><span class="book-cover">{{item.generation?.level||'DOC'}}</span><span class="book-copy"><strong>{{item.generation?.series?.bookTitle||item.name}}</strong><small>{{item.generation?.series?.bookZh||item.generation?.zh||'导入材料'}}</small><small v-if="item.generation?.series">已读完 {{completed}} / {{item.generation.series.total}} 章 · 已生成 {{chapters.length}} 章</small><small v-else-if="item.generation">{{item.generation.wordCount}} 词 · {{item.generation.targets.length}} 个目标词</small><small>{{resume.chapterIndex?'第 '+resume.chapterIndex+' 章':resume.completedAt?'已读完':resume.position>0?'继续阅读':'开始阅读'}} · {{new Date(item.updatedAt).toLocaleDateString('zh-CN')}}</small></span></button></div>
 <div v-else-if="libraryLoaded" class="bookshelf-empty"><p>{{docs.length?'暂无匹配的读物':'书架暂无读物'}}</p><div class="row"><button v-if="docs.length" type="button" class="quiet" @click="query='';levelFilter='all'">清除筛选</button><template v-else><button type="button" @click="libraryView='generate'">生成故事</button><button type="button" class="quiet" @click="libraryView='import'">导入材料</button></template></div></div><button v-else type="button" class="quiet" @click="reload().catch(e=>error=e.message)">重新读取书架</button></section>
 <div v-show="libraryView==='analysis'" class="library-analysis"> <ReadingPreview ref="previewPanel" :key="previewVersion" :words="allWords" :ready="previewReady" :saving="materialLocked" @save="savePreview" @reload="reloadPreviewWords"/><p v-if="previewError" class="notice error" role="alert">{{previewError}}</p><CrossReadingPanel :documents="docs" :banks="banks" :blocked="materialLocked" @refresh="refreshRadarWords" @open="open"/></div><section v-show="libraryView==='import'" class="panel"><h2>导入阅读材料</h2><p class="sub">支持 PDF、EPUB、DOCX、Markdown 和 TXT；文件在本机解析，正文保存到数据库。扫描件需要先 OCR。</p><div class="row"><label class="file">选择文件<input type="file" accept=".pdf,.epub,.docx,.md,.markdown,.txt" :disabled="materialLocked" @change="importFile"></label><button class="quiet" :disabled="materialLocked" @click="showSample">示例故事</button></div><details v-if="backups.length"><summary>从已保存的原型备份恢复阅读材料</summary><p v-for="backup in backups" :key="backup.id"><button class="quiet" :disabled="materialLocked" @click="restore(backup.id)">恢复 {{new Date(backup.importedAt).toLocaleString('zh-CN')}} 的材料</button></p></details></section></section><p v-if="(tab!=='library'||libraryView!=='generate')&&generatorStatus.busy" class="sub" role="status">分级读物生成中，可继续浏览。</p><p v-if="(tab!=='library'||libraryView!=='generate')&&generatorStatus.error" class="reading-error" role="alert">读物生成失败：{{generatorStatus.error}} <button type="button" class="quiet" @click="libraryView='generate';switchTab('library')">返回生成面板</button></p><p v-if="notice" class="sub" role="status">{{notice}}</p><p v-if="error" class="reading-error" role="alert">{{error}}</p>
<div v-show="tab==='reader'" class="reader-area"><div class="row"><button class="quiet" @click="returnToBooks">返回书架</button><span v-if="doc?.generation" class="sub">{{doc.generation.level}} · 模型生成 · 待人工审核</span></div>
<section v-if="doc?.generation?.series" class="panel chapter-nav"><div><h2>{{doc.generation.series.bookTitle}}</h2><p class="sub">{{doc.generation.series.bookZh}} · 第 {{doc.chapterIndex}} / {{doc.generation.series.total}} 章 · 已生成 {{seriesChapters.length}} 章</p></div><div class="chapter-list" aria-label="章节目录"><button v-for="chapter in seriesChapters" :key="chapter.id" class="quiet" :aria-current="chapter.id===doc.id?'page':undefined" :disabled="materialLocked" @click="open(chapter.id)">第 {{chapter.chapterIndex}} 章 · {{chapter.name}}{{chapter.completedAt?' · 已读完':''}}</button></div></section>
<StudioReadingSeriesNav v-if="doc?.studioContent" :key="doc.id" :document-id="doc.id" :disabled="materialLocked" @navigate="open"/>
<div class="reader-layout"><article class="panel"><h2>{{doc?.name||'示例故事 · A Difficult First Day'}}</h2><p class="sub">{{doc?'从上次保存的位置继续':'以下内容为示例'}}</p><p v-if="doc?.generation" class="sub">{{doc.generation.zh}} · {{doc.generation.wordCount}} 词 · {{doc.generation.targets.length}} / {{doc.generation.planned}} 个计划词实际出现</p><label v-if="doc" class="capture-toggle"><input type="checkbox" v-model="autoCapture" @change="saveCapturePreference"> 主动点击单词时自动收录生词</label><p v-if="doc&&autoCapture" class="sub">悬停只预览；点击单词时记录查词，未收录单词自动进入个人词汇池，已有资料与星级保持原样。</p><div v-if="doc?.studioContent" class="row" style="flex-wrap:wrap"><strong>本轮阅读计时</strong><span class="sub">{{Math.floor(elapsed/60)}}分{{elapsed%60}}秒 · 查词点击 {{displayedStats.lookupClicks??0}}</span><button v-if="!timerFrozen&&!running" type="button" class="quiet" :disabled="materialLocked||elapsed>=maxReadingSeconds" @click="startTimer">{{timer.used?'继续计时':'开始阅读'}}</button><button v-if="running" type="button" class="quiet" @click="pauseTimer">暂停计时</button><button v-if="timer.used&&!timerFrozen" type="button" class="quiet" @click="finishReadingStats">结束计时</button><span v-if="timerFrozen" class="sub">本轮计时已锁定</span><span class="sub">隐藏页面自动暂停；答题前结束计时。</span></div><button v-if="canJumpToQuiz" ref="readingJump" type="button" class="quiet reading-jump" @click="jumpToQuiz">跳到理解题</button><div class="reader-text"><template v-for="(piece,i) in pieces" :key="i"><ReadingIllustrationFigure v-if="piece.kind==='image'" :image="piece.image"/><button v-else-if="piece.kind==='word'" class="reader-token" :class="{recurring:highlights.has(piece.index)}" @mouseenter="showCard(piece.index,$event)" @mouseleave="closeLater" @focus="showCard(piece.index,$event,true)" @click="clickWord(piece.index,$event)">{{piece.text}}</button><template v-else>{{piece.text}}</template></template></div><ReadingSentenceCapture ref="sentenceCapture" :key="(doc?.id||'sample')+':'+offset" :text="content" :from="offset" :to="offset+4000" :title="doc?.name||'A Difficult First Day'" :source="doc?(doc.generation?'模型生成读物 ':'导入阅读材料 ')+doc.name+' · 文档 '+doc.id:'LingoLife 示例故事 A Difficult First Day'"/><div v-if="doc" class="row"><button class="quiet" :disabled="materialLocked||offset===0" @click="move(offset-4000)">上一段</button><span class="sub">{{Math.min(offset+1,content.length)}}–{{Math.min(offset+4000,content.length)}} / {{content.length}} 字符</span><button class="quiet" :disabled="materialLocked||offset+4000>=content.length" @click="move(offset+4000)">下一段</button></div><div v-if="doc?.generation" class="row completion-row"><button v-if="!doc.completedAt" :disabled="!lastPage||materialLocked||continuing" @click="markComplete">{{completionBusy?'正在保存…':'标记本章读完'}}</button><strong v-else>已记录读完</strong><small v-if="!lastPage&&!doc.completedAt" class="sub">读到末段后可标记完成。</small></div><div v-if="doc?.generation?.series" class="chapter-actions"><button v-if="nextSaved||canContinue" :disabled="continuing||materialLocked" @click="nextChapter">{{continuing?'正在生成下一章…':nextSaved?'阅读下一章':'生成下一章'}}</button><p v-else class="sub">已到本书计划的最后一章。</p><p v-if="continueError" class="reading-error" role="alert">{{continueError}}</p></div></article><section class="panel reader-card"><h2>词汇卡</h2><template v-if="selected"><h3>{{selected}}</h3><VocabularyTags v-if="found" :tags="tagIndex.get(found.id)"/><button class="quiet" @click="speak">播放发音</button><p class="sub">{{details?.phonetic}}</p><p><strong v-if="details?.part">{{details.part}} </strong>{{details?.meaning||'个人词库暂无释义'}}</p><p class="sub">{{details?.example||'暂无例句'}}</p><p v-if="capturing" class="sub" role="status">正在记录查词…</p><p v-if="captureMessage" class="sub" role="status">{{captureMessage}}</p><p v-if="captureError" class="reading-error" role="alert">{{captureError}}</p><RouterLink v-if="found&&!found.meaning" :to="{name:'sprint'}" class="quiet">前往万词速览补充学习资料</RouterLink><button v-if="found" class="quiet" :disabled="savingEncounter" @click="recordEncounter('reading_understood')">我已理解</button><button v-if="!found" :disabled="!current" @click="add">加入当前目标词库</button><p v-if="!current&&!found" class="sub">请先选择目标词库。</p></template><p v-else class="sub">点击正文中的单词，优先查找个人词库里包含它的短语。</p><details v-if="doc?.generation" class="generated-targets"><summary>本篇目标词汇</summary><p v-for="t in doc.generation.targets" :key="t.text"><strong>{{t.text}}</strong> · {{t.part}} {{t.meaning}} <small v-if="t.role" class="sub">{{t.role==='introduced'?'首次引入':t.role==='repeated'?'跨章复现':'补充词'}}</small></p><p class="sub">词头等级为参考，实际语境义项仍待核查。</p></details></section></div><div class="reader-analysis"><ReaderLoadReport v-if="doc?.generation?.difficulty" :report="doc.generation.difficulty"/>
<div v-if="doc" id="saved-reading-radar"><ReadingCoverage ref="radar" :key="doc.id" :document-id="doc.id" :auto-analyze="autoRadarId===doc.id" @refresh="refreshRadarWords" @locate="locateRadar"/></div><section class="panel recurrence-panel"><div class="section-title"><div><h2>语境复现</h2><p class="sub">目标词在原文出现时自动高亮；点击查词后记录接触，理解情况由你自评。</p></div><button class="quiet" @click="loadTargets">刷新目标</button></div><div v-if="targets.length" class="recurrence-words"><span v-for="w in targets" :key="w.id"><b>{{w.text}}</b> · {{w.reason}}</span></div><p v-else class="sub">暂无目标词，可先导入词库。</p><p v-if="recurrenceNotice" role="status" class="sub">{{recurrenceNotice}}</p><p v-if="recurrenceError" role="alert" class="reading-error">{{recurrenceError}}</p></section></div><section v-if="doc?.studioContent" ref="quizRegion" tabindex="-1" aria-label="阅读理解练习" class="reader-quiz">
 <button v-if="canJumpToQuiz" type="button" class="quiet reading-jump" @click="focusReadingTarget(readingJump)">返回正文</button>
 <StudioReadingPractice ref="practice" :key="doc.id" :document-id="doc.id" :level="doc.studioContent.level" :candidate="doc.studioContent.candidate" :reading-stats="finishReadingStats" @busy="practiceBusy=$event" @reset-timer="resetTimer" @restore-timer="restoreTimer"/>
</section></div><Teleport to="body"><div v-if="popup&&selected" ref="popupElement" class="floating-card" :style="popupStyle" role="dialog" aria-label="阅读词汇卡" @mouseenter="cancelClose" @mouseleave="closeLater"><div class="card-heading"><span class="card-type">{{selected.includes(' ')?'固定搭配':'单词'}}</span><button class="quiet" aria-label="关闭词汇卡" @click="closeCard">关闭</button></div><h3>{{selected}}</h3><VocabularyTags v-if="found" :tags="tagIndex.get(found.id)"/><button class="quiet" @click="speak">播放发音</button><p class="sub">{{details?.phonetic}}</p><p><strong class="word-part">{{details?.part||'未标注词性'}}</strong> {{details?.meaning||'暂未收录释义'}}</p><p class="sub">例句</p><p>{{details?.example||'暂无例句，可在词汇库中补充。'}}</p><p v-if="capturing" class="sub" role="status">正在记录查词…</p><p v-if="captureMessage" class="sub" role="status">{{captureMessage}}</p><p v-if="captureError" class="reading-error" role="alert">{{captureError}}</p><RouterLink v-if="found&&!found.meaning" :to="{name:'sprint'}" class="quiet">前往万词速览补充学习资料</RouterLink><button v-if="found" class="quiet" :disabled="savingEncounter" @click="recordEncounter('reading_understood')">我已理解</button><button v-if="!found" :disabled="!current" @click="add">加入当前目标词库</button><p v-if="!current&&!found" class="sub">先选择目标词库即可添加。</p><p v-if="!found&&details" class="sub">示例释义</p></div></Teleport></main></template>
<style scoped>
.reader-quiz{min-width:0}
.reading-jump,.reader-quiz :deep(article h3){scroll-margin-top:4rem}
.reading-jump:focus-visible,.reader-quiz :deep(article h3:focus-visible){outline:2px solid currentColor;outline-offset:3px}
.chapter-nav{display:grid;gap:8px}.chapter-list{display:flex;flex-wrap:wrap;gap:6px}.chapter-list [aria-current=page]{font-weight:700;border-color:#628771}.chapter-actions{display:grid;gap:8px;margin-top:20px}

.reading-tabs,.book-filters{display:flex;gap:8px;flex-wrap:wrap;margin:12px 0}.reading-tabs .active{background:#e5ece8;color:#214b3b}.library-area,.reader-area{display:grid;gap:16px}.book-grid{display:grid;grid-template-columns:repeat(auto-fill,minmax(225px,1fr));gap:12px}.book-item{display:flex;gap:12px;text-align:left;align-items:center;color:inherit;background:transparent;border:1px solid #8884;border-radius:12px;padding:12px;min-width:0}.book-item:hover,.book-item:focus-visible{border-color:#628771}.book-cover{display:grid;place-items:center;flex:none;width:58px;aspect-ratio:3/4;border-radius:5px;background:#e4ebe5;color:#315641;font-weight:700}.book-copy{display:grid;gap:5px;min-width:0;overflow-wrap:anywhere}.book-copy small{font-weight:400;opacity:.8}.generated-targets{margin-top:16px}.reader-text{max-width:76ch;margin-inline:auto}.reader-card{position:sticky;top:12px}@media(max-width:1050px){.reader-card{position:static}}

.recurrence-words{display:flex;flex-wrap:wrap;gap:8px}.recurrence-words span{padding:6px 9px;border-radius:8px;background:#eef0ff;font-size:13px;overflow-wrap:anywhere}.reader-token.recurring{background:#f9eac3;box-shadow:inset 0 -2px #b98b38}.reading-page{align-self:flex-start}.reader-layout{display:grid;grid-template-columns:minmax(0,1fr) 260px;gap:18px;align-items:start}.reader-text{white-space:pre-wrap;line-height:2;overflow-wrap:anywhere;margin:24px 0;font-size:17px}.reader-token{display:inline;background:transparent;color:inherit;padding:0;border:0;border-radius:3px;font:inherit}.reader-token:hover,.reader-token:focus-visible{background:#edf0ff;color:#344dbb}.reader-card h3{overflow-wrap:anywhere}.reading-error{color:#a12d28}.floating-card{position:fixed;z-index:50;width:min(340px,calc(100vw - 24px));max-height:70vh;overflow:auto;padding:18px;background:#fff;border:1px solid #e8ebef;border-radius:14px;box-shadow:0 12px 40px #26345a40}.floating-card h3{margin:12px 0}.card-heading{display:flex;justify-content:space-between;align-items:center}.card-type,.word-part{color:#4356c2;background:#edf0ff;border-radius:6px;padding:3px 6px;font-size:12px}@media(max-width:1050px){.reader-layout{grid-template-columns:1fr}}

.capture-toggle{display:flex;align-items:center;gap:6px;margin:8px 0}.capture-toggle input{width:auto}
.completion-row{margin-top:18px;align-items:center}
.library-switch{display:flex;flex-wrap:wrap;gap:3px;background:#edf0f5;border:1px solid #e3e7ee;border-radius:9px;padding:3px;margin:0 0 12px}.bookshelf-toolbar{display:flex;align-items:center;justify-content:space-between;gap:12px;flex-wrap:wrap;margin-bottom:12px}.bookshelf-toolbar h2{margin:0;font-size:17px}.bookshelf-toolbar h2 .sub{font-weight:400;margin-left:6px}.bookshelf-toolbar .book-filters{margin:0;flex:1;justify-content:flex-end;min-width:0}.bookshelf-toolbar .book-filters input{width:min(240px,100%);min-width:0}.bookshelf-empty{display:grid;gap:8px;justify-items:start;padding:20px 0}.bookshelf-empty p{margin:0;color:#59677a}@media(max-width:600px){.bookshelf-toolbar .book-filters{flex-basis:100%;justify-content:flex-start}.bookshelf-toolbar .book-filters input{flex:1;width:100%;min-width:100px}}.library-switch button{flex:1 1 auto;background:transparent;color:#59677a;padding:8px 10px;font-size:13px;border:0;border-radius:6px}.library-switch button[aria-pressed="true"]{background:white;color:#344dbb;box-shadow:0 1px 3px #27344a18}.library-switch button:focus-visible{outline:2px solid #344dbb;outline-offset:1px}.library-analysis,.reader-analysis{display:grid;gap:12px;min-width:0}.reader-layout article{min-width:0}.reader-text{line-height:1.85;max-width:70ch;margin:18px auto;font-size:18px}.reader-area .chapter-nav{padding:12px 16px}.reader-area .chapter-list button{font-size:12px;padding:6px 9px}.library-area{gap:10px}
</style>
