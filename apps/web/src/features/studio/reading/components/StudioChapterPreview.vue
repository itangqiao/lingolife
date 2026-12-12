<script setup lang="ts">
import StoryMedia from '../../../story/components/StoryMedia.vue';
import StoryIllustration from '../../../story/components/StoryIllustration.vue';
import type {StoryMediaContent} from '../../../story/model/story-media';
defineProps<{chapter:{title:string;zh:string;scenes:{art:string;caption:string;paragraphs:string[];media?:StoryMediaContent}[];question:string;options:string[];correct:number;prompt:string;reference:string};assets:{key:string;locator:string}[];dirty:boolean;compact?:boolean}>();
</script>
<template>
<section class="panel chapter-preview" :class="{compact}">
 <div class="section-title"><strong>{{compact?'实时阅读预览':'阅读预览'}}</strong><small class="sub">{{dirty?'当前未保存草稿':'当前版本'}}</small></div>
 <h2>{{chapter.title||'未命名章节'}}</h2><p class="sub">{{chapter.zh}}</p>
 <div v-for="(s,i) in chapter.scenes" :key="i" class="preview-scene"><StoryMedia v-if="s.media?.src" :media="s.media" :caption="s.caption"/><StoryIllustration v-else :art="assets.find(a=>a.key===s.art)?.locator||s.art" :caption="s.caption"/><p v-for="(p,j) in s.paragraphs" :key="j" lang="en">{{p}}</p></div>
 <template v-if="!compact"><h3>理解题</h3><p>{{chapter.question}}</p><p v-for="(o,i) in chapter.options" :key="i">{{i===chapter.correct?'✓ ':''}}{{o}}</p><h3>表达任务</h3><p>{{chapter.prompt}}</p><h3>参考表达</h3><p>{{chapter.reference}}</p></template>
</section>
</template>
<style scoped>
.chapter-preview{min-width:0;overflow-wrap:anywhere}.chapter-preview p[lang=en]{font-family:Georgia,serif;font-size:19px;line-height:1.85}.chapter-preview.compact p[lang=en]{font-size:16px;line-height:1.75}.chapter-preview.compact :deep(.story-media),.chapter-preview.compact :deep(.story-illustration){margin:10px 0}.preview-scene{margin-bottom:14px}.chapter-preview .section-title{border-bottom:1px solid #e5e8ef;padding-bottom:8px}
</style>
