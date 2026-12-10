<script setup lang="ts">
import {ref,watch} from 'vue';
const props=withDefaults(defineProps<{src:string;alt:string;ratio?:string;fit?:'cover'|'contain';maxHeight?:string;loading?:'lazy'|'eager'}>(),{ratio:'16 / 9',fit:'contain',maxHeight:'420px',loading:'lazy'});
const emit=defineEmits<{error:[]}>();
const state=ref<'pending'|'ready'|'failed'>('pending');
const imageElement=ref<HTMLImageElement|null>(null);
watch(()=>props.src,()=>{state.value='pending'},{flush:'sync'});
function loaded(event:Event){
  if(event.target===imageElement.value)state.value='ready';
}
function failed(event:Event){
  if(event.target!==imageElement.value)return;
  state.value='failed';emit('error');
}
</script>
<template>
 <span class="loading-image" :class="state" :style="{aspectRatio:ratio,maxHeight}" :aria-busy="state==='pending'">
  <img v-if="state!=='failed'" ref="imageElement" :key="src" :src="src" :alt="alt" :loading="loading" decoding="async" :style="{objectFit:fit}" @load="loaded" @error="failed">
  <span v-else class="image-fallback" :role="alt?'img':undefined" :aria-label="alt||undefined"><slot name="fallback">图片暂不可用<template v-if="alt"> · {{alt}}</template></slot></span>
 </span>
</template>
<style scoped>
.loading-image{position:relative;display:grid;place-items:center;width:100%;min-width:0;overflow:hidden;border-radius:8px;background:color-mix(in srgb,currentColor 6%,transparent)}
.loading-image.pending::before{content:'';position:absolute;inset:0;background:color-mix(in srgb,currentColor 7%,transparent);animation:image-pulse 1.8s ease-in-out infinite}
.loading-image img{position:absolute;inset:0;width:100%;height:100%;max-width:none;max-height:none;margin:0;display:block}
.loading-image.pending img{opacity:0}
.image-fallback{padding:12px;font-size:13px;overflow-wrap:anywhere;text-align:center;z-index:1}
@keyframes image-pulse{0%,100%{opacity:.45}50%{opacity:1}}
@media(prefers-reduced-motion:reduce){.loading-image.pending::before{animation:none}}
</style>
