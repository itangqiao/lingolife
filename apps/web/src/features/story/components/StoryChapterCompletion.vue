<script setup lang="ts">
import { ref } from 'vue';

defineProps<{
  saved: { effect: string } | null;
  missingRequirements: ReadonlyArray<{ stage: string; label: string; control: string }>;
  completionError: string;
  directoryRefresh: 'ready' | 'loading' | 'failed';
  hasNextChapter: boolean;
  busy: boolean;
  actionBusy: boolean;
}>();

const emit = defineEmits<{
  focusStage: [stage: string, control?: string];
  submit: [];
  retryDirectory: [];
  nextChapter: [];
  back: [];
}>();
const completionHeading = ref<HTMLElement | null>(null);
function focusIfLost() {
  if (document.activeElement === document.body) completionHeading.value?.focus({ preventScroll: true });
}
defineExpose({ focusIfLost });
</script>

<template>
 <div class="chapter-completion" aria-labelledby="story-completion-heading">
  <h3 id="story-completion-heading" ref="completionHeading" tabindex="-1">{{saved?'本章已保存':'提交本章'}}</h3>
  <template v-if="!saved">
   <div v-if="missingRequirements.length">
    <p class="sub">还差 {{missingRequirements.length}} 项。点击可直接补上：</p>
    <div class="row" role="group" aria-label="未完成项目">
     <button v-for="item in missingRequirements" :key="item.stage" type="button" class="quiet" :disabled="busy" @click="emit('focusStage',item.stage,item.control)">{{item.label}}</button>
    </div>
   </div>
   <p v-if="completionError" role="alert" class="notice error">保存未确认：{{completionError}}</p>
   <button type="button" :disabled="busy||missingRequirements.length>0" @click="emit('submit')">{{actionBusy?'正在保存…':'完成本章并保存选择 →'}}</button>
  </template>
  <template v-else>
   <p v-if="saved.effect" role="status">{{saved.effect}}</p>
   <p v-if="directoryRefresh==='loading'" role="status" class="sub">正在刷新目录…</p>
   <p v-else-if="directoryRefresh==='failed'" role="status" class="sub">目录暂时无法刷新。答案已保存，无需再次提交。</p>
   <div class="row">
    <button type="button" class="quiet" :disabled="busy" @click="emit('focusStage','story-understanding')">看理解题解析</button>
    <button v-if="directoryRefresh==='failed'" type="button" :disabled="busy" @click="emit('retryDirectory')">重试刷新目录</button>
    <button v-if="directoryRefresh==='ready'&&hasNextChapter" type="button" :disabled="busy" @click="emit('nextChapter')">继续下一章 →</button>
    <button v-else class="quiet" type="button" :disabled="busy" @click="emit('back')">返回目录</button>
   </div>
  </template>
 </div>
</template>

<style scoped>
.chapter-completion{display:grid;justify-items:start;gap:10px;margin-top:16px;padding-top:16px;border-top:1px solid #e5e8ef}.chapter-completion h3,.chapter-completion p{margin:0}.chapter-completion .row{gap:8px;flex-wrap:wrap}.chapter-completion .sub + .row{margin-top:8px}.chapter-completion h3:focus{outline:2px solid #8593ef;outline-offset:3px}
</style>
