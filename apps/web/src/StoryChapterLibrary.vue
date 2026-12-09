<script setup lang="ts">
import { computed } from 'vue';
import StoryIllustration from './StoryIllustration.vue';
type ChapterItem={id:string;title:string;zh:string;topic:string;words:number;status:'ready'|'locked'|'completed'};
type VolumeItem={id:number;title:string;chapters:ChapterItem[]};
const props=defineProps<{level:string;title:string;summary:string;art:string;completed:number;total:number;volumes:VolumeItem[];current?:ChapterItem;busy:boolean;focusedChapterId?:string|null}>();
const emit=defineEmits<{open:[id:string]}>();
const chapterNumbers=computed(()=>new Map(props.volumes.flatMap(v=>v.chapters).map((chapter,index)=>[chapter.id,index+1])));
const statusLabels={ready:'可阅读',locked:'未解锁',completed:'已完成'};
function open(id:string){if(props.busy)return;const chapter=props.volumes.flatMap(v=>v.chapters).find(c=>c.id===id);if(chapter&&chapter.status!=='locked')emit('open',id)}
</script>

<template>
<div class="chapter-library" :aria-busy="busy">
 <section class="library-cover" aria-label="故事概览">
  <div class="cover-copy">
   <p class="cover-kicker">{{level}} · {{volumes.length}} 卷 · {{total}} 章</p>
   <h2 lang="en">{{title}}</h2>
   <p class="cover-summary">{{summary}}</p>
   <div class="cover-progress"><span>故事进度</span><strong>{{completed}} / {{total}} 章</strong></div>
   <progress :value="completed" :max="Math.max(1,total)" aria-label="故事完成进度"/>
   <div v-if="current" class="cover-next">
    <div><span>接下来</span><strong>{{current.zh}}</strong><small lang="en">{{current.title}}</small></div>
    <button :disabled="busy" @click="open(current.id)">继续阅读 →</button>
   </div>
   <p v-else class="cover-summary">{{total&&completed===total?'本季已发布章节全部完成，可以回顾故事。':'当前没有可继续的章节。'}}</p>
  </div>
  <div class="cover-art"><StoryIllustration :art="art" :caption="title"/></div>
 </section>
 <div class="library-heading"><div><h2>故事章节</h2><p>沿着章节顺序阅读，也可以回顾已完成的章节。</p></div><span>{{completed}} / {{total}} 完成</span></div>
 <div class="volume-list">
  <section v-for="(volume,index) in volumes" :key="volume.id" class="volume" :class="{'current-volume':volume.chapters.some(c=>c.id===current?.id)}">
   <div class="volume-header">
    <div class="volume-index">{{String(index+1).padStart(2,'0')}}</div>
    <div class="volume-title"><p>第 {{index+1}} 卷</p><h3>{{volume.title}}</h3></div>
    <div class="volume-progress"><span>{{volume.chapters.filter(c=>c.status==='completed').length}} / {{volume.chapters.length}} 完成</span><progress :value="volume.chapters.filter(c=>c.status==='completed').length" :max="Math.max(1,volume.chapters.length)" :aria-label="volume.title+'完成进度'"/></div>
   </div>
   <ol class="chapter-list">
    <li v-for="chapter in volume.chapters" :key="chapter.id">
     <button :id="'story-chapter-'+chapter.id" type="button" class="chapter-row" :class="[chapter.status,{'current-chapter':chapter.id===current?.id,'focused-chapter':chapter.id===focusedChapterId}]" :disabled="busy||chapter.status==='locked'" :aria-label="chapter.zh+' · '+statusLabels[chapter.status]" @click="open(chapter.id)">
      <span class="chapter-marker" aria-hidden="true">{{chapter.status==='completed'?'✓':String(chapterNumbers.get(chapter.id)??'').padStart(2,'0')}}</span>
      <span class="chapter-copy"><strong lang="en">{{chapter.title}}</strong><span>{{chapter.zh}}</span><small>{{chapter.words}} 词 · {{chapter.topic}}</small></span>
      <span class="chapter-status"><span>{{chapter.id===current?.id?'当前章节':statusLabels[chapter.status]}}</span><small v-if="chapter.status!=='locked'">{{chapter.status==='completed'?'回顾':'阅读'}} →</small></span>
     </button>
    </li>
   </ol>
   <p v-if="!volume.chapters.length" class="empty-volume">本卷暂时没有已发布章节。</p>
  </section>
 </div>
 <p v-if="!volumes.length" class="empty-volume">当前等级暂时没有故事章节。</p>
</div>
</template>

<style scoped>
.chapter-library{display:grid;gap:20px;min-width:0;container-type:inline-size}.library-cover{display:grid;grid-template-columns:minmax(0,1fr) minmax(0,.85fr);gap:24px;align-items:center;padding:26px;background:#edf0fc;border-radius:16px}.cover-copy{min-width:0}.cover-kicker{margin:0 0 8px;color:#52618e;font-size:12px;font-weight:650;letter-spacing:.04em}.library-cover h2{font-family:Georgia,serif;font-size:30px;line-height:1.2;color:#26366c;overflow-wrap:anywhere}.cover-summary{font-size:14px;line-height:1.6;color:#475675;margin:10px 0 16px}.cover-progress{display:flex;justify-content:space-between;gap:8px;font-size:13px;color:#475675}.cover-progress strong{color:#26366c}.library-cover progress,.volume-progress progress{width:100%;height:7px;accent-color:#5268d8;display:block;margin:8px 0}.cover-next{display:flex;align-items:center;justify-content:space-between;gap:12px;margin-top:18px;padding-top:16px;border-top:1px solid #d7def2}.cover-next>div{display:grid;gap:4px;min-width:0}.cover-next>div span,.cover-next small{font-size:12px;color:#475675}.cover-next button{flex-shrink:0;min-height:44px}.cover-art{min-width:0;border-radius:10px;overflow:hidden}.cover-art :deep(figure){margin:0}.cover-art :deep(svg){display:block;width:100%;height:auto}.cover-art :deep(figcaption){display:none}.library-heading{display:flex;align-items:center;justify-content:space-between;gap:12px}.library-heading p{font-size:13px;color:#59677a;margin:5px 0 0}.library-heading>span{color:#59677a;font-size:13px;white-space:nowrap}.volume-list{display:grid;gap:16px}.volume{background:white;border:1px solid #e3e7ee;border-radius:12px;padding:18px 22px;min-width:0}.current-volume{border-color:#b8c4ec}.volume-header{display:flex;align-items:center;gap:12px;padding-bottom:13px;border-bottom:1px solid #edf0f3}.volume-index{flex-shrink:0;display:grid;place-items:center;width:42px;height:42px;border-radius:10px;background:#f1f3f7;color:#59677a;font-size:18px;font-weight:650}.current-volume .volume-index{background:#e8edff;color:#344dbb}.volume-title{flex:1;min-width:0}.volume-title p{margin:0 0 3px;color:#59677a;font-size:12px}.volume-title h3{margin:0;font-size:16px;overflow-wrap:anywhere}.volume-progress{width:112px;flex-shrink:0;font-size:12px;color:#59677a;text-align:right}.volume-progress progress{height:5px;margin-bottom:0}.chapter-list{list-style:none;padding:0;margin:5px 0 0}.chapter-list li{position:relative}.chapter-list li:not(:last-child)::after{content:"";position:absolute;width:1px;background:#dce1ea;top:calc(50% + 15px);bottom:calc(-50% + 15px);left:25px;pointer-events:none}.chapter-row{position:relative;display:grid;grid-template-columns:32px minmax(0,1fr) auto;align-items:center;gap:12px;width:100%;text-align:left;color:#26354a;background:transparent;border-radius:8px;padding:12px 10px;font-weight:400}.chapter-row:not(:disabled):hover{background:#f4f6fb}.chapter-row.current-chapter{background:#edf0fc}.chapter-row.focused-chapter{outline:2px solid var(--accent,#6478d8);outline-offset:2px;background:#f3f5ff}.chapter-row:disabled{cursor:default}.chapter-row.locked:disabled{opacity:1;color:#59677a}.chapter-marker{display:grid;place-items:center;width:30px;height:30px;border-radius:50%;border:1px solid #dce1ea;background:white;color:#59677a;font-size:12px;font-weight:600;z-index:1}.completed .chapter-marker{background:#e7f4ec;border-color:#e7f4ec;color:#21674a}.current-chapter .chapter-marker{background:#5268d8;color:white;border-color:#5268d8}.chapter-copy{min-width:0;display:grid;gap:4px}.chapter-copy strong{font-size:15px;overflow-wrap:anywhere}.chapter-copy span{font-size:13px}.chapter-copy small{font-size:12px;color:#59677a}.chapter-status{display:grid;gap:4px;text-align:right;font-size:12px;color:#59677a;white-space:nowrap}.chapter-status small{font-size:12px;font-weight:600;color:#344dbb}.current-chapter .chapter-status{color:#344dbb;font-weight:600}.completed .chapter-status>span{color:#21674a}.empty-volume{font-size:13px;color:#59677a}
@container(max-width:620px){.library-cover{grid-template-columns:1fr;padding:20px;gap:16px}.cover-art{order:-1}.library-cover h2{font-size:25px}.volume{padding:14px}.volume-progress{width:90px}.chapter-row{gap:8px;padding:12px 6px}.chapter-list li:not(:last-child)::after{left:21px}}
@container(max-width:380px){.cover-next{align-items:flex-start;flex-direction:column}.volume-header{flex-wrap:wrap}.volume-progress{width:100%;text-align:left}.chapter-row{grid-template-columns:30px minmax(0,1fr)}.chapter-status{grid-column:2;text-align:left;display:flex;justify-content:space-between}.library-heading{align-items:flex-start;flex-wrap:wrap}}
</style>
