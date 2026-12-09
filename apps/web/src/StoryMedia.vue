<script setup lang="ts">
import { onMounted, onUnmounted, ref } from 'vue';
import type { StoryMediaContent } from './story-media';

defineProps<{ media: StoryMediaContent; caption?: string }>();

const reducedMotion = ref(false);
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
    <video
      v-if="media.type === 'video' && !reducedMotion"
      :aria-label="media.alt"
      :poster="media.poster"
      autoplay
      muted
      loop
      playsinline
      preload="metadata"
    >
      <source :src="media.src" :type="media.src.toLowerCase().endsWith('.webm') ? 'video/webm' : 'video/mp4'">
    </video>
    <img
      v-else
      :src="media.type === 'image' || (media.type === 'gif' && !reducedMotion) ? media.src : (media.poster || media.src)"
      :alt="media.alt"
      loading="lazy"
      decoding="async"
    >
    <figcaption v-if="caption">{{ caption }}</figcaption>
  </figure>
</template>

<style scoped>
.story-media{margin:22px 0 8px;min-width:0}
.story-media img,.story-media video{display:block;width:100%;max-height:390px;height:auto;object-fit:contain;border-radius:10px;background:#eee8dc}
.story-media figcaption{margin-top:7px;font-size:12px;color:#697484;font-style:italic}
@media(prefers-reduced-motion:reduce){.story-media video{display:none}}
</style>
