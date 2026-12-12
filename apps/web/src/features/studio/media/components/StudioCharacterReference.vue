<script setup lang="ts">
import {computed,ref} from 'vue';
import { safeIllustrationPath } from '../../../../shared/learning/reading/illustrations';
const props=defineProps<{modelValue?:string;disabled:boolean;label?:string}>();
const emit=defineEmits<{'update:modelValue':[value:string]}>();
type Media={path:string;tags:string[];note:string};
const paths=ref<Media[]>([]),query=ref(''),loading=ref(false),loaded=ref(false),error=ref(''),limited=ref(false);
const matches=computed(()=>paths.value.filter(p=>[p.path,...p.tags,p.note].join(' ').normalize('NFKC').toLowerCase().includes(query.value.trim().normalize('NFKC').toLowerCase())));
async function load(){
 if(props.disabled||loading.value)return;
 loading.value=true;error.value='';
 try{const r=await fetch('/api/cms/story/reading/media-options',{headers:{'X-Lingo-Local-Studio':'1'}});const data=await r.json();if(!r.ok||!Array.isArray(data.items))throw Error('素材目录读取失败');
 paths.value=data.items.flatMap((i:unknown)=>i&&typeof i==='object'&&'kind' in i&&i.kind==='image'&&'path' in i&&safeIllustrationPath(i.path)?[{path:i.path,tags:'tags' in i&&Array.isArray(i.tags)?i.tags.filter((t:unknown):t is string=>typeof t==='string'):[],note:'note' in i&&typeof i.note==='string'?i.note:''}]:[]);limited.value=!!data.limited;loaded.value=true;
 }catch(e){error.value=e instanceof Error?e.message:'读取失败'}finally{loading.value=false}
}
function choose(path:string){if(!props.disabled&&paths.value.some(p=>p.path===path))emit('update:modelValue',path)}
</script>
<template>
<details class="character-picker"><summary>{{label||'角色参考图'}}（可选）</summary>
<img v-if="modelValue&&safeIllustrationPath(modelValue)" :src="modelValue" :alt="label||'当前角色参考图'" loading="lazy" class="reference-preview">
<p v-if="modelValue" class="sub">{{modelValue}}</p>
<button v-if="modelValue" type="button" class="quiet" :disabled="disabled" @click="emit('update:modelValue','')">移除参考图</button>
<button type="button" class="quiet" :disabled="disabled||loading" @click="load">{{loading?'读取中…':loaded?'刷新素材':'选择本地素材'}}</button>
<p v-if="error" role="alert">{{error}}</p>
<template v-if="loaded"><label>搜索文件名、标签或备注<input v-model="query" :disabled="disabled"></label><p class="sub">{{matches.length}} 项 · 最多展示前12项，请缩小搜索范围。{{limited?' 素材扫描有上限。':''}}</p><div class="reference-grid"><button v-for="p in matches.slice(0,12)" :key="p.path" type="button" :disabled="disabled" :aria-pressed="p.path===modelValue" @click="choose(p.path)"><img :src="p.path" alt="" loading="lazy"><span>{{p.path.split('/').pop()}}</span><small v-if="p.tags.length">{{p.tags.join('、')}}</small></button></div></template>
<p class="sub">参考图随课程固定保存；图片缺失时仍保留文字档案。此处仅关联已有素材。</p>
</details>
</template>
<style scoped>.character-picker{margin:8px 0}.reference-preview{display:block;width:120px;height:auto;max-width:100%}.reference-grid{display:grid;grid-template-columns:repeat(auto-fill,minmax(100px,1fr));gap:6px}.reference-grid button{min-width:0;overflow-wrap:anywhere;text-align:left}.reference-grid img{width:100%;aspect-ratio:1;object-fit:cover}.reference-grid button[aria-pressed=true]{outline:2px solid currentColor}</style>
