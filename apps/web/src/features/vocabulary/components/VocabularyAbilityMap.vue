<script setup lang="ts">
import {computed,nextTick,onMounted,ref,watch} from 'vue';
import {useRoute} from 'vue-router';
import {frequencyGaps,nextFrequencyGap,themeGaps,coveragePercent,type GapBand,type GapTheme} from '../model/vocabulary-ability';
import {posMasteryMatrix} from '../../wordbooks/model/bank-overview';
const props=defineProps<{frequency?:{snapshotId:string;sourceKey:string;bands:GapBand[]};themes:GapTheme[];words?:{id:string;part:string;mastery:string}[];wordsReady:boolean}>();
const route=useRoute();
const region=ref<HTMLElement|null>(null);
function scrollToMap(){if(route.hash==='#vocabulary-ability')void nextTick(()=>region.value?.scrollIntoView({block:'start'}))}
onMounted(scrollToMap);watch(()=>route.hash,scrollToMap);
const view=ref<'frequency'|'theme'|'pos'>('frequency'),level=ref('all'),showAllThemes=ref(false);
const levels=['all','A1','A2','B1','B2','C1','C2'];
const bands=computed(()=>frequencyGaps(props.frequency?.bands??[]));
const next=computed(()=>nextFrequencyGap(bands.value));
const themes=computed(()=>themeGaps(props.themes,level.value));
const themeRows=computed(()=>showAllThemes.value?themes.value:themes.value.slice(0,8));
const posRows=computed(()=>posMasteryMatrix(props.words??[]));
const states=[{key:'NEW',label:'生词',color:'#b5becc'},{key:'PASSIVE',label:'能理解',color:'#8597df'},{key:'LEARNING',label:'正在运用',color:'#c89c66'},{key:'ACTIVE',label:'主动使用',color:'#658b78'}] as const;
function fmt(known:number,total:number){const p=coveragePercent(known,total);return p===null?'—':p.toFixed(1)+'%'}
function frequencyLink(band:number){return {name:'sprint',query:{snapshot:props.frequency?.snapshotId??'',band:String(band)}}}
function themeLink(levels:string[]){const chosen=level.value!=='all'?level.value:levels.find(l=>['A2','B1','B2'].includes(l));return {name:'story',query:{destination:'topics',...(chosen&&['A2','B1','B2'].includes(chosen)?{level:chosen}:{})}}}
</script>
<template>
 <section ref="region" id="vocabulary-ability" class="ability-map" aria-label="个人词汇能力地图">
  <div class="ability-heading"><div><h3>个人词汇能力地图</h3><p class="sub">按频率、主题与词性寻找下一步学习缺口。</p></div></div>
  <div class="ability-tabs" role="group" aria-label="切换能力维度"><button v-for="tab in ([{id:'frequency',label:'词频梯度'},{id:'theme',label:'课程主题'},{id:'pos',label:'词性 × 掌握度'}] as const)" :key="tab.id" type="button" :class="{selected:view===tab.id}" :aria-pressed="view===tab.id" @click="view=tab.id">{{tab.label}}</button></div>
  <template v-if="view==='frequency'">
   <p v-if="!bands.length" class="sub">暂无书面词频来源。可在万词速览导入或选择来源。</p>
   <template v-else>
    <div v-if="next" class="ability-next"><div><span class="sub">建议下一步 · {{next.reason==='due'?'到期复现优先':next.reason==='ready'?'高频新词优先':'资料补充优先'}}</span><strong>{{next.band.start.toLocaleString()}}–{{next.band.end.toLocaleString()}} · {{next.count}} 词</strong></div><RouterLink :to="frequencyLink(next.band.band)">进入梯度 →</RouterLink></div>
    <div class="ability-bands"><RouterLink v-for="b in bands" :key="b.band" :to="frequencyLink(b.band)" class="band-cell" :title="'认识 '+b.known+'；到期 '+b.due+'；可学 '+b.ready+'；待补释义 '+b.missingMeaning+'；未收录 '+b.unrecorded"><span>{{b.start.toLocaleString()}}–{{b.end.toLocaleString()}}</span><strong>{{fmt(b.known,b.total)}}</strong><div class="band-meter"><i :style="{width:Math.min(100,b.known/b.total*100)+'%'}"></i></div><small>可学 {{b.ready}} · 到期 {{b.due}}</small></RouterLink></div>
    <p class="sub">各梯度使用来源实际收录词头作分母；进入梯度时已有速览断点优先。词频来源：{{frequency?.sourceKey}}，可在下方万词地图切换。</p>
   </template>
  </template>
  <template v-else-if="view==='theme'">
   <div class="ability-heading"><label>课程等级 <select v-model="level"><option v-for="l in levels" :key="l" :value="l">{{l==='all'?'全部等级':l}}</option></select></label><span class="sub">按缺口词头数排序</span></div>
   <p v-if="!themes.length" class="sub">此范围暂无课程词汇记录。</p>
   <article v-for="t in themeRows" :key="t.title" class="theme-row"><div><strong>{{t.title}}</strong><p class="sub">{{t.levels.join(' / ')}} · 尚有 {{t.headwordGap}} 个词头、{{t.expressionGap}} 个表达待认识</p></div><div class="theme-meter"><span class="sub">词头 {{t.knownHeadwords}}/{{t.headwords}} · {{fmt(t.knownHeadwords,t.headwords)}}</span><progress :value="t.knownHeadwords" :max="Math.max(1,t.headwords)"></progress><span class="sub">表达 {{t.knownExpressions}}/{{t.expressions}}</span><progress :value="t.knownExpressions" :max="Math.max(1,t.expressions)"></progress></div></article>
   <button v-if="themes.length>8" class="quiet" @click="showAllThemes=!showAllThemes">{{showAllThemes?'收起':'查看全部 '+themes.length+' 个主题'}}</button>
   <RouterLink v-if="themes.length" :to="themeLink(themes.flatMap(t=>t.levels))">打开主题词汇课程目录 →</RouterLink><p class="sub">等级用于筛选相关主题；数值仍为主题全部收录内容的汇总。课程词头与表达分别统计，主题间可能重复，覆盖程度属于词条自评。A1/C1/C2 可在课程目录内切换。</p>
  </template>
  <template v-else>
   <p v-if="!wordsReady" class="sub">个人词汇记录尚未成功加载。</p>
   <p v-else-if="!words?.length" class="sub">暂无个人词汇。</p>
   <template v-else>
    <div class="pos-scroll"><table class="pos-matrix"><thead><tr><th scope="col">词性</th><th v-for="s in states" :key="s.key" scope="col">{{s.label}}</th><th scope="col">总数</th></tr></thead><tbody><tr v-for="row in posRows" :key="row.id"><th scope="row">{{row.label}}</th><td v-for="s in states" :key="s.key"><RouterLink v-if="row[s.key]" :to="{name:'words',query:{pos:row.id,mastery:s.key}}" :aria-label="row.label+' '+s.label+' '+row[s.key]+' 词'" :style="{backgroundColor:s.color+'33'}">{{row[s.key]}}</RouterLink><span v-else>—</span></td><td>{{row.total}}<small v-if="row.unavailable" class="sub"> · 缺 {{row.unavailable}}</small></td></tr></tbody></table></div>
    <p class="sub">同一词条可具有多种词性；各行独立计数，不能直接相加。空白词性与待核对分类单列。点击数字可按词性与掌握度查看个人词汇。</p>
   </template>
  </template>
 </section>
</template>
<style scoped>
.ability-map{scroll-margin:16px;display:grid;gap:12px;border:1px solid #e3e7ee;border-radius:10px;padding:16px;margin:16px 0}.ability-heading,.ability-next{display:flex;align-items:center;justify-content:space-between;gap:10px;flex-wrap:wrap}.ability-heading h3,.ability-heading p{margin:0}.ability-tabs{display:flex;flex-wrap:wrap;gap:5px}.ability-tabs button{background:#f2f4f8;color:#475675;font-size:13px;padding:8px 12px}.ability-tabs button.selected{background:#e4e9fc;color:#344dbb}.ability-next{padding:12px;background:#f0f3fc;border-radius:8px}.ability-next>div{display:grid;gap:5px}.ability-map a{color:#344dbb;font-size:13px}.ability-bands{display:grid;grid-template-columns:repeat(auto-fit,minmax(125px,1fr));gap:8px}.band-cell{display:grid;gap:5px;padding:10px;border:1px solid #e3e7ee;border-radius:8px;text-decoration:none}.band-cell:hover{border-color:#8597df}.band-cell strong{font-size:22px;color:#27344a}.band-cell small{color:#59677a;font-size:11px}.band-meter{height:6px;background:#e3e7ee;border-radius:4px;overflow:hidden}.band-meter i{display:block;height:100%;background:#658b78}.theme-row{display:grid;grid-template-columns:minmax(0,1fr) minmax(130px,1fr);gap:12px;border-bottom:1px solid #e3e7ee;padding:8px 0}.theme-row p{margin:4px 0}.theme-meter{display:grid;gap:4px}.theme-meter progress{width:100%;height:6px;accent-color:#658b78}.pos-scroll{overflow:auto}.pos-matrix{width:100%;border-collapse:separate;border-spacing:4px;font-size:12px}.pos-matrix th{text-align:left;white-space:nowrap}.pos-matrix td{text-align:center;min-width:58px}.pos-matrix td a,.pos-matrix td>span{display:block;padding:8px 5px;border-radius:4px;font-variant-numeric:tabular-nums;text-decoration:none}.pos-matrix td a:hover{outline:1px solid #8597df}.ability-map>p{margin:0;font-size:12px}@media(max-width:500px){.ability-map{padding:10px}.theme-row{grid-template-columns:1fr}}
</style>
