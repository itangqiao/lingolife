<script setup lang="ts">
import {computed,ref} from 'vue';
import type {SearchKind,SearchHit,SearchResult} from '../model/studio-search-types';
const props=defineProps<{result:SearchResult|null;busy:boolean}>();
const emit=defineEmits<{search:[q:string,kind:string];open:[hit:SearchHit]}>();
const labels:Record<SearchKind,string>={banks:'目标词库',words:'个人词条',dictionary:'共享词典',senses:'个人义项',examples:'辅助例句',collocations:'搭配',stories:'故事版本',reading:'阅读材料',training:'固定训练题',assets:'内置素材'};
const q=ref(''),kind=ref('');
const groups=computed(()=>props.result?.groups??[]);
const count=computed(()=>groups.value.reduce((n,g)=>n+g.items.length,0));
function submit(){if(!props.busy&&q.value.trim())emit('search',q.value.trim(),kind.value)}
</script>
<template>
<section class="panel global-search">
 <h2>全局内容搜索</h2><p class="sub">一个入口检索实际数据库资源和固定训练题。阅读材料按标题检索，故事按标题、主题及章节 ID 检索。</p>
 <form class="row studio-filterbar search-bar" @submit.prevent="submit"><input v-model="q" placeholder="输入英文词汇、中文释义、题目或章节名称" aria-label="全局搜索关键词" maxlength="100" :disabled="busy"><select v-model="kind" aria-label="资源类型" :disabled="busy"><option value="">全部资源</option><option v-for="(label,key) in labels" :key="key" :value="key">{{label}}</option></select><button type="submit" :disabled="busy||!q.trim()">搜索</button></form>
 <p v-if="busy" class="studio-feedback studio-feedback-loading" role="status">正在处理…</p>
 <template v-if="result">
  <p class="sub">“{{result.q}}” · 展示 {{count}} 条匹配记录 · 每类最多 20 条</p>
  <div class="row search-facets"><button v-for="g in groups" :key="g.kind" type="button" class="quiet" :disabled="busy" @click="q=result.q;kind=g.kind;submit()">{{labels[g.kind]}} {{g.items.length}}{{g.limited?'+':''}}</button></div>
  <p v-if="!count" class="sub">当前范围暂无匹配内容。</p>
  <section v-for="g in groups.filter(g=>g.items.length)" :key="g.kind" class="search-group"><h3>{{labels[g.kind]}} <small>{{g.items.length}}{{g.limited?'+':''}}</small></h3><article v-for="hit in g.items" :key="hit.id" class="search-hit"><div><strong>{{hit.title}}</strong><p v-if="hit.subtitle" class="sub">{{hit.subtitle}}</p><p v-if="hit.excerpt">{{hit.excerpt}}</p></div><div class="row"><RouterLink v-if="hit.target?.type==='word'" :to="{name:'words',query:{q:hit.target.extra}}">查找个人词条</RouterLink><RouterLink v-else-if="hit.target?.type==='reading'" :to="{name:'reading'}">阅读材料库</RouterLink><button v-else-if="hit.target" type="button" class="quiet" :disabled="busy" @click="emit('open',hit)">{{hit.target.type==='assets'?'素材目录':hit.target.type==='bank'?'查看词库义项':'定位内容'}}</button></div></article><p v-if="g.limited" class="sub">此类结果超过展示上限，请缩小关键词范围。</p></section>
 </template>
 <p v-else class="sub">搜索结果仅供管理定位，不改变词汇掌握度或学习记录。</p>
</section>
</template>
<style scoped>
.global-search{min-width:0}.search-bar,.search-facets{flex-wrap:wrap;gap:8px;margin:12px 0}.search-bar input{flex:1;min-width:180px}.search-group{margin-top:20px}.search-group h3 small{font-weight:400;opacity:.7}.search-hit{display:flex;align-items:center;justify-content:space-between;gap:12px;border-top:1px solid #8884;padding:12px 0;overflow-wrap:anywhere}.search-hit>div:first-child{min-width:0;flex:1}.search-hit p{margin:4px 0}.search-hit .row{flex:none;flex-wrap:wrap}@media(max-width:650px){.search-hit{align-items:flex-start;flex-direction:column}}
</style>
