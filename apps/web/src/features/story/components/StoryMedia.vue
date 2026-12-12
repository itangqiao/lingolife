<script setup lang="ts">
import { onMounted, onUnmounted, ref, watch } from 'vue';
import LoadingImage from '../../../components/LoadingImage.vue';
import type { StoryMediaContent } from '../model/story-media';

const props=defineProps<{ media: StoryMediaContent; caption?: string }>();
const videoFailed=ref(false);
const videoReady=ref(false);
const videoElement=ref<HTMLVideoElement|null>(null);
watch([()=>props.media.src,()=>props.media.type],()=>{videoFailed.value=false;videoReady.value=false},{flush:'sync'});
function videoLoaded(event:Event){if(event.target===videoElement.value)videoReady.value=true}
function videoError(event:Event){const current=videoElement.value;if(current&&(event.target===current||(event.target instanceof HTMLSourceElement&&event.target.parentElement===current)))videoFailed.value=true}

const reducedMotion = ref(false);
watch(reducedMotion,()=>{videoReady.value=false;videoFailed.value=false},{flush:'sync'});
let motionQuery: MediaQueryList | null = null;
function syncMotionPreference() {
  reducedMotion.value = !!motionQuery?.matches;
}
onMounted(() => {
  if (typeof window === 'undefined' || !window.matchMedia) return;
  motionQuery = window.matchMedia('(prefers-reduced-motion: reduce)');
  syncMotionPreference();
  motionQuery.addEventListener?.('change', syncMotionPreference);
});
onUnmounted(() => motionQuery?.removeEventListener?.('change', syncMotionPreference));
</script>

<template>
  <figure class="story-media">
    <div v-if="media.type === 'video' && !reducedMotion && !videoFailed" class="video-frame" :class="{pending:!videoReady&&!media.poster}" :aria-busy="!videoReady">
    <video
      ref="videoElement"
      :key="media.src"
      :aria-label="media.alt"
      @loadeddata="videoLoaded"
      @error="videoError"
      :poster="media.poster"
      autoplay
      muted
      loop
      playsinline
      preload="metadata"
    >
      <source :src="media.src" :type="media.src.toLowerCase().endsWith('.webm') ? 'video/webm' : 'video/mp4'" @error="videoError">
    </video>
    </div>
    <LoadingImage
      v-else-if="media.type==='image'||(media.type==='gif'&&!reducedMotion)||media.poster"
      :src="media.type === 'image' || (media.type === 'gif' && !reducedMotion) ? media.src : (media.poster || media.src)"
      :alt="media.alt" max-height="390px"
    />
    <div v-else class="video-frame media-fallback" role="img" :aria-label="media.alt">{{media.alt}}</div>
    <figcaption v-if="caption">{{ caption }}</figcaption>
  </figure>
</template>

<style scoped>
.story-media{margin:22px 0 8px;min-width:0}
.video-frame{position:relative;display:grid;place-items:center;width:100%;aspect-ratio:16/9;max-height:390px;overflow:hidden;border-radius:10px;background:color-mix(in srgb,currentColor 7%,transparent)}
.video-frame video{position:absolute;inset:0;width:100%;height:100%;object-fit:contain}
.video-frame.pending::before{content:'';position:absolute;inset:0;background:color-mix(in srgb,currentColor 10%,transparent);animation:video-pulse 1.8s ease-in-out infinite}
.video-frame.pending video{opacity:0}.media-fallback{padding:12px;text-align:center}
@keyframes video-pulse{0%,100%{opacity:.4}50%{opacity:1}}
@media(prefers-reduced-motion:reduce){.video-frame.pending::before{animation:none}}
.story-media figcaption{margin-top:7px;font-size:12px;color:#697484;font-style:italic}
@media(prefers-reduced-motion:reduce){.story-media video{display:none}}
</style>
