<script setup lang="ts">
import { computed } from 'vue';
import { useRoute } from 'vue-router';
import { routeBreadcrumbs } from '../routes/route-state';
const props=withDefaults(defineProps<{includeCurrent?:boolean}>(),{includeCurrent:false});
const route=useRoute();
const allItems=computed(()=>routeBreadcrumbs(route.name,route.query,route.params.destination));
const items=computed(()=>props.includeCurrent?allItems.value:allItems.value.slice(0,-1));
</script>
<template>
  <nav v-if="items.length>0" class="route-breadcrumbs" aria-label="当前位置">
    <ol><li v-for="(item,i) in items" :key="i"><span v-if="i" class="separator" aria-hidden="true">/</span><RouterLink v-if="item.to" :to="item.to">{{item.label}}</RouterLink><span v-else aria-current="page">{{item.label}}</span></li></ol>
  </nav>
</template>
<style scoped>
.route-breadcrumbs{font-size:13px;color:#64748b;min-width:0;line-height:1.5}
.route-breadcrumbs ol{display:flex;flex-wrap:wrap;align-items:center;gap:5px;margin:0;padding:0;list-style:none}
.route-breadcrumbs li{display:flex;gap:5px;align-items:center;min-width:0}
.route-breadcrumbs a{color:#4056bd;text-decoration:none}.route-breadcrumbs a:hover{text-decoration:underline}
.separator{color:#94a3b8}.route-breadcrumbs [aria-current]{color:#475569}
</style>
