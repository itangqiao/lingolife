<script setup lang="ts">
import {computed,ref,watch} from 'vue';
import type {SeriesImageBatch} from './studio-series-image-apply';
import type {CanonAuditRow,SeriesMediaCheck,seriesImageTasks} from './studio-series-canon-rules';
import {safeIllustrationPath} from './studio-reading-illustrations';
type Task=ReturnType<typeof seriesImageTasks>[number];
const props=defineProps<{rows:CanonAuditRow[];checks:SeriesMediaCheck[];tasks:Task[];disabled:boolean;applyImages:(batch:SeriesImageBatch)=>void}>();
const key=(t:Task)=>t.id+':'+t.slot;
const selected=ref(''),prompt=ref(''),confirmed=ref(false),busy=ref(false),statusBusy=ref(false),configured=ref<boolean|null>(null),model=ref(''),error=ref(''),notice=ref(''),alt=ref(''),result=ref<{path:string;bytes:number;model:string;taskKey:string;rowSnapshot:string;prompt:string;references:string[]}|null>(null);
const task=computed(()=>props.tasks.find(t=>key(t)===selected.value));
const row=computed(()=>props.rows.find(r=>r.id===task.value?.id));
const reviewItems=[{id:'character',label:'人物外貌与服饰'},{id:'scene',label:'场景与情节'},{id:'style',label:'画风与色调'},{id:'context',label:'与对应正文匹配'}] as const;
const reviewed=ref<string[]>([]),reviewNote=ref('');
const reviewPassed=computed(()=>reviewItems.every(i=>reviewed.value.includes(i.id)));
watch(()=>result.value?.path,()=>{reviewed.value=[];reviewNote.value=''});
const referencePaths=ref<string[]>([]),referenceConfirmed=ref(false);
const options=computed(()=>[...new Map((task.value?.references??[]).filter(r=>safeIllustrationPath(r.path)&&/\.(png|jpe?g|webp)$/i.test(r.path)).map(r=>[r.path,r])).values()]);
watch(()=>[selected.value,JSON.stringify(options.value)],()=>{referencePaths.value=[];referenceConfirmed.value=false;confirmed.value=false});
watch(referencePaths,()=>{referenceConfirmed.value=false;confirmed.value=false});
const snapshot=computed(()=>JSON.stringify(row.value??null));
watch(()=>[selected.value,task.value?.prompt],()=>{prompt.value=task.value?.prompt??'';confirmed.value=false;alt.value=''});
watch(()=>props.tasks.map(key).join('|'),()=>{if(!task.value)selected.value=props.tasks[0]?key(props.tasks[0]):''},{immediate:true});
const headers={'Content-Type':'application/json','X-Lingo-Local-Studio':'1'};
async function request(path:string,body?:unknown){const r=await fetch('/api/cms/story/reading/'+path,{method:body===undefined?'GET':'POST',headers,...(body===undefined?{}:{body:JSON.stringify(body)})});const d=await r.json().catch(()=>null);if(!r.ok)throw Error(Array.isArray(d?.message)?d.message.join('；'):d?.message||'请求失败');return d}
async function check(){if(busy.value||statusBusy.value)return;statusBusy.value=true;error.value='';try{const d=await request('image-generation/status');configured.value=d?.configured===true;model.value=typeof d?.model==='string'?d.model:''}catch(e){configured.value=null;error.value=e instanceof Error?e.message:'配置检查失败'}finally{statusBusy.value=false}}
async function generate(){
 if(props.disabled||busy.value||!configured.value||!confirmed.value||!task.value||!prompt.value.trim()||prompt.value.length>4000||referencePaths.value.length>3||(referencePaths.value.length>0&&!referenceConfirmed.value))return;
 const taskKey=selected.value,rowSnapshot=snapshot.value,usedPrompt=prompt.value,usedReferences=[...referencePaths.value],context={title:task.value.title,slot:task.value.slot};
 busy.value=true;confirmed.value=false;error.value='';notice.value='';
 try{const d=await request('image-generation',{prompt:prompt.value,confirmed:true,context,references:[...referencePaths.value],referenceConfirmed:referenceConfirmed.value});if(!safeIllustrationPath(d?.path)||!d.path.startsWith('/media/story/generated/')||typeof d.bytes!=='number'||typeof d.model!=='string')throw Error('返回的素材信息无效');result.value={path:d.path,bytes:d.bytes,model:d.model,taskKey,rowSnapshot,prompt:usedPrompt,references:usedReferences};alt.value='';notice.value=d.metadataSaved===true?'已保存至素材库并登记生成来源，等待人工审核。':'图片已保存，来源登记失败；可在素材管理中补录，避免重复付费生成。'}catch(e){error.value=e instanceof Error?e.message:'生成失败；请核查费用后重试'}finally{busy.value=false}
}
const visionConfigured=ref<boolean|null>(null),visionConfirm=ref(false),visionBusy=ref(false),visionError=ref(''),vision=ref<{model:string;items:{id:string;status:string;evidence:string}[];suggestion:string}|null>(null);
watch(()=>result.value?.path,()=>{vision.value=null;visionConfirm.value=false;visionError.value=''});
async function checkVision(){if(visionBusy.value)return;visionBusy.value=true;visionError.value='';try{const d=await request('image-vision/status');visionConfigured.value=d?.configured===true}catch(e){visionConfigured.value=null;visionError.value=e instanceof Error?e.message:'视觉模型检查失败'}finally{visionBusy.value=false}}
async function assess(){if(props.disabled||busy.value||visionBusy.value||!visionConfigured.value||!visionConfirm.value||!result.value)return;const image=result.value;visionBusy.value=true;visionConfirm.value=false;visionError.value='';try{const d=await request('image-vision',{path:image.path,prompt:image.prompt,references:image.references,confirmed:true});if(result.value?.path===image.path&&Array.isArray(d?.items))vision.value=d}catch(e){if(result.value?.path===image.path)visionError.value=e instanceof Error?e.message:'评估失败'}finally{visionBusy.value=false}}
const statusLabel=(status:string)=>({pass:'符合',concern:'需复核',uncertain:'证据不足','not-applicable':'不适用'}[status]??'未知');
const canApply=computed(()=>!!result.value&&result.value.taskKey===selected.value&&result.value.rowSnapshot===snapshot.value&&reviewPassed.value&&row.value?.source==='original'&&!!alt.value.trim()&&alt.value.length<=200);
async function apply(){
 if(props.disabled||busy.value||!canApply.value||!result.value||!task.value)return;
 const image=result.value,t=task.value;busy.value=true;error.value='';
 try{const d=await request('media-check',{paths:[image.path]});if(!Array.isArray(d?.items)||!d.items.some((x:SeriesMediaCheck)=>x.path===image.path&&x.ok===true))throw Error('素材文件不可用');if(props.disabled||!reviewPassed.value||image.rowSnapshot!==snapshot.value||selected.value!==image.taskKey)throw Error('候选已变化，请在阅读编辑器中关联素材');
 props.applyImages({rows:props.rows,checks:props.checks,picks:[{id:t.id,image:{paragraph:t.slot,src:image.path,alt:alt.value.trim(),caption:''}}]});notice.value='已保存候选配图，请逐篇审核出版。';result.value=null;
 }catch(e){error.value=e instanceof Error?e.message:'关联失败'}finally{busy.value=false}
}
</script>
<template>
<details class="generator"><summary>AI 生成配图</summary><p class="sub">生成单张图片会产生服务商费用。可选择人物、场景及画风参考图；选中的本地图片将发送至配置的图片服务。生成文件先进入素材库。</p>
<div class="row"><button type="button" class="quiet" :disabled="disabled||busy||statusBusy" @click="check">{{statusBusy?'检查中…':'检查图片模型配置'}}</button><span class="sub" v-if="configured!==null">{{configured?'已配置 · '+model:'请在服务端配置图片模型'}}</span></div>
<label>配图任务<select v-model="selected" :disabled="disabled||busy"><option v-for="t in tasks" :key="key(t)" :value="key(t)">第 {{t.ordinal+1}} 章 · {{t.title}} · {{t.slot===0?'封面':'第 '+t.slot+' 段'}}</option></select></label>
<template v-if="task"><label>生成提示词<textarea v-model="prompt" rows="6" maxlength="4000" :disabled="disabled||busy" @input="confirmed=false"></textarea></label><fieldset v-if="options.length"><legend>参考图（可选，最多3张）</legend><label v-for="r in options" :key="r.path" class="reference-option"><input type="checkbox" v-model="referencePaths" :value="r.path" :disabled="disabled||busy||(!referencePaths.includes(r.path)&&referencePaths.length>=3)"><img :src="r.path" :alt="r.name" loading="lazy"><span>{{r.name}}</span></label><label v-if="referencePaths.length"><input type="checkbox" v-model="referenceConfirmed" :disabled="disabled||busy">确认将所选 {{referencePaths.length}} 张图片发送给图片服务</label></fieldset><label><input type="checkbox" v-model="confirmed" :disabled="disabled||busy||!configured">确认调用图片模型生成一张图片，接受服务商计费</label><button type="button" :disabled="disabled||busy||!configured||!confirmed||!prompt.trim()||(referencePaths.length>0&&!referenceConfirmed)" @click="generate">{{busy?'处理中…':'生成一张图片'}}</button></template>
<p v-if="error" role="alert" class="error">{{error}}</p><p v-if="notice" role="status" class="sub">{{notice}}</p>
<div v-if="result" class="generated-preview"><img :src="result.path" alt="待审核的生成配图"><p class="sub">{{result.path}} · {{Math.round(result.bytes/1024)}} KiB</p><details><summary>AI 视觉评估（可选）</summary><p class="sub">将生成图片、实际使用的参考图和生成提示词发送至独立视觉模型，可能产生额外费用。结果仅供人工审核参考。</p><button type="button" class="quiet" :disabled="disabled||busy||visionBusy" @click="checkVision">检查视觉模型</button><p v-if="visionConfigured===false" class="sub">请配置视觉模型。</p><label v-if="visionConfigured"><input type="checkbox" v-model="visionConfirm" :disabled="disabled||busy||visionBusy">确认发送图片与提示词并接受评估费用</label><button type="button" :disabled="disabled||busy||visionBusy||!visionConfigured||!visionConfirm" @click="assess">{{visionBusy?'评估中…':'开始 AI 评估'}}</button><p v-if="visionError" role="alert">{{visionError}}</p><div v-if="vision"><p class="sub">{{vision.model}} · 模型建议</p><p v-for="i in vision.items" :key="i.id"><strong>{{reviewItems.find(x=>x.id===i.id)?.label}} · {{statusLabel(i.status)}}</strong> {{i.evidence}}</p><p class="sub">{{vision.suggestion}}</p></div></details><fieldset><legend>人工视觉审核（{{reviewed.length}} / {{reviewItems.length}}）</legend><label v-for="item in reviewItems" :key="item.id"><input type="checkbox" v-model="reviewed" :value="item.id" :disabled="disabled||busy">{{item.label}}符合档案或无需对应元素</label><label>审核备注（本次会话）<textarea v-model="reviewNote" rows="2" maxlength="500" :disabled="disabled||busy"></textarea></label><p class="sub">请结合参考图和正文确认；未通过项可修改提示词后重新生成，原素材保留。</p></fieldset><label>替代文本（必填）<input v-model="alt" maxlength="200" :disabled="disabled||busy"></label><button type="button" :disabled="disabled||busy||!canApply" @click="apply">审核通过并保存候选配图</button><p v-if="!canApply" class="sub">请完成视觉审核、填写替代文本并确认任务未改变；正式出版章节通过阅读编辑器关联。</p></div>
</details>
</template>
<style scoped>.generator{margin:10px 0;border-top:1px solid #9994;padding-top:8px}.generator label{display:block;margin:8px 0}.generator textarea,.generator select,.generator input:not([type=checkbox]){width:100%;box-sizing:border-box}.generated-preview img{display:block;width:min(100%,360px);height:auto;border-radius:8px}.generated-preview p{overflow-wrap:anywhere}.reference-option{display:flex!important;align-items:center;gap:8px}.reference-option img{width:64px;height:64px;object-fit:contain}</style>
