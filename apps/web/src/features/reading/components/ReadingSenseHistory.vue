<script setup lang="ts">
import type {ReadingSenseHistoryReport} from '../model/reading-sense-history';
defineProps<{report?:ReadingSenseHistoryReport}>();
</script>
<template>
 <details class="reading-sense-history">
  <summary>阅读义项识别 · 7 / 30 / 90 日历史</summary>
  <p v-if="!report" class="sub">暂未读取阅读义项历史。</p>
  <template v-else>
   <p class="sub">截至 {{report.through}}（UTC+8） · 实际扫描 {{report.scanned}} 条自评记录。</p>
   <p v-if="report.limited" class="sub" role="status">记录超过 5000 条，以下各窗口均为最近样本，可能遗漏较早证据。</p>
   <p v-if="!report.points.length" class="sub">近90日暂无有效阅读义项自评。完成普通全文阅读后可在目标词反馈中记录具体义项。</p>
   <template v-else>
    <div v-for="p in report.periods" :key="p.days" class="history-period">
     <strong>近 {{p.days}} 日</strong>
     <p>{{p.versions}} 个义项版本 · {{p.pairs}} 组义项与正文</p>
     <p class="sub">最近自评能辨认 {{p.recognized}} 组 · 待巩固 {{p.reinforce}} 组 · 至少两篇不同正文能辨认 {{p.multiRecognized}} 个义项版本</p>
    </div>
    <details><summary>实际记录日（{{report.points.length}} 日）</summary>
     <p v-for="p in [...report.points].reverse()" :key="p.date" class="sub">{{p.date}} · {{p.versions}} 个义项版本 · 能辨认 {{p.recognized}} / {{p.pairs}} 组 · 待巩固 {{p.reinforce}} 组</p>
    </details>
   </template>
  </template>
  <p class="sub">每个窗口按保存时义项版本与正文哈希去重，取窗口内最近一次自评；不同窗口可重叠。历史含后来归档或修改的义项。多正文自评不代表客观迁移成绩；缺少记录的日期不补零，不推断能力增长。</p>
 </details>
</template>
<style scoped>
.reading-sense-history{margin:16px 0}.history-period{padding:8px 0;border-bottom:1px solid #8883}.history-period p{margin:4px 0}
</style>
