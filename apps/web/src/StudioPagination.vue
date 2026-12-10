<script setup lang="ts">
const props=defineProps<{modelValue:number;pages:number;total:number;disabled?:boolean}>();
const emit=defineEmits<{'update:modelValue':[page:number]}>();
function move(delta:number){const next=props.modelValue+delta;if(!props.disabled&&next>=1&&next<=props.pages)emit('update:modelValue',next)}
</script>
<template>
<nav class="studio-pagination" aria-label="列表分页"><span class="sub" aria-live="polite">共 {{total}} 项 · {{modelValue}} / {{pages}} 页</span><div class="studio-pagination-actions"><button type="button" class="quiet" :disabled="disabled||modelValue<=1" @click="move(-1)">上一页</button><button type="button" class="quiet" :disabled="disabled||modelValue>=pages" @click="move(1)">下一页</button></div></nav>
</template>
