<script setup lang="ts">
import LoadingSkeleton from '../../../components/LoadingSkeleton.vue';
import {onMounted,onUnmounted,ref} from 'vue';
import {formatMediaTime} from '../model/local-subtitles';
const props=defineProps<{wordId:string}>();
type Capture={id:string;surface:string;matchKind:string;context:string;title:string;subtitleName:string;startMs:number;endMs:number;createdAt:string};
const items=ref<Capture[]>([]),error=ref(''),loading=ref(true);
let active=true;
onMounted(async()=>{try{const r=await fetch('/api/practice/media-vocabulary/words/'+encodeURIComponent(props.wordId));if(!r.ok)throw Error('无法读取语境');const data=await r.json();if(active)items.value=data}catch(e){if(active)error.value=e instanceof Error?e.message:'读取失败'}finally{if(active)loading.value=false}});
onUnmounted(()=>active=false);
</script>
<template><section class="media-history"><h3>音视频语境收藏</h3><LoadingSkeleton v-if="loading" layout="lines" :rows="3" label="读取音视频语境" /><p v-else-if="error" role="alert" class="sub">{{error}}</p><p v-else-if="!items.length" class="sub">暂无音视频语境。</p><template v-else><p class="sub">最近最多 50 条 · 用户提供字幕，来源未经独立核验</p><article v-for="item in items" :key="item.id"><strong>{{item.title}}</strong><p class="sub">{{formatMediaTime(item.startMs/1000)}} – {{formatMediaTime(item.endMs/1000)}} · {{item.subtitleName}}</p><p class="sub">实际词形：{{item.surface}} · {{item.matchKind==='recorded'?'已记录词形':item.matchKind==='inferred'?'语境推断':'精确词形'}}</p><p lang="en">{{item.context}}</p></article></template></section></template>
<style scoped>.media-history{margin-top:16px;border-top:1px solid #8884;padding-top:10px}.media-history article{padding:10px 0;border-bottom:1px solid #8884;overflow-wrap:anywhere}.media-history article p{white-space:pre-wrap}</style>
