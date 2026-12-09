<script setup lang="ts">
import type { StudioTab,StudioLevel,ChapterStatus } from './content-studio';
defineProps<{metrics:{chapters:number;published:number;drafts:number};levelMetrics:{level:StudioLevel;total:number;published:number;drafts:number}[];assets:number;busy:boolean}>();
const emit=defineEmits<{navigate:[tab:StudioTab];browse:[level:StudioLevel,status?:ChapterStatus]}>();
</script>
<template>
 <section class="studio-overview">
  <div class="cms-metrics">
   <div class="panel"><small>故事章节</small><h2>{{metrics.chapters}}</h2></div>
   <div class="panel"><small>已有发布版本</small><h2>{{metrics.published}}</h2></div>
   <div class="panel"><small>最新版本待发布</small><h2>{{metrics.drafts}}</h2></div>
  </div>
  <div class="panel studio-overview-panel">
   <div class="section-title"><div><h2>故事内容进度</h2><p class="sub">按当前已支持的故事等级查看；已发布章节也可以拥有待发布的新草稿。</p></div><button class="quiet" :disabled="busy" @click="emit('navigate','edit')">章节目录</button></div>
   <div class="studio-level-grid"><article v-for="item in levelMetrics" :key="item.level" class="studio-level"><div class="section-title"><strong>{{item.level}}</strong><span class="sub">{{item.total}} 章</span></div><div class="studio-progress" role="progressbar" :aria-label="item.level+' 已发布章节'" :aria-valuenow="item.published" :aria-valuemax="Math.max(1,item.total)"><span :style="{width:(item.total?item.published/item.total*100:0)+'%'}"></span></div><p class="sub">{{item.published}} 已发布 · {{item.drafts}} 待发布</p><div class="row"><button class="quiet" :disabled="busy" @click="emit('browse',item.level)">查看章节</button><button v-if="item.drafts" class="quiet" :disabled="busy" @click="emit('browse',item.level,'draft')">处理草稿</button></div></article></div>
  </div>
  <div class="panel studio-overview-panel"><h2>内容管理</h2><div class="studio-resource-grid">
   <button class="studio-resource quiet" :disabled="busy" @click="emit('navigate','dictionary')"><strong>词汇义项</strong><span>共享词条、词性、CEFR 来源及义项审核</span></button>
   <button class="studio-resource quiet" :disabled="busy" @click="emit('navigate','edit')"><strong>阅读与故事</strong><span>章节编辑、AI 生成、预览与版本发布</span></button>
   <button class="studio-resource quiet" :disabled="busy" @click="emit('navigate','assets')"><strong>媒体素材</strong><span>{{assets}} 个已注册素材</span></button>
   <button class="studio-resource quiet" :disabled="busy" @click="emit('navigate','import')"><strong>内容导入</strong><span>JSON 故事内容包、校验与批量草稿</span></button>
   <button class="studio-resource quiet" :disabled="busy" @click="emit('navigate','quality')"><strong>质量审核</strong><span>章节结构、复现问题和义项证据</span></button>
  </div></div>
  <div class="panel studio-overview-panel"><h2>关联学习模块</h2><p class="sub">以下入口使用现有学习端功能，独立管理界面将在后续扩展。</p><div class="studio-resource-grid">
   <RouterLink class="studio-resource" :to="{name:'banks'}"><strong>目标词库</strong><span>查看和维护现有目标词库</span></RouterLink>
   <RouterLink class="studio-resource" :to="{name:'words'}"><strong>个人词汇与建卡</strong><span>进入当前词汇学习和建卡工具</span></RouterLink>
   <RouterLink class="studio-resource" :to="{name:'breadth'}"><strong>万词速览</strong><span>进入词汇广度训练</span></RouterLink>
   <RouterLink class="studio-resource" :to="{name:'practice'}"><strong>练习中心</strong><span>查看现有训练模块</span></RouterLink>
   <RouterLink class="studio-resource" :to="{name:'chat'}"><strong>英语对话</strong><span>进入模型对话与目标词复现</span></RouterLink>
  </div></div>
 </section>

</template>
<style scoped>
.cms-metrics{display:grid;grid-template-columns:repeat(3,minmax(0,1fr));gap:12px}.cms-metrics h2{font-size:25px;margin:6px 0 0}
.studio-overview .cms-metrics .panel{min-width:0}
.studio-overview-panel h2{margin-top:0}.studio-resource-grid,.studio-level-grid{display:grid;grid-template-columns:repeat(auto-fit,minmax(190px,1fr));gap:10px;margin-top:12px}
.studio-resource,.studio-resource.quiet{display:grid;gap:6px;align-content:start;text-align:left;white-space:normal;text-decoration:none;padding:13px;border:1px solid #e5e8ef;border-radius:9px;background:transparent;color:inherit;min-width:0;line-height:1.5}.studio-resource:hover,.studio-resource:focus-visible{border-color:#5268d8;background:#eef0ff}.studio-resource span{font-size:12px;font-weight:400;color:#64748b}
.studio-level{border:1px solid #e5e8ef;border-radius:9px;padding:12px;min-width:0}.studio-progress{height:6px;background:#e5e8ef;border-radius:6px;overflow:hidden;margin:10px 0}.studio-progress span{display:block;height:100%;background:#5268d8}.studio-level .row{gap:5px}.studio-level button{font-size:12px}

.studio-overview .panel{margin-bottom:12px}
@media(max-width:500px){.studio-resource-grid,.studio-level-grid{grid-template-columns:1fr}.cms-metrics{gap:5px}.cms-metrics .panel{padding:10px}.cms-metrics small{font-size:10px}}
</style>
