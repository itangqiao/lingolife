<script setup lang="ts">
import { onMounted, ref } from 'vue';
import { api } from '../vocabulary/vocabulary-state';
import { discoverExercises, type ExerciseRef, type ResumeItem } from './exercise-resume';

defineEmits<{ resume: [entry: ExerciseRef] }>();
const items = ref<ResumeItem[]>([]);
const warnings = ref<string[]>([]);
const checking = ref(false);
async function check() {
  if (checking.value) return;
  checking.value = true;
  try {
    const found = await discoverExercises(localStorage, () => api('/studio-exercises'),
      id => api('/studio-exercises/' + encodeURIComponent(id)));
    items.value = found.items;
    warnings.value = found.warnings;
  } catch {
    items.value = [];
    warnings.value = ['无法读取本机草稿或核对题库，请稍后重试。'];
  } finally {
    checking.value = false;
  }
}
onMounted(check);
</script>

<template>
  <section v-if="items.length || warnings.length" class="panel resume" aria-label="本机未完成">
    <div class="row">
      <h2>本机未完成 · 自制专项练习</h2>
      <button type="button" class="quiet" :disabled="checking" @click="check">{{ checking ? '正在核对…' : '刷新' }}</button>
    </div>
    <div v-for="item in items" :key="item.id" class="row">
      <strong>{{ item.title }}</strong>
      <span class="sub">{{ item.level }} · V{{ item.version }} · 已答 {{ item.answered }}/{{ item.total }}</span>
      <button type="button" :disabled="checking" @click="$emit('resume', item)">
        {{ item.locked ? '查看待重试答案' : '继续作答' }}
      </button>
    </div>
    <p v-for="warning in warnings" :key="warning" class="sub" role="status">{{ warning }}</p>
  </section>
</template>

<style scoped>
.resume { margin-bottom: 16px; }
.resume .row { flex-wrap: wrap; gap: 10px; padding: 6px 0; }
.resume strong { overflow-wrap: anywhere; }
.resume button { margin-left: auto; }
.resume h2 { margin: 0; font-size: 18px; }
</style>
