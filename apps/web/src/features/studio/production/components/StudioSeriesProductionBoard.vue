<script setup lang="ts">
import type {VisualReviewEntry} from '../../media/model/studio-visual-review-state';
import {computed,ref} from 'vue';
import {buildSeriesProductionBoard,type ProductionStage} from '../model/studio-series-production-board';
import type {CanonAuditRow,SeriesMediaCheck} from '../../reading/model/studio-series-canon-rules';
const props=defineProps<{rows:(CanonAuditRow&{localState:'server'|'unarchived'|'conflict'|'local'})[];checks:SeriesMediaCheck[];checksReady:boolean;reviews:VisualReviewEntry[];reviewsLoading:boolean;reviewsError:string}>();
const emit=defineEmits<{review:[id:string];plan:[];visual:[];'refresh-reviews':[]}>();
const filter=ref<ProductionStage|'all'>('all');
const board=computed(()=>buildSeriesProductionBoard(props.rows,props.checks,props.checksReady,props.reviews));
const groups=computed(()=>board.value.groups.filter(g=>filter.value==='all'||g.id===filter.value));
</script>
<template>
<section class="production-board">
 <div class="section-title"><div><strong>章节配图生产看板</strong><p class="sub">共 {{board.total}} 章 · 根据正文、候选状态、出版记录和文件核查动态归类。</p></div><button type="button" class="quiet" @click="emit('plan')">配图规划</button></div>
 <div class="row"><button type="button" class="quiet" @click="emit('visual')">视觉审核</button><button type="button" class="quiet" :disabled="reviewsLoading" @click="emit('refresh-reviews')">刷新审核记录</button><span v-if="reviewsLoading" class="sub">审核记录核查中</span><span v-if="reviewsError" role="alert">{{reviewsError}}</span></div><div class="board-filters" aria-label="生产阶段筛选"><button type="button" class="quiet" :aria-pressed="filter==='all'" @click="filter='all'">全部 {{board.total}}</button><button v-for="g in board.groups" :key="g.id" type="button" class="quiet" :aria-pressed="filter===g.id" @click="filter=g.id">{{g.label}} {{g.entries.length}}</button></div>
 <template v-for="g in groups" :key="g.id"><section v-if="g.entries.length" class="board-group"><h4>{{g.label}} <small>{{g.entries.length}}</small></h4><article v-for="r in g.entries" :key="r.id" class="board-entry"><div><strong>第 {{r.ordinal+1}} 章 · {{r.title}}</strong><p class="sub">{{r.reason}} · {{r.images.length}} 张配图</p><p v-if="r.images.length" class="sub">人工审核 {{r.visual.passed}} / {{r.visual.total}} 通过<span v-if="r.visual.revision"> · {{r.visual.revision}} 待修订</span><span v-if="r.visual.stale"> · {{r.visual.stale}} 待重新审核</span></p></div><button type="button" class="quiet" @click="emit('review',r.id)">查看章节</button></article></section></template>
 <p v-if="!groups.some(g=>g.entries.length)" class="sub">当前阶段暂无章节。</p>
 <p class="sub">文件可用性仅代表路径核查通过；画面质量、视觉一致性和正式出版仍需人工确认。看板不执行发布操作。</p>
</section>
</template>
<style scoped>.production-board{display:grid;gap:10px}.board-filters{display:flex;gap:6px;flex-wrap:wrap}.board-filters button[aria-pressed=true]{outline:2px solid currentColor;font-weight:600}.board-group{border:1px solid #9994;border-radius:8px;padding:10px}.board-group h4{margin:0 0 6px}.board-entry{display:flex;align-items:center;justify-content:space-between;gap:8px;padding:8px 0;border-top:1px solid #9994}.board-entry p{margin:4px 0;overflow-wrap:anywhere}.board-entry>div{min-width:0}@media(max-width:600px){.board-entry{align-items:start;flex-direction:column}}</style>
