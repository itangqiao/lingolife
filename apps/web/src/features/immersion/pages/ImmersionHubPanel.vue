<script setup lang="ts">
import { RouterLink } from 'vue-router';
import { storyLocation } from '../../../routes/route-state';
const groups=[
 {title:'故事与阅读',items:[
  {title:'英语人生工作台',description:'主线故事、开放世界、角色互动、听力与成长任务',to:storyLocation()},
  {title:'阅读中心',description:'分级读物、阅读器、词汇辅助与信息获取训练',to:{name:'reading'}},
 ]},
 {title:'对话与情境',items:[
  {title:'英语对话',description:'围绕真实话题持续交流，保存会话并复盘表达',to:{name:'chat'}},
  {title:'情境应对',description:'日常、旅行、社交与职场场景中的阅读、听力和回应',to:{name:'events'}},
 ]},
 {title:'挑战与探索',items:[
  {title:'闯关挑战',description:'词汇、语法、逻辑推理与方位表达等专项体验',to:{name:'spatial'}},
  {title:'灰港夜话 · 实验',description:'分支叙事与角色选择；实验内容独立保存',to:{name:'explore'}},
 ]},
];
</script>
<template>
<main class="immersion-page">
 <header><h1>沉浸学习</h1><p>在故事、对话与真实情境中使用英语。</p></header>
 <section v-for="group in groups" :key="group.title" class="immersion-group">
  <h2>{{group.title}}</h2>
  <nav class="immersion-links" :aria-label="group.title">
   <RouterLink v-for="item in group.items" :key="item.title" :to="item.to" class="immersion-link">
    <span class="immersion-copy"><strong>{{item.title}}</strong><span>{{item.description}}</span></span>
    <span class="immersion-arrow" aria-hidden="true">→</span>
   </RouterLink>
  </nav>
 </section>
 <details class="immersion-legacy">
  <summary>历史体验 · 保留旧版进度</summary>
  <RouterLink :to="{name:'life'}" class="immersion-link legacy-link">
   <span class="immersion-copy"><strong>经典人生模拟</strong><span>旧版五章人物关系剧情，原有进度继续保留；完整生活世界请使用英语人生工作台。</span></span>
   <span class="immersion-arrow" aria-hidden="true">→</span>
  </RouterLink>
 </details>
</main>
</template>
<style scoped>
.immersion-page{align-self:flex-start;display:grid;gap:22px;min-width:0}
.immersion-page>header h1{margin:0}.immersion-page>header p{margin:7px 0 0;color:#59677a}
.immersion-group{display:grid;gap:8px}.immersion-group h2{font-size:16px;margin:0;font-weight:650}
.immersion-links{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));border-top:1px solid #e3e7ee}
.immersion-link{display:flex;align-items:center;justify-content:space-between;gap:14px;min-width:0;padding:15px 12px;border-bottom:1px solid #e3e7ee;color:inherit;text-decoration:none;border-radius:7px}
.immersion-link:nth-child(odd){border-right:1px solid #e3e7ee}
.immersion-link:hover{background:#f7f8fc}.immersion-link:focus-visible{outline:2px solid #5268d8;outline-offset:2px}
.immersion-copy{display:grid;gap:4px;min-width:0}.immersion-copy strong{font-size:15px}.immersion-copy span{font-size:13px;color:#59677a;line-height:1.5}
.immersion-arrow{flex:none;color:#5268d8;font-size:18px}
.immersion-legacy{border-top:1px solid #e3e7ee;padding-top:14px}.immersion-legacy summary{cursor:pointer;font-weight:600;color:#59677a}
.legacy-link{margin-top:8px;border:1px solid #e3e7ee;border-radius:8px}
@media(max-width:600px){.immersion-page{gap:18px}.immersion-links{grid-template-columns:1fr}.immersion-link:nth-child(odd){border-right:0}.immersion-link{padding:13px 8px}}
</style>
