<script setup lang="ts">
import type { VocabularyTag } from '../model/vocabulary-tags';
defineProps<{tags?:VocabularyTag[]}>();
</script>
<template><div v-if="tags?.length" class="vocabulary-tags" aria-label="词汇收录标签"><span v-for="tag in tags" :key="tag.key" :class="['vocabulary-tag',tag.kind]" :title="tag.detail">{{tag.label}}</span></div></template>
<style scoped>.vocabulary-tags{display:flex;flex-wrap:wrap;gap:4px;margin:5px 0;min-width:0}.vocabulary-tag{display:inline-block;max-width:100%;overflow-wrap:anywhere;border:1px solid #d7dce5;border-radius:5px;padding:2px 5px;font-size:11px;line-height:1.4;color:#43536b;background:#f5f7fa}.vocabulary-tag.exam{background:#e9efff;color:#334b99;border-color:#c8d4f8;font-weight:600}.vocabulary-tag.group{background:#eef3ed;color:#456347;border-color:#d6e3d3}</style>
