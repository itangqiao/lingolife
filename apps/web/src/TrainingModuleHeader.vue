<script setup lang="ts">
withDefaults(defineProps<{
 eyebrow:string;
 title:string;
 description:string;
 level:string;
 stage:number;
 totalStages?:number;
}>(),{totalStages:4});
</script>

<template>
<header class="training-module-header">
 <div class="training-module-heading">
  <p class="training-module-eyebrow">{{eyebrow}} · {{level}}</p>
  <h2>{{title}}</h2>
  <p class="training-module-description">{{description}}</p>
 </div>
 <div class="training-module-actions">
  <span class="training-stage-marker">训练模块 {{String(stage).padStart(2,'0')}} / {{String(totalStages).padStart(2,'0')}}</span>
  <slot name="actions"/>
 </div>
</header>
</template>

<style scoped>
.training-module-header{display:flex;align-items:flex-start;justify-content:space-between;gap:16px;padding-bottom:16px;border-bottom:1px solid #edf0f3;margin-bottom:2px}.training-module-heading{min-width:0}.training-module-eyebrow{margin:0 0 6px;color:#5268b9;font-size:11px;font-weight:700;letter-spacing:.1em}.training-module-heading h2{margin:0;font-size:23px;line-height:1.25;letter-spacing:-.02em}.training-module-description{margin:7px 0 0;color:#59677a;font-size:13px;line-height:1.6;max-width:68ch}.training-module-actions{display:flex;align-items:center;gap:10px;flex-shrink:0}.training-stage-marker{display:inline-flex;align-items:center;min-height:30px;padding:5px 9px;border-radius:7px;background:#f1f3f8;color:#59677a;font-size:11px;white-space:nowrap}
@media(max-width:650px){.training-module-header{flex-direction:column;align-items:stretch}.training-module-actions{justify-content:space-between}.training-module-heading h2{font-size:21px}}
</style>
