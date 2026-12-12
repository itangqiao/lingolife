<script setup lang="ts">
import {computed,ref,watch,nextTick} from 'vue';
import type {StudioTab} from '../model/content-studio';
import {studioGroups,studioGroupFor,studioGroupDestination,rememberStudioPage,studioSection,type StudioGroupMemory} from '../model/content-studio';
const props=defineProps<{active:StudioTab;busy:boolean}>();
const emit=defineEmits<{navigate:[tab:StudioTab]}>();
const group=computed(()=>studioGroupFor(props.active));
const memory=ref<StudioGroupMemory>({});
const secondary=ref<HTMLElement|null>(null);
watch(()=>props.active,async tab=>{memory.value=rememberStudioPage(memory.value,tab);await nextTick();const el=secondary.value,active=el?.querySelector<HTMLElement>('[aria-current="page"]');if(el&&active){const left=active.offsetLeft,right=left+active.offsetWidth;if(left<el.scrollLeft)el.scrollLeft=left;else if(right>el.scrollLeft+el.clientWidth)el.scrollLeft=right-el.clientWidth}},{immediate:true});
const quick=ref('');
function jump(event:Event){
 const el=event.target as HTMLSelectElement,value=el.value;
 quick.value='';el.value='';
 if(!props.busy&&studioGroups.some(g=>g.items.some(i=>i.id===value)))emit('navigate',value as StudioTab);
}
function choose(title:string){const target=studioGroupDestination(title,memory.value);if(!props.busy&&target&&title!==group.value.title)emit('navigate',target)}
</script>
<template>
<nav class="studio-nav" aria-label="内容管理导航">
 <div class="studio-primary">
  <div class="studio-primary-items" aria-label="一级分组"><button v-for="g in studioGroups" :key="g.title" type="button" class="quiet group-button" :class="{current:g.title===group.title}" :aria-pressed="g.title===group.title" :disabled="busy" @click="choose(g.title)">{{g.title}}</button></div>
  <select :value="quick" class="studio-jump" aria-label="快速跳转管理页面" :disabled="busy" @change="jump"><option value="">快速跳转…</option><optgroup v-for="g in studioGroups" :key="g.title" :label="g.title"><option v-for="item in g.items" :key="item.id" :value="item.id">{{item.label}}</option></optgroup></select>
 </div>
 <div class="studio-secondary"><div ref="secondary" class="studio-secondary-items" :aria-label="group.title+'页面'"><button v-for="item in group.items" :key="item.id" type="button" class="quiet page-button" :class="{current:studioSection(active)===item.id}" :aria-current="studioSection(active)===item.id?'page':undefined" :disabled="busy" @click="emit('navigate',item.id)">{{item.label}}</button></div></div>
</nav>
</template>
<style scoped>
.studio-nav{background:#fff;border:1px solid #e3e7ee;border-radius:10px;margin:8px 0 12px;min-width:0;overflow:hidden}.studio-primary{display:flex;justify-content:space-between;align-items:center;gap:10px;padding:0 12px;border-bottom:1px solid #e5e8ef}.studio-primary-items{display:flex;gap:18px;min-width:0;overflow-x:auto}.group-button.quiet{background:transparent;color:#64748b;padding:11px 0 9px;border-radius:0;border-bottom:2px solid transparent;white-space:nowrap;font-size:13px}.group-button.current{border-bottom-color:#5268d8;color:#344dbb;font-weight:600}.studio-jump{width:132px;max-width:38%;font-size:12px;padding:6px 8px;border-radius:7px;flex:none}.studio-secondary{padding:6px 10px}.studio-secondary-items{position:relative;display:flex;gap:4px;overflow-x:auto;min-width:0;scrollbar-width:thin}.page-button.quiet{background:transparent;color:#59677a;font-size:13px;padding:7px 10px;border-radius:6px;white-space:nowrap;flex:none}.page-button.current{background:#edf0ff;color:#344dbb;font-weight:600}.page-button:hover:not(:disabled),.group-button:hover:not(:disabled){color:#344dbb}.studio-nav button:focus-visible{outline-offset:-2px}@media(max-width:620px){.studio-primary{padding:0 8px;gap:6px}.studio-primary-items{gap:12px}.studio-jump{width:96px;max-width:35%;font-size:11px;padding:5px}.studio-secondary{padding:5px 8px}.page-button.quiet{font-size:12px;padding:7px 8px}}
</style>
