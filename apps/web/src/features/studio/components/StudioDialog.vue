<script setup lang="ts">
import {onMounted,onBeforeUnmount,ref} from 'vue';
const props=defineProps<{title:string;titleId:string;busy:boolean;size?:'wide'}>();
const emit=defineEmits<{dismiss:[]}>();
const dialog=ref<HTMLDialogElement|null>(null);
const dismiss=()=>{if(!props.busy)emit('dismiss')};
onMounted(()=>{dialog.value?.showModal()});
onBeforeUnmount(()=>{dialog.value?.close()});
</script>
<template>
 <dialog ref="dialog" class="studio-dialog" :class="{'studio-dialog-wide':size==='wide'}" :aria-labelledby="titleId" @cancel.prevent="dismiss">
  <header class="studio-dialog-heading"><h3 :id="titleId">{{title}}</h3><button type="button" class="quiet studio-dialog-close" aria-label="关闭弹窗" :disabled="busy" autofocus @click="dismiss">×</button></header>
  <div class="studio-dialog-body"><slot/></div>
  <footer v-if="$slots.actions" class="studio-dialog-footer"><slot name="actions"/></footer>
 </dialog>
</template>
<style scoped>
.studio-dialog{position:fixed;inset:0;margin:auto;width:min(480px,calc(100vw - 32px));max-height:calc(100dvh - 32px);box-sizing:border-box;padding:0;border:1px solid #dfe3e8;border-radius:8px;background:#fff;color:#202734;box-shadow:0 12px 44px #15213824;overflow:auto}
.studio-dialog::backdrop{background:#18203340}.studio-dialog-heading{display:flex;justify-content:space-between;align-items:center;padding:12px 16px;border-bottom:1px solid #e2e5e9;gap:12px}.studio-dialog-heading h3{margin:0;font-size:16px;font-weight:600}.studio-dialog-close{padding:2px 8px;min-height:28px;font-size:20px;line-height:1}.studio-dialog-body{padding:12px 16px;min-width:0}.studio-dialog-footer{display:flex;justify-content:flex-end;align-items:center;gap:8px;padding:12px 16px;border-top:1px solid #e2e5e9;flex-wrap:wrap}.studio-dialog-footer :slotted(button){min-height:32px;font-size:13px;padding:6px 12px;border-radius:5px}
.studio-dialog-wide{width:min(1120px,calc(100vw - 32px));max-height:calc(100dvh - 32px);overflow:hidden}.studio-dialog-wide[open]{display:flex;flex-direction:column}.studio-dialog-wide .studio-dialog-heading,.studio-dialog-wide .studio-dialog-footer{flex:none}.studio-dialog-wide .studio-dialog-body{min-height:0;overflow:auto;overscroll-behavior:contain}.studio-dialog-wide .studio-dialog-heading{background:inherit}.studio-dialog-wide .studio-dialog-body :deep(.lab-editor){max-width:900px;margin:0 auto}@media(max-width:600px){.studio-dialog-wide{width:100vw;max-width:100vw;height:100dvh;max-height:100dvh;border-radius:0;border:0}.studio-dialog-wide .studio-dialog-body{padding:12px}.studio-dialog-wide .studio-dialog-heading{padding:10px 12px}}
</style>
