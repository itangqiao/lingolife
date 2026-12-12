<script setup lang="ts">
import { computed, ref } from 'vue';
import { decodeStudioLibrary, encodeStudioLibrary, mergeStudioLibraries, type StudioLibrary } from '../model/studio-library';
type Revision={version:number;checksum:string;createdAt:string};
type RevisionList={latestVersion:number;items:Revision[];nextBefore:number|null};
const props=defineProps<{library:StudioLibrary;disabled:boolean;readable:boolean;canBackup:()=>boolean}>();
const emit=defineEmits<{busy:[value:boolean];apply:[library:StudioLibrary,source:string]}>();
const revisions=ref<Revision[]>([]),latest=ref<number|null>(null),nextBefore=ref<number|null>(null),busy=ref(false),error=ref(''),notice=ref('');
const incoming=ref<{library:StudioLibrary;source:string;version?:number}|null>(null);
const locked=computed(()=>props.disabled||busy.value);
const counts=computed(()=>incoming.value?{sessions:incoming.value.library.sessions.length,assets:incoming.value.library.assets.length}:null);
async function api<T>(path:string,body?:unknown):Promise<T>{
 const res=await fetch('/api/cms/story/library/revisions'+path,{method:body===undefined?'GET':'POST',headers:{'Content-Type':'application/json','X-Lingo-Local-Studio':'1'},...(body===undefined?{}:{body:JSON.stringify(body)})});
 const data=await res.json().catch(()=>null);
 if(!res.ok)throw Error(Array.isArray(data?.message)?data.message.join('；'):data?.message||'资料库服务不可用');
 return data as T;
}
async function run(action:()=>Promise<void>){
 if(locked.value)return;
 busy.value=true;emit('busy',true);error.value='';notice.value='';
 try{await action()}catch(e){error.value=e instanceof Error?e.message:'操作失败'}finally{busy.value=false;emit('busy',false)}
}
async function listVersions(more=false){
 const result=await api<RevisionList>(more&&nextBefore.value?'?before='+nextBefore.value:'');
 latest.value=result.latestVersion;revisions.value=more?[...revisions.value,...result.items]:result.items;nextBefore.value=result.nextBefore;
}
function refresh(){void run(async()=>{await listVersions();notice.value='数据库最新版本 V'+latest.value+'，请核对后备份或恢复。'})}
function loadVersion(version:number){
 void run(async()=>{
  const result=await api<{version:number;library:unknown}>('/'+version);
  if(result.version!==version)throw Error('版本响应不匹配');
  const library=decodeStudioLibrary(JSON.stringify(result.library));encodeStudioLibrary(library);
  incoming.value={library,source:'数据库 V'+version,version};notice.value='已载入版本预览，当前本机资料未变化。';
 });
}
function saveRemote(){
 if(latest.value===null||locked.value)return;
 if(!props.canBackup()){error.value='本机资料无法读取或已变化，请重新读取后再备份。';return;}
 if(!window.confirm('将当前已保存的本机资料创建为数据库新版本？数据库既有版本会保留。请先核对其他设备的最新版本，未保存的当前编辑不在快照中。'))return;
 const expectedVersion=latest.value;
 void run(async()=>{
  if(!props.canBackup())throw Error('本机资料已变化，请重新读取后再备份。');
  const library=JSON.parse(encodeStudioLibrary(props.library)) as StudioLibrary;
  const result=await api<Revision&{unchanged:boolean}>('',{expectedVersion,library});
  latest.value=result.version;notice.value=result.unchanged?'数据库内容无变化，保留 V'+result.version:'数据库快照 V'+result.version+' 已保存';
  try{await listVersions()}catch{notice.value+='；版本列表暂未刷新'}
 });
}
function pickFile(event:Event){
 const input=event.target as HTMLInputElement,file=input.files?.[0];input.value='';
 if(!file||locked.value)return;
 void run(async()=>{
  if(file.size>8*1024*1024)throw Error('备份文件过大');
  const library=decodeStudioLibrary(await file.text());encodeStudioLibrary(library);
  incoming.value={library,source:file.name};notice.value='已载入 JSON 备份预览，当前本机资料未变化。';
 });
}
function applyMerge(){
 if(locked.value||!incoming.value)return;
 try{const merged=mergeStudioLibraries(props.library,incoming.value.library);if(!window.confirm('合并 '+incoming.value.source+' 中的资料？相同记录保留，冲突会阻止合并。'))return;emit('apply',merged,incoming.value.source+' 合并');}
 catch(e){error.value=e instanceof Error?e.message:'合并失败'}
}
function replaceFromBackup(){
 if(locked.value||!incoming.value)return;
 if(!window.confirm('以 '+incoming.value.source+' 替换本机已保存资料？当前本机独有记录将从资料库移除。请先导出当前 JSON 备份；数据库历史版本及正式学习数据保留。'))return;
 emit('apply',incoming.value.library,incoming.value.source+' 恢复');
}
</script>
<template>
<section class="library-backup" aria-label="数据库版本与备份恢复">
 <details><summary>数据库版本与备份恢复 <span class="sub">· {{latest===null?'尚未读取':('最新 V'+latest)}}</span></summary>
 <p class="sub">本机资料仍自动保存。此处显式创建数据库完整快照，旧版本保留；其他设备的修改请先读取并合并。恢复仅改变本机资料，确认后可再保存新数据库版本。</p>
 <div class="row"><button type="button" class="quiet" :disabled="locked" @click="refresh">读取数据库版本</button><button type="button" :disabled="locked||latest===null||!readable" @click="saveRemote">备份本机资料到数据库</button><label class="backup-file">导入 JSON 备份<input type="file" accept=".json,application/json" :disabled="locked" @change="pickFile"></label></div>
 <p v-if="busy" class="sub" role="status">正在处理资料库…</p><p v-if="error" class="error" role="alert">{{error}}</p><p v-if="notice" class="sub" role="status">{{notice}}</p>
 <div v-if="revisions.length" class="revision-list"><div v-for="revision in revisions" :key="revision.version" class="revision-row"><span><strong>V{{revision.version}}</strong> · {{new Date(revision.createdAt).toLocaleString('zh-CN')}}</span><button type="button" class="quiet" :disabled="locked" @click="loadVersion(revision.version)">预览与恢复</button></div><button v-if="nextBefore" type="button" class="quiet" :disabled="locked" @click="run(()=>listVersions(true))">加载更早版本</button></div>
 <div v-if="incoming&&counts" class="backup-preview"><strong>{{incoming.source}}</strong><p class="sub">{{counts.sessions}} 个创作会话 · {{counts.assets}} 份候选资产</p><div class="row"><button type="button" :disabled="locked" @click="applyMerge">安全合并至本机</button><button type="button" class="quiet" :disabled="locked" @click="replaceFromBackup">替换本机资料</button><button type="button" class="quiet" :disabled="locked" @click="incoming=null">关闭预览</button></div></div>
 </details>
</section>
</template>
<style scoped>
.library-backup{border-top:1px solid #9994;margin-top:12px;padding-top:10px}.library-backup summary{cursor:pointer;font-weight:600}.library-backup .row{flex-wrap:wrap;gap:8px}.backup-file{font-size:13px;min-width:0}.backup-file input{max-width:100%}.revision-list{max-height:280px;overflow:auto;margin-top:10px}.revision-row{display:flex;align-items:center;justify-content:space-between;gap:8px;padding:7px 0;border-bottom:1px solid #9993}.backup-preview{border:1px solid #9994;border-radius:8px;padding:10px;margin-top:10px}
</style>
