<script setup lang="ts">
import { PopoverRoot, PopoverTrigger, PopoverPortal, PopoverContent } from 'reka-ui';
import { ref } from 'vue';
defineProps<{ text: string; label?: string }>();
const open=ref(false);
</script>
<template>
 <PopoverRoot v-model:open="open">
  <PopoverTrigger class="progress-hint-trigger" :aria-label="label||'查看说明'" :title="open?undefined:text" type="button">
   <svg viewBox="0 0 20 20" width="18" height="18" fill="none" stroke="currentColor" stroke-width="1.6" aria-hidden="true"><circle cx="10" cy="10" r="8"/><path d="M10 9v5" stroke-linecap="round"/><circle cx="10" cy="6" r=".7" fill="currentColor" stroke="none"/></svg>
  </PopoverTrigger>
  <PopoverPortal>
   <PopoverContent class="progress-hint-layer" :side-offset="8" :collision-padding="16" :aria-label="label||'说明'"><div class="progress-hint-content">{{text}}</div></PopoverContent>
  </PopoverPortal>
 </PopoverRoot>
</template>
<style scoped>
.progress-hint-trigger{display:inline-grid;place-items:center;vertical-align:middle;width:28px;height:28px;padding:0;border:0;border-radius:6px;background:transparent;color:#64748b;flex:none}
.progress-hint-trigger:hover,.progress-hint-trigger[data-state=open]{background:#eef1f6;color:#344dbb}
:global(.progress-hint-layer){z-index:1000;outline:none}
.progress-hint-content{width:max-content;max-width:min(360px,calc(100vw - 32px));padding:14px 16px;border:1px solid #e3e7ee;border-radius:12px;background:#fff;color:#334155;box-shadow:0 8px 30px #15223c24;white-space:pre-wrap;overflow-wrap:anywhere;line-height:1.65;font-size:15px}
</style>
