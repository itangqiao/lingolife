<script setup lang="ts">
import type { StudioTab } from './content-studio';
import { studioGroups } from './content-studio';
defineProps<{active:StudioTab;busy:boolean}>();
const emit=defineEmits<{navigate:[tab:StudioTab]}>();
</script>
<template>
 <nav class="studio-nav" aria-label="内容管理导航">
  <div v-for="group in studioGroups" :key="group.title" class="studio-nav-group">
   <span>{{group.title}}</span>
   <div class="studio-nav-items"><button v-for="item in group.items" :key="item.id" type="button" class="quiet" :class="{active:active===item.id}" :aria-current="active===item.id?'page':undefined" :disabled="busy" @click="emit('navigate',item.id)">{{item.label}}</button></div>
  </div>
 </nav>

</template>
<style scoped>
.studio-nav{display:flex;align-items:stretch;gap:16px;flex-wrap:wrap;padding:12px 0;margin:8px 0 14px;border-block:1px solid #e5e8ef}
.studio-nav-group{display:grid;gap:5px;align-content:start}.studio-nav-group>span{font-size:11px;font-weight:600;color:#747e90}.studio-nav-items{display:flex;gap:4px;flex-wrap:wrap}
.studio-nav-items button{padding:7px 12px;white-space:nowrap}
.studio-nav-items .active{background:#5268d8;color:#fff}
@media(max-width:500px){.studio-nav{gap:10px}.studio-nav-group{width:100%}}
</style>
