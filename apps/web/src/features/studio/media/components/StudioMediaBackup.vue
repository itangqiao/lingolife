<script setup lang="ts">
import {computed,ref} from 'vue';
import {makeMediaBackup,readMediaBackup,type BackupRow,type MediaBackup} from '../model/studio-media-backup';
const props=defineProps<{rows:BackupRow[];complete:boolean;disabled:boolean}>();
const emit=defineEmits<{busy:[boolean];restored:[(BackupRow&{version:number})[]]}>();
type ResultRow=BackupRow&{status:'ready'|'identical'|'conflict'|'unavailable'};
const names={ready:'可恢复',identical:'内容相同',conflict:'内容冲突',unavailable:'素材不可用'};
const batches=ref<MediaBackup[]>([]),index=ref(0),preview=ref<ResultRow[]|null>(null),busy=ref(false),error=ref(''),message=ref(''),filename=ref('');
const completed=ref<number[]>([]);
const current=computed(()=>batches.value[index.value]);
const ready=computed(()=>preview.value?.filter(r=>r.status==='ready')??[]);
const counts=computed(()=>Object.keys(names).map(status=>({status,label:names[status as keyof typeof names],count:preview.value?.filter(r=>r.status===status).length??0})));
function lock(value:boolean){busy.value=value;emit('busy',value)}
async function request<T>(path:string,body:unknown):Promise<T>{
 const response=await fetch('/api/cms/story/media/restore'+path,{method:'POST',headers:{'Content-Type':'application/json','X-Lingo-Local-Studio':'1'},body:JSON.stringify(body)});
 const data=await response.json();if(!response.ok)throw Error(Array.isArray(data.message)?data.message.join('；'):data.message||'操作失败');return data;
}
function download(){
 if(props.disabled||busy.value||!props.rows.length)return;
 const payload=JSON.stringify(makeMediaBackup(props.rows),null,2),url=URL.createObjectURL(new Blob([payload],{type:'application/json'}));
 const a=document.createElement('a');a.href=url;a.download='lingolife-media-metadata-'+new Date().toISOString().slice(0,10)+'.json';a.click();setTimeout(()=>URL.revokeObjectURL(url),1000);
}
async function importFile(event:Event){
 const input=event.target as HTMLInputElement,file=input.files?.[0];input.value='';
 if(!file||props.disabled||busy.value)return;
 batches.value=[];index.value=0;preview.value=null;completed.value=[];error.value='';message.value='';filename.value=file.name;lock(true);
 try{if(file.size>20*1024*1024)throw Error('备份文件超过20MB限制');batches.value=readMediaBackup(JSON.parse(await file.text()))}catch(e){error.value=e instanceof Error?e.message:'读取失败'}finally{lock(false)}
}
function selectBatch(i:number){if(busy.value)return;index.value=i;preview.value=null;error.value='';message.value=''}
async function inspect(){
 if(!current.value||props.disabled||busy.value)return;lock(true);preview.value=null;error.value='';message.value='';
 try{const result=await request<{rows:ResultRow[]}>('/preview',current.value);preview.value=result.rows}catch(e){error.value=e instanceof Error?e.message:'预检失败'}finally{lock(false)}
}
async function restore(){
 if(props.disabled||busy.value||!ready.value.length||!current.value)return;
 const approved=makeMediaBackup(ready.value);
 if(!window.confirm('确认恢复这 '+approved.items.length+' 项缺失元数据？现有记录将保留。'))return;
 lock(true);error.value='';message.value='';
 try{const result=await request<{items:{path:string;afterTags:string[];afterNote:string;afterVersion:number}[]}>('',{backup:approved,confirmed:true});
  emit('restored',result.items.map(r=>({path:r.path,tags:r.afterTags,note:r.afterNote,version:r.afterVersion})));completed.value=[...new Set([...completed.value,index.value])];message.value='已恢复 '+result.items.length+' 项，可在操作历史中撤销。';preview.value=null;
 }catch(e){error.value=e instanceof Error?e.message:'恢复失败';preview.value=null}finally{lock(false)}
}
</script>
<template>
<section class="backup-panel">
 <h3>素材备份与恢复</h3><p class="sub">导出当前目录已加载的素材标签与备注；媒体文件和操作日志请另行备份。</p>
 <p v-if="!complete" class="sub">目录或引用扫描不完整，导出仅包含当前可见记录。</p>
 <div class="row"><button type="button" class="quiet" :disabled="disabled||busy||!rows.length" @click="download">导出元数据（{{rows.length}} 项）</button><label>导入 JSON<input type="file" accept=".json,application/json" :disabled="disabled||busy" @change="importFile"></label></div>
 <p class="sub">兼容素材元数据备份和完整数据库备份中的素材元数据字段。最多10,000项，按40项分批预检与恢复。</p>
 <template v-if="batches.length"><p>{{filename}} · {{batches.length}} 个批次 · 已恢复 {{completed.length}} 个批次</p><div class="row"><button type="button" class="quiet" :disabled="busy||index===0" @click="selectBatch(index-1)">上一批</button><span>{{index+1}} / {{batches.length}} · {{current.items.length}} 项</span><button type="button" class="quiet" :disabled="busy||index>=batches.length-1" @click="selectBatch(index+1)">下一批</button><button type="button" :disabled="disabled||busy" @click="inspect">预检当前批次</button></div></template>
 <template v-if="preview"><div class="backup-counts"><div v-for="c in counts" :key="c.status"><small>{{c.label}}</small><strong>{{c.count}}</strong></div></div><div class="backup-rows"><div v-for="r in preview" :key="r.path"><strong>{{names[r.status]}} · {{r.path}}</strong><small>{{r.tags.join('、')||'空标签'}}</small></div></div><button type="button" :disabled="disabled||busy||!ready.length" @click="restore">恢复 {{ready.length}} 项缺失记录</button></template>
 <p v-if="busy" role="status">正在处理备份…</p><p v-if="error" role="alert">{{error}}</p><p v-if="message" role="status">{{message}}</p>
</section>
</template>
<style scoped>.backup-panel{display:grid;gap:10px;padding:12px;border:1px solid #8884;border-radius:8px;margin:8px 0}.backup-panel .row{flex-wrap:wrap}.backup-counts{display:grid;grid-template-columns:repeat(auto-fit,minmax(100px,1fr));gap:8px}.backup-counts>div{display:grid;gap:4px;padding:8px;border:1px solid #8884;border-radius:6px}.backup-counts strong{font-size:20px}.backup-rows{max-height:260px;overflow:auto}.backup-rows>div{display:grid;gap:3px;padding:6px 0;border-bottom:1px solid #8884;overflow-wrap:anywhere}.backup-panel input{max-width:100%}</style>
