<script setup lang="ts">
import {computed,nextTick,ref} from 'vue';
import {parseCardGrid,serializeCardGrid,completeCardRow,cardFieldLimits,cardRowLimit,cardTextLimit,type CardEntry} from '../model/studio-card-grid';
const props=defineProps<{raw:string;disabled:boolean}>();
const emit=defineEmits<{updateRaw:[raw:string]}>();
const rows=computed(()=>parseCardGrid(props.raw));
const incomplete=computed(()=>rows.value?.filter(row=>!completeCardRow(row)).length??0);
const root=ref<HTMLElement|null>(null),sourceOpen=ref(false),error=ref('');
const columns=['单词','词性','具体释义','例句'];
function commit(next:CardEntry[]){try{const value=serializeCardGrid(next);error.value='';emit('updateRaw',value);return true}catch(e){error.value=e instanceof Error?e.message:'词卡修改失败';return false}}
function change(index:number,column:number,event:Event){
 const input=event.target as HTMLInputElement;
 if(props.disabled||!rows.value)return;
 const next=rows.value.map(row=>[...row] as CardEntry);
 next[index][column]=input.value;
 if(!commit(next))input.value=rows.value[index][column];
}
async function add(){
 if(props.disabled||!rows.value||rows.value.length>=cardRowLimit)return;
 const index=rows.value.length;
 if(commit([...rows.value,['','','','']])){await nextTick();root.value?.querySelector<HTMLInputElement>('[data-card-row="'+index+'"][data-card-column="0"]')?.focus()}
}
function remove(index:number){
 if(props.disabled||!rows.value)return;
 if(rows.value[index].some(value=>value.trim())&&!window.confirm('移除第 '+(index+1)+' 行候选？已保存词条与原始创作保持原样。'))return;
 commit(rows.value.filter((_,i)=>i!==index));
}
function updateSource(event:Event){if(props.disabled)return;error.value='';emit('updateRaw',(event.target as HTMLTextAreaElement).value)}
</script>
<template>
<section ref="root" class="card-grid-editor" aria-label="词卡结构化录入">
 <div class="card-grid-toolbar"><strong>词卡录入</strong><span v-if="rows" class="card-grid-count">{{rows.length}} 条<span v-if="incomplete"> · {{incomplete}} 条待补齐</span></span><button v-if="rows" type="button" class="quiet" :disabled="disabled||rows.length>=cardRowLimit" @click="add">＋ 新增词卡</button></div>
 <p v-if="error" class="error" role="alert">{{error}}</p>
 <template v-if="rows">
  <div class="card-grid-scroll" role="region" aria-label="词卡表格，可横向滚动" tabindex="0">
   <table class="card-grid"><thead><tr><th scope="col">#</th><th v-for="column in columns" :key="column" scope="col">{{column}}</th><th scope="col">操作</th></tr></thead>
   <tbody><tr v-for="(row,i) in rows" :key="i"><td>{{i+1}}</td><td v-for="(column,j) in columns" :key="column"><input :value="row[j]" :aria-label="column+' '+(i+1)" :data-card-row="i" :data-card-column="j" :maxlength="cardFieldLimits[j]" :disabled="disabled" @input="change(i,j,$event)" @keydown.enter.prevent="j===3&&i===rows.length-1&&add()"></td><td><button type="button" class="quiet" :aria-label="'移除词卡 '+(i+1)" :disabled="disabled" @click="remove(i)">×</button></td></tr><tr v-if="!rows.length"><td colspan="6">点击新增词卡开始录入。</td></tr></tbody></table>
  </div>
  <button type="button" class="quiet card-source-toggle" :aria-expanded="sourceOpen" @click="sourceOpen=!sourceOpen">{{sourceOpen?'收起原始 TSV':'原始 TSV · 批量粘贴'}}</button>
 </template>
 <p v-else class="card-source-warning" role="status">当前文本含非标准 TSV 行，请先修订原文。原始内容完整保留。</p>
 <textarea v-if="!rows||sourceOpen" :value="raw" rows="6" :maxlength="cardTextLimit" aria-label="待匹配词卡 TSV" :disabled="disabled" @input="updateSource"></textarea>
</section>
</template>
<style scoped>
.card-grid-editor{min-width:0;margin:12px 0}.card-grid-toolbar{display:flex;align-items:center;gap:10px;flex-wrap:wrap;margin-bottom:8px}.card-grid-toolbar strong{font-size:14px}.card-grid-count{font-size:13px;color:#647084;margin-right:auto}.card-grid-toolbar button,.card-source-toggle{font-size:13px;padding:5px 9px;min-height:30px}.card-grid-scroll{overflow:auto;max-width:100%;max-height:440px;border:1px solid #dfe3e8;border-radius:5px}.card-grid{width:100%;min-width:760px;table-layout:fixed;border-collapse:separate;border-spacing:0;font-size:13px}.card-grid th,.card-grid td{border-bottom:1px solid #e5e8ec;padding:3px 6px;text-align:left}.card-grid th{position:sticky;top:0;background:#f6f7f9;font-weight:500;height:30px;z-index:1}.card-grid th:first-child{width:34px}.card-grid th:nth-child(2){width:20%}.card-grid th:nth-child(3){width:84px}.card-grid th:nth-child(4){width:27%}.card-grid th:last-child{width:44px}.card-grid td:first-child{color:#647084}.card-grid td:last-child button{font-size:18px;line-height:1;padding:2px 8px;min-height:26px}.card-grid td input{display:block;width:100%;min-width:0;box-sizing:border-box;background:transparent;border:1px solid transparent;border-radius:4px;min-height:30px;padding:4px 6px;font-size:13px}.card-grid td input:focus{outline:1px solid #5268d8;border-color:#5268d8}.card-grid td input:hover{border-color:#dfe3e8}.card-grid-editor textarea{display:block;width:100%;box-sizing:border-box;margin:6px 0}.card-source-toggle{margin-top:8px}.card-source-warning{font-size:13px;color:#835c20}
</style>
