<script setup lang="ts">
import {computed,ref,watch} from 'vue';
import {safeIllustrationPath,type ReadingIllustration} from './studio-reading-illustrations';
const props=defineProps<{image:ReadingIllustration}>();
const failed=ref(false);
watch(()=>props.image.src,()=>{failed.value=false});
const safe=computed(()=>safeIllustrationPath(props.image.src));
</script>
<template>
<figure class="reading-illustration"><img v-if="safe&&!failed" :src="image.src" :alt="image.alt" loading="lazy" decoding="async" @error="failed=true"><div v-else class="illustration-fallback" role="img" :aria-label="image.alt">图片暂不可用 · {{image.alt}}</div><figcaption v-if="image.caption">{{image.caption}}</figcaption></figure>
</template>
<style scoped>.reading-illustration{margin:20px 0;white-space:normal;line-height:1.5}.reading-illustration img{display:block;width:auto;max-width:100%;max-height:420px;margin:auto;border-radius:8px;object-fit:contain}.reading-illustration figcaption{font-size:13px;opacity:.8;text-align:center;margin-top:8px}.illustration-fallback{border:1px solid #9994;padding:12px;border-radius:8px;text-align:center;font-size:14px;overflow-wrap:anywhere}</style>
