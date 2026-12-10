<script setup lang="ts">
import { studioManagementLinks, type StudioTab, type StudioLevel, type ChapterStatus, type StudioDraftTask } from './content-studio';
defineProps<{metrics:{chapters:number;published:number;drafts:number};levelMetrics:{level:StudioLevel;total:number;published:number;drafts:number}[];assets:number;busy:boolean;draftTasks:StudioDraftTask[]}>();
const emit=defineEmits<{navigate:[tab:StudioTab];browse:[level:StudioLevel,status?:ChapterStatus];openChapter:[id:string]}>();
</script>
<template>
 <section class="studio-overview">
  <div class="cms-metrics">
   <div class="panel"><small>故事章节</small><h2>{{metrics.chapters}}</h2></div>
   <div class="panel"><small>已有发布版本</small><h2>{{metrics.published}}</h2></div>
   <div class="panel"><small>最新版本待发布</small><h2>{{metrics.drafts}}</h2></div>
  </div>
  <section class="panel studio-overview-panel studio-queue" aria-label="待发布草稿">
   <div class="section-title"><div><h2>待处理草稿</h2><p class="sub">按最近草稿创建时间排列，最多展示 5 项。</p></div><strong>{{metrics.drafts}} 项</strong></div>
   <p v-if="!draftTasks.length" class="sub">当前没有待发布的章节草稿。</p>
   <button v-for="task in draftTasks" :key="task.id" type="button" class="quiet studio-task" :disabled="busy" @click="emit('openChapter',task.id)">
    <span class="studio-task-text"><strong>{{task.title||task.id}}</strong><span class="sub">{{task.level}} · {{task.id}} · V{{task.version}} · {{task.zh}}</span></span>
    <span class="studio-task-action">编辑草稿 ›</span>
   </button>
  </section>
  <div class="panel studio-overview-panel">
   <div class="section-title"><div><h2>故事内容进度</h2><p class="sub">按当前已支持的故事等级查看；已发布章节也可以拥有待发布的新草稿。</p></div><button class="quiet" :disabled="busy" @click="emit('navigate','edit')">章节目录</button></div>
   <div class="studio-level-grid"><article v-for="item in levelMetrics" :key="item.level" class="studio-level"><div class="section-title"><strong>{{item.level}}</strong><span class="sub">{{item.total}} 章</span></div><div class="studio-progress" role="progressbar" :aria-label="item.level+' 已发布章节'" :aria-valuenow="item.published" :aria-valuemax="Math.max(1,item.total)"><span :style="{width:(item.total?item.published/item.total*100:0)+'%'}"></span></div><p class="sub">{{item.published}} 已发布 · {{item.drafts}} 待发布</p><div class="row"><button class="quiet" :disabled="busy" @click="emit('browse',item.level)">查看章节</button><button v-if="item.drafts" class="quiet" :disabled="busy" @click="emit('browse',item.level,'draft')">处理草稿</button></div></article></div>
  </div>
  <div class="panel studio-overview-panel"><h2>内容管理</h2><div class="studio-resource-grid">
   <button class="studio-resource quiet" :disabled="busy" @click="emit('navigate','banks')"><strong>目标词库</strong><span>词库资产与字段完整性检查</span></button>
   <button class="studio-resource quiet" :disabled="busy" @click="emit('navigate','dictionary')"><strong>词汇义项</strong><span>共享词条、词性、CEFR 来源及义项审核</span></button>
   <button class="studio-resource quiet" :disabled="busy" @click="emit('navigate','edit')"><strong>阅读与故事</strong><span>章节编辑、AI 生成、预览与版本发布</span></button>
   <button class="studio-resource quiet" :disabled="busy" @click="emit('navigate','training')"><strong>训练内容</strong><span>固定题库、答案解析和结构审核</span></button>
   <button class="studio-resource quiet" :disabled="busy" @click="emit('navigate','assets')"><strong>媒体素材</strong><span>{{assets}} 个已注册素材</span></button>
   <button class="studio-resource quiet" :disabled="busy" @click="emit('navigate','cards')"><strong>批量建卡</strong><span>待建卡队列、词典候选、人工审核与批量保存</span></button>
   <button class="studio-resource quiet" :disabled="busy" @click="emit('navigate','batch')"><strong>批量操作</strong><span>批次历史、复现修复预览与执行记录</span></button>
   <button class="studio-resource quiet" :disabled="busy" @click="emit('navigate','assistant')"><strong>AI 创作助手</strong><span>生成词卡、阅读、练习和故事策划候选</span></button>
   <button class="studio-resource quiet" :disabled="busy" @click="emit('navigate','import')"><strong>内容导入</strong><span>JSON 故事内容包、校验与批量草稿</span></button>
   <button class="studio-resource quiet" :disabled="busy" @click="emit('navigate','relations')"><strong>资源关联</strong><span>词条、义项、引用、来源与复现线索</span></button>
   <button class="studio-resource quiet" :disabled="busy" @click="emit('navigate','health')"><strong>资源健康</strong><span>全量规则计数、失联出处、重复及历史资源</span></button>
   <button class="studio-resource quiet" :disabled="busy" @click="emit('navigate','efficiency')"><strong>生产效率</strong><span>积压、真实状态事件、审核周期与产出</span></button>
   <button class="studio-resource quiet" :disabled="busy" @click="emit('navigate','usage')"><strong>内容利用</strong><span>学习触达、客观错误及复核建议</span></button>
   <button class="studio-resource quiet" :disabled="busy" @click="emit('navigate','coverage')"><strong>等级覆盖</strong><span>A1–C2 内容供给、未标级资源及生产缺口</span></button>
   <button class="studio-resource quiet" :disabled="busy" @click="emit('navigate','production')"><strong>生产计划</strong><span>真实资料缺口、审核待办、复现机会与任务跟踪</span></button>
   <button class="studio-resource quiet" :disabled="busy" @click="emit('navigate','lifecycle')"><strong>版本与发布</strong><span>审核状态、草稿归档、版本比较和历史</span></button>
   <button class="studio-resource quiet" :disabled="busy" @click="emit('navigate','quality')"><strong>质量审核</strong><span>章节结构、复现问题和义项证据</span></button>
  </div></div>
  <div class="panel studio-overview-panel"><h2>词库与卡片维护</h2><p class="sub">复用现有词库导入、词条编辑和卡片维护工具。</p><div class="studio-resource-grid">
   <RouterLink v-for="item in studioManagementLinks" :key="item.route" class="studio-resource" :to="{name:item.route}"><strong>{{item.label}}</strong><span>{{item.description}}</span></RouterLink>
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
.studio-task.quiet{display:flex;width:100%;align-items:center;justify-content:space-between;gap:12px;background:transparent;color:inherit;text-align:left;white-space:normal;padding:12px 4px;border-radius:0;border-bottom:1px solid #e5e8ef}.studio-task:last-child{border-bottom:0}.studio-task:hover{background:#f5f6fa}.studio-task-text{display:grid;min-width:0;gap:4px;overflow-wrap:anywhere}.studio-task-action{color:#4056bd;flex:none;font-size:12px}.studio-queue .section-title{flex-wrap:wrap}
</style>
