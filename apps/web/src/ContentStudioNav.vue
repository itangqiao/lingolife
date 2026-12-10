<script setup lang="ts">
import {computed,ref} from 'vue';
import type {StudioTab} from './content-studio';
import {studioGroups,studioGroupFor,studioPageLabel} from './content-studio';
const props=defineProps<{active:StudioTab;busy:boolean}>();
const emit=defineEmits<{navigate:[tab:StudioTab]}>();
const group=computed(()=>studioGroupFor(props.active));
const quick=ref('');
function jump(event:Event){
 const el=event.target as HTMLSelectElement,value=el.value;
 quick.value='';el.value='';
 if(!props.busy&&studioGroups.some(g=>g.items.some(i=>i.id===value)))emit('navigate',value as StudioTab);
}
function choose(title:string){const target=studioGroups.find(g=>g.title===title);if(!props.busy&&target&&target.title!==group.value.title)emit('navigate',target.items[0].id)}
</script>
<template>
<nav class="studio-nav" aria-label="内容管理导航">
 <div class="studio-primary">
  <div class="studio-primary-items" aria-label="一级分组"><button v-for="g in studioGroups" :key="g.title" type="button" class="quiet group-button" :class="{current:g.title===group.title}" :aria-pressed="g.title===group.title" :disabled="busy" @click="choose(g.title)">{{g.title}}</button></div>
  <select :value="quick" class="studio-jump" aria-label="快速跳转管理页面" :disabled="busy" @change="jump"><option value="">快速跳转…</option><optgroup v-for="g in studioGroups" :key="g.title" :label="g.title"><option v-for="item in g.items" :key="item.id" :value="item.id">{{item.label}}</option></optgroup></select>
 </div>
 <div class="studio-secondary"><div class="studio-location" aria-label="当前位置">{{group.title}} / <strong>{{studioPageLabel(active)}}</strong></div><div class="studio-secondary-items"><button v-for="item in group.items" :key="item.id" type="button" class="quiet page-button" :class="{current:active===item.id}" :aria-current="active===item.id?'page':undefined" :disabled="busy" @click="emit('navigate',item.id)">{{item.label}}</button></div></div>
</nav>
</template>
<style scoped>
.studio-nav{background:#fff;border:1px solid #e3e7ee;border-radius:12px;margin:10px 0 16px;min-width:0;overflow:hidden}.studio-primary{display:flex;justify-content:space-between;align-items:center;gap:12px;padding:0 14px;border-bottom:1px solid #e5e8ef}.studio-primary-items{display:flex;gap:20px;min-width:0;overflow-x:auto}.group-button.quiet{background:transparent;color:#64748b;padding:15px 0 12px;border-radius:0;border-bottom:2px solid transparent;white-space:nowrap;font-size:14px}.group-button.current{border-bottom-color:#5268d8;color:#344dbb}.studio-jump{width:145px;max-width:40%;font-size:12px;padding:7px 10px;border-radius:7px}.studio-secondary{padding:10px 14px 12px;display:grid;gap:9px}.studio-location{font-size:11px;color:#64748b}.studio-location strong{color:#27344a}.studio-secondary-items{display:flex;gap:5px;flex-wrap:wrap}.page-button.quiet{background:transparent;color:#59677a;font-size:13px;padding:7px 10px;border-radius:7px;white-space:nowrap}.page-button.current{background:#edf0ff;color:#344dbb}.page-button:hover:not(:disabled),.group-button:hover:not(:disabled){color:#344dbb}.studio-nav button:focus-visible{outline-offset:-2px}@media(max-width:620px){.studio-primary{align-items:stretch;flex-direction:column;gap:0;padding:0 10px 8px}.studio-primary-items{gap:16px}.studio-jump{max-width:none;width:100%;margin-top:5px}.studio-secondary{padding:8px 10px}.studio-secondary-items{gap:4px}.page-button.quiet{font-size:12px;padding:7px 8px}}
</style>
