<script setup lang="ts">
withDefaults(defineProps<{
  layout?:'dashboard'|'list'|'reader'|'word'|'chat'|'cards'|'lines'|'chart';
  rows?:number;
  page?:boolean;
  label?:string;
}>(),{layout:'lines',rows:4,page:false,label:'正在加载页面'});
</script>

<template>
  <div class="loading-skeleton" :class="['layout-'+layout,{'page-skeleton':page}]" role="status" :aria-label="label">
    <span class="skeleton-sr-only">{{label}}</span>
    <div aria-hidden="true" class="skeleton-content">
      <div v-if="page" class="skeleton-header"><span class="bone title"></span><span class="bone subtitle"></span></div>
      <template v-if="layout==='dashboard'">
        <div class="skeleton-grid"><div v-for="i in 3" :key="i" class="skeleton-card"><span class="bone short"></span><span class="bone number"></span><span class="bone line"></span></div></div>
        <div class="skeleton-card"><span class="bone title"></span><div class="chart"><span v-for="(h,i) in [42,65,51,80,61,90,72,96]" :key="i" class="bone" :style="{height:h+'%'}"></span></div></div>
      </template>
      <div v-else-if="layout==='chart'" class="chart"><span v-for="(h,i) in [42,65,51,80,61,90,72]" :key="i" class="bone" :style="{height:h+'%'}"></span></div>
      <template v-else-if="layout==='list'">
        <div v-if="page" class="skeleton-toolbar"><span class="bone search"></span><span class="bone button"></span></div>
        <div v-for="i in rows" :key="i" class="skeleton-row"><span class="bone checkbox"></span><span class="bone"></span><span class="bone"></span><span class="bone"></span></div>
      </template>
      <template v-else-if="layout==='reader'">
        <div class="skeleton-card"><span class="bone cover"></span><span class="bone title"></span><span v-for="i in rows+2" :key="i" class="bone line" :style="{width:i%3===0?'66%':'100%'}"></span></div>
      </template>
      <template v-else-if="layout==='word'">
        <div class="skeleton-card word-card"><span class="bone title"></span><span class="bone short"></span><span class="bone line"></span><span class="bone line"></span><div class="skeleton-grid"><span v-for="i in 3" :key="i" class="bone button"></span></div></div>
      </template>
      <template v-else-if="layout==='chat'">
        <div v-for="i in rows" :key="i" class="skeleton-bubble"><span class="bone line"></span><span class="bone short"></span></div>
      </template>
      <div v-else-if="layout==='cards'" class="skeleton-grid"><div v-for="i in rows" :key="i" class="skeleton-card"><span class="bone cover"></span><span class="bone title"></span><span class="bone line"></span></div></div>
      <template v-else><span v-for="i in rows" :key="i" class="bone line" :style="{width:i===rows?'62%':'100%'}"></span></template>
    </div>
  </div>
</template>

<style scoped>
.loading-skeleton{--bone-color:color-mix(in srgb,currentColor 10%,transparent);width:100%;min-width:0;cursor:progress}
.skeleton-content,.skeleton-card,.skeleton-header,.skeleton-bubble{display:grid;gap:12px;min-width:0}
.page-skeleton{padding-block:8px}
.skeleton-header{margin-bottom:12px}
.bone{display:block;min-width:0;height:14px;border-radius:6px;background:var(--bone-color);animation:skeleton-pulse 1.8s ease-in-out 160ms infinite}
.title{width:min(42%,220px);height:26px}.subtitle{width:min(65%,340px)}.short{width:45%}.line{width:100%}.number{width:50%;height:34px}.button{height:38px}.cover{height:clamp(100px,20vw,180px)}
.skeleton-grid{display:grid;grid-template-columns:repeat(3,minmax(0,1fr));gap:12px}
.skeleton-card{padding:20px;border:1px solid var(--bone-color);border-radius:12px}
.skeleton-toolbar{display:grid;grid-template-columns:minmax(0,1fr) 100px;gap:12px}.search{height:38px}
.skeleton-row{display:grid;grid-template-columns:18px minmax(0,1.2fr) minmax(0,2fr) minmax(0,.7fr);gap:16px;align-items:center;min-height:60px;padding:12px 4px;border-bottom:1px solid var(--bone-color)}.checkbox{height:18px;width:18px}
.chart{display:flex;gap:4%;height:130px;align-items:flex-end}.chart .bone{flex:1}
.word-card{padding-block:36px}.word-card>.title{height:42px}
.skeleton-bubble{width:75%;padding:16px;border-radius:12px;background:var(--bone-color)}.skeleton-bubble:nth-child(even){justify-self:end;width:55%}
@keyframes skeleton-pulse{0%,100%{opacity:.65}50%{opacity:1}}
@media(prefers-reduced-motion:reduce){.bone{animation:none}}
@media(max-width:600px){.skeleton-grid{grid-template-columns:repeat(2,minmax(0,1fr))}.skeleton-row{grid-template-columns:16px minmax(0,1fr) minmax(0,1.4fr);gap:8px}.skeleton-row>.bone:last-child{display:none}.skeleton-card{padding:14px}}
.skeleton-sr-only{position:absolute;width:1px;height:1px;overflow:hidden;clip:rect(0,0,0,0);white-space:nowrap;margin:-1px;padding:0;border:0}</style>
