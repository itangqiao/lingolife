<script setup lang="ts">
import type { Mastery } from '../../features/vocabulary/vocabulary-state';
const props=defineProps<{word:string;modelValue:Mastery;disabled?:boolean}>();
const emit=defineEmits<{'update:modelValue':[value:Mastery]}>();
const levels:Mastery[]=['NEW','PASSIVE','LEARNING','ACTIVE'];
const names=['0 星 · 生词','1 星 · 认识','2 星 · 正在运用','3 星 · 主动使用'];
function actionLabel(level:Mastery,i:number){return props.modelValue===level?'清除星级（0 星 · 生词）':'设为'+names[i]}
function select(level:Mastery){emit('update:modelValue',props.modelValue===level?'NEW':level)}
</script>
<template>
  <div class="mastery-rating" role="group" :aria-label="word+' 掌握程度'">
    <button v-for="(level,index) in levels.slice(1)" :key="level" type="button" :disabled="disabled" :aria-label="word+' '+actionLabel(level,index+1)" :title="actionLabel(level,index+1)" :aria-pressed="modelValue===level" :class="{filled:index+1<=levels.indexOf(props.modelValue)}" @click="select(level)">{{index+1<=levels.indexOf(props.modelValue)?'★':'☆'}}</button>
  </div>
</template>
<style scoped>
.mastery-rating{display:inline-flex;align-items:center;gap:2px;white-space:nowrap}
.mastery-rating button{background:transparent;color:#7c8797;border:1px solid transparent;border-radius:5px;padding:2px;width:27px;height:30px;line-height:1;font-size:17px;flex:none}
.mastery-rating button.filled{color:#a86c16}
.mastery-rating button[aria-pressed="true"]{border-color:#b6c1e8;background:#edf0ff;color:#344dbb}
.mastery-rating button.filled[aria-pressed="true"]{color:#a86c16}
.mastery-rating button:hover:not(:disabled){background:#eef0f8}
</style>
