<script setup lang="ts">
import {computed} from 'vue';
import {studioPageState} from '../model/studio-pagination';
const props=defineProps<{page:number;pages:number;total:number;disabled?:boolean}>();
const emit=defineEmits<{change:[page:number]}>();
const state=computed(()=>studioPageState(props.page,props.pages,props.total));
function go(page:number){if(!props.disabled&&page>=1&&page!==props.page)emit('change',Math.min(page,state.value.pages))}
</script>
<template>
<nav class="studio-pagination" aria-label="结果分页">
 <span class="studio-page-count" aria-live="polite">{{state.total.toLocaleString()}} 条 · 第 {{state.page}} / {{state.pages}} 页</span>
 <div class="studio-page-controls">
  <button type="button" class="quiet" :disabled="disabled||!state.canPrev" @click="go(state.page-1)">上一页</button>
  <button type="button" class="quiet" :disabled="disabled||!state.canNext" @click="go(state.page+1)">下一页</button>
 </div>
</nav>
</template>
<style scoped>
.studio-pagination{display:flex;align-items:center;justify-content:space-between;flex-wrap:wrap;gap:8px;padding:12px 0 0;margin-top:8px;border-top:1px solid #e5e8ef}.studio-page-count{font-size:12px;color:#59677a;font-variant-numeric:tabular-nums}.studio-page-controls{display:flex;gap:6px;flex-wrap:wrap}.studio-page-controls button{font-size:12px;padding:7px 10px;white-space:nowrap}@media(max-width:420px){.studio-pagination{align-items:flex-start;flex-direction:column}}
</style>
