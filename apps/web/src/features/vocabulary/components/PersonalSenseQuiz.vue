<script setup lang="ts">
import { computed, ref } from 'vue';
import { bankLabel } from '../model/vocabulary-tags';
import CollocationRevision from '../../collocations/components/CollocationRevision.vue';
import CollocationProductionHistory from '../../collocations/components/CollocationProductionHistory.vue';
import CollocationComposition from '../../collocations/components/CollocationComposition.vue';
const props=defineProps<{banks:{id:string;name:string}[];current:string|null;limit?:number;senseId?:string;initialMode?:'meaning'|'blank'|'mixed'}>();
type Mode='meaning'|'blank'|'mixed'|'novel'|'collocation'|'collocation-recall'|'collocation-contrast'|'collocation-production';
type Item={novelContext?:boolean;id:string;kind:'meaning'|'blank'|'choice'|'production';targetPhrase?:string;prompt:string;options:string[];part:string;wordText?:string;clue?:string};
type Result={response?:string;explanation?:string|null;referenceLabel?:string|null;referenceLevel?:string|null;novelContext?:boolean;correct:boolean;answer:string;wordText:string;meaning:string;example:string;part:string};
const scope=ref(props.current??''),mode=ref<Mode>(props.initialMode??'mixed'),items=ref<Item[]>([]),results=ref<Result[]>([]),index=ref(0),answer=ref(''),pending=ref(''),feedback=ref<Result|null>(null),started=ref(false),busy=ref(false),error=ref('');
const item=computed(()=>items.value[index.value]);
type ModelFeedback={provider:'api'|'codex';createdAt:string;feedback:{corrected:string;natural:string;issues:{category:string;excerpt:string;replacement:string;reason:string}[];note:string}};
const provider=ref<'api'|'codex'>('codex'),modelFeedback=ref<ModelFeedback|null>(null),modelError=ref('');
const categories:Record<string,string>={grammar:'语法',collocation:'搭配','word-choice':'用词',spelling:'拼写',punctuation:'标点',clarity:'清晰度'};
const correctCount=computed(()=>results.value.filter(r=>r.correct).length);
function reviewExpression(){void run(async()=>{
  if(!item.value||!feedback.value||mode.value!=='collocation-production'||modelFeedback.value)return;
  if(!window.confirm('将已提交的英文句子、目标搭配和中文含义发送至所选模型服务？请确认内容不含敏感信息。可能消耗模型额度。'))return;
  modelError.value='';
  try{modelFeedback.value=await api<ModelFeedback>('/'+encodeURIComponent(item.value.id)+'/feedback',{provider:provider.value,consent:true})}
  catch(e){modelError.value=e instanceof Error?e.message:'模型检查失败'}
})}

const isCollocation=computed(()=>mode.value==='collocation'||mode.value==='collocation-recall'||mode.value==='collocation-contrast'||mode.value==='collocation-production');
async function api<T>(path:string,data:unknown):Promise<T>{
  const r=await fetch('/api/practice/'+(isCollocation.value?'collocation-quiz':'personal-sense-quiz')+path,{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify(data)});
  const body=await r.json().catch(()=>null);
  if(!r.ok)throw Error(Array.isArray(body?.message)?body.message.join('；'):body?.message||'请求失败');
  return body;
}
async function run(action:()=>Promise<void>){
  if(busy.value)return;busy.value=true;error.value='';
  try{await action()}catch(e){error.value=e instanceof Error?e.message:'操作失败'}finally{busy.value=false}
}
function start(){if(!(composition.value?.allowLeave()??true))return;void run(async()=>{
  const response=await api<{items:Item[]}>('',{...(isCollocation.value?{mode:mode.value==='collocation-production'?'production':mode.value==='collocation-contrast'?'contrast':mode.value==='collocation-recall'?'recall':'cloze'}:{mode:mode.value==='novel'?'meaning':mode.value,...(mode.value==='novel'?{novelContext:true}:{})}),limit:props.limit??10,...(props.senseId?{senseId:props.senseId}:{}),...(scope.value?{bankId:scope.value}:{})});
  if(!response.items.length){error.value=mode.value==='collocation-production'?'暂无有效搭配，请先收藏并确认词块含义。':mode.value==='collocation-contrast'?'当前没有匹配课程原题的搭配。请先收藏课程参考词块并核对其含义。':mode.value==='collocation-recall'?'暂无可回忆的有效搭配，请先在义项搭配库保存词块及中文含义。':mode.value==='collocation'?'暂无可出题的有效搭配。请在义项搭配库保存搭配及包含完整词块的例句。':mode.value==='novel'?'当前没有符合条件的新语境。请先完成已维护义项的词义辨析或成功回忆，并添加其他可辨析的语境。':'当前范围没有符合条件的题目，请添加含词条原形的例句；辨析题需要同一词条至少两个不同释义及语境。';return}
  items.value=response.items;results.value=[];index.value=0;answer.value='';pending.value='';feedback.value=null;started.value=true;
})}
function submit(value:string){void run(async()=>{
  if(!item.value||feedback.value||!value.trim())return;
  pending.value ||= value.trim();
  const result=await api<Result>('/'+encodeURIComponent(item.value.id)+'/answer',{answer:pending.value});
  feedback.value=result;results.value.push(result);pending.value='';modelFeedback.value=null;modelError.value='';
})}
function next(){if(!(revisionPanel.value?.allowLeave()??true))return;index.value++;answer.value='';feedback.value=null;pending.value='';error.value='';modelFeedback.value=null;modelError.value=''}
function finish(){
  if(!(revisionPanel.value?.allowLeave()??true))return;
  if(busy.value)return;
  if(item.value&&!window.confirm('结束练习？已提交的答题记录会保留。'))return;
  started.value=false;items.value=[];pending.value='';error.value='';
}
const composition=ref<InstanceType<typeof CollocationComposition>|null>(null),revisionPanel=ref<InstanceType<typeof CollocationRevision>|null>(null);
function ownUnsaved(){return busy.value||!!pending.value||(started.value&&!!item.value&&!feedback.value)}
function hasUnsavedWork(){return ownUnsaved()||!!composition.value?.hasUnsavedWork()||!!revisionPanel.value?.hasUnsavedWork()}
function allowLeave(){return !busy.value&&(!ownUnsaved()||window.confirm('离开未完成的义项练习？已提交的答案将保留。'))&&(composition.value?.allowLeave()??true)&&(revisionPanel.value?.allowLeave()??true)}
function setCompositionFilter(event:Event,key:'scope'|'mode'){
 const field=event.target as HTMLSelectElement;
 if(!(composition.value?.allowLeave()??true)){field.value=key==='scope'?scope.value:mode.value;return}
 if(key==='scope')scope.value=field.value;else mode.value=field.value as Mode;
}
defineExpose({allowLeave,hasUnsavedWork});
</script>

<template>
 <section class="panel personal-quiz" aria-label="义项辨析和语境填空">
  <h2>义项实战</h2>
  <p class="sub">使用主例句与有效辅助语境轮换生成客观题；独立判分，不改变星级和 FSRS。</p>
  <template v-if="!started">
   <div class="quiz-fields">
    <label>词库范围 <select :value="scope" @change="setCompositionFilter($event,'scope')" :disabled="busy||!!props.senseId"><option value="">全部词库及个人词汇</option><option v-for="bank in banks" :key="bank.id" :value="bank.id">{{bankLabel(bank.name)}}</option></select></label>
    <label>练习方式 <select :value="mode" @change="setCompositionFilter($event,'mode')" :disabled="busy"><option value="mixed">混合训练</option><option value="meaning">同词多义辨析</option><option value="blank">语境原形填空</option><option value="novel">新语境迁移测试</option><option value="collocation">搭配专项填空</option><option value="collocation-recall">搭配中译英回忆</option><option value="collocation-contrast">易混淆搭配辨析</option><option value="collocation-production">搭配主动造句</option></select></label>
   </div>
   <p v-if="props.senseId" class="sub">指定义项实战 · 同词其他义项仍可用于辨析选项。</p><p v-if="isCollocation" class="sub">每轮最多 {{props.limit??10}} 条搭配，优先当前题型的错题，再安排新搭配。{{mode==='collocation-production'?'根据中文含义与目标词块，自选生活情境写一个完整英文句子。系统只检查目标原形是否出现且有额外英文词，不评定语法、语义或自然度。':mode==='collocation-contrast'?'使用与收藏词块和含义匹配的课程原题及选项，提交后展示解析。':mode==='collocation-recall'?'仅显示中文含义，提交后展示目标词块和可用例句；按收藏的目标表达匹配，其他合理译法可能不同。':'根据例句填入完整词块。'}} 大小写与连续空格不计；填空、回忆、辨析和造句证据分别保存。</p><p v-else class="sub">每轮最多 {{props.limit??10}} 题；优先最近 500 条答题记录中该题型最后答错的义项，其次安排未见记录。同一义项、题型优先选择近期未答过的语境，再选择最久未练习的语境。每轮每个义项最多一题。个人例句和释义仍需人工核对。</p>
   <p v-if="mode==='novel'" class="sub">仅使用系统此前没有出题或自评记录的语境，且该义项在其他语境已有正确辨析或成功回忆证据。曾在阅读、词库或其他场合看到的例句仍可能出现；此测试只衡量本次新语境答题表现。</p>
   <button type="button" :disabled="busy" @click="start">{{mode==='novel'?'开始新语境测试':'开始实战'}}</button>
   <CollocationComposition ref="composition" v-if="mode==='collocation-production'&&!props.senseId" :key="scope" :bank-id="scope||undefined" />
   <CollocationProductionHistory v-if="mode==='collocation-production'" :key="scope+':'+(props.senseId??'')" :bank-id="scope||undefined" :sense-id="props.senseId" workbench />
  </template>
  <template v-else>
   <div class="row"><span>已保存 {{results.length}} / {{items.length}}</span><button type="button" class="quiet" :disabled="busy" @click="finish">{{item?'退出':'返回'}}</button></div>
   <progress :value="results.length" :max="items.length" aria-label="已保存题数"/>
   <template v-if="item">
    <h3>{{mode==='collocation-production'?'使用目标词块主动造句':mode==='collocation-contrast'?'选择最符合课程语境的搭配':mode==='collocation-recall'?'回忆英文词块':mode==='collocation'?'填入完整搭配':item.kind==='meaning'?'选择语境中的义项':'填入词条原形'}}</h3>
    <p v-if="item.kind==='meaning'"><strong>{{item.wordText}}</strong><template v-if="!item.novelContext"> · {{item.part}}</template></p>
    <p class="prompt">{{item.prompt}}</p>
    <p v-if="item.kind==='choice'" class="sub">目标含义：{{item.clue}}</p>
    <div v-if="item.kind==='meaning'||item.kind==='choice'" class="options"><button v-for="option in item.options" :key="option" type="button" class="quiet" :disabled="busy||!!feedback||!!pending&&pending!==option" @click="submit(option)">{{option}}</button></div>
    <template v-else-if="item.kind==='production'">
     <h3>{{item.targetPhrase}}</h3><p class="sub">用这个完整词块描述自己、工作、学习或其他生活情境。尽量使用原形；提交后再看参考例句。</p>
     <form class="production-form" @submit.prevent="submit(answer)"><textarea v-model="answer" rows="4" maxlength="2000" aria-label="你的英文句子" placeholder="Write your own sentence..." :disabled="busy||!!feedback||!!pending"/><button type="submit" :disabled="busy||!!feedback||!answer.trim()">提交表达</button></form>
    </template>
    <template v-else>
     <p class="sub">{{mode==='collocation-recall'?'请回忆收藏的完整英文词块。':('提示：'+item.part+' · '+item.clue+'。'+(isCollocation?'请填写完整英文搭配，大小写不计。':'请填写原词条，大小写不计。'))}}</p>
     <form class="row" @submit.prevent="submit(answer)"><input v-model="answer"  :aria-label="mode==='collocation-recall'?'英文词块回忆答案':'填空答案'" autocomplete="off" :disabled="busy||!!feedback||!!pending"><button :disabled="busy||!!feedback||!answer.trim()">提交</button></form>
    </template>
    <div v-if="feedback" role="status">
     <p><strong>{{mode==='collocation-production'?(feedback.correct?'检测到目标词块及额外英文词':'未检测到完整目标词块及额外英文词'):feedback.correct?'回答正确':mode==='collocation-recall'?'与收藏表达不同':'再辨析一次'}}</strong> · {{feedback.answer}}</p>
     <template v-if="mode==='collocation-production'"><p class="sub">你的表达</p><p class="production-text">{{feedback.response}}</p><p class="sub">词面命中仅表示目标表达出现，语法、句子完整性、实际含义及变形搭配仍需人工核对。</p><p v-if="feedback.example" class="sub">参考例句</p></template>
     <p v-if="feedback.example">{{feedback.example}}</p><p>{{feedback.part}} {{feedback.meaning}}</p><p v-if="feedback.explanation">{{feedback.explanation}}</p><p v-if="feedback.referenceLabel" class="sub">课程出处：{{feedback.referenceLabel}} · {{feedback.referenceLevel}}</p>
     <section v-if="mode==='collocation-production'" class="model-feedback" aria-label="可选模型反馈">
      <h3>按需表达检查</h3>
      <p class="sub">可选模型建议；仅在确认后发送本句及目标词块、含义。原文与词面命中记录保持不变。模型可能出错，请核对建议。</p>
      <template v-if="!modelFeedback"><label>模型 <select v-model="provider" :disabled="busy"><option value="codex">Codex CLI</option><option value="api">已配置的第三方 API</option></select></label> <button type="button" class="quiet" :disabled="busy" @click="reviewExpression">检查语法与搭配</button></template>
      <p v-if="modelError" role="alert">{{modelError}}</p>
      <template v-if="modelFeedback">
       <p class="sub">模型建议 · {{modelFeedback.provider==='codex'?'Codex CLI':'第三方 API'}}</p>
       <strong>最小修改</strong><p class="production-text">{{modelFeedback.feedback.corrected}}</p>
       <strong>自然表达参考</strong><p class="production-text">{{modelFeedback.feedback.natural}}</p>
       <article v-for="(issue,i) in modelFeedback.feedback.issues" :key="i" class="model-issue"><strong>{{categories[issue.category]??issue.category}}</strong><p class="production-text">{{issue.excerpt}} → {{issue.replacement||'（删除）'}}</p><p>{{issue.reason}}</p></article>
       <p v-if="!modelFeedback.feedback.issues.length" class="sub">模型未列出具体修改项。</p><p>{{modelFeedback.feedback.note}}</p>
       <CollocationRevision ref="revisionPanel" v-if="item&&feedback.response" :key="item.id" :quiz-id="item.id" :original="feedback.response" />
      </template>
     </section>
     <button type="button" :disabled="busy" @click="next">{{index+1===items.length?'查看结果':'下一题'}}</button>
    </div>
   </template>
   <template v-else><h3>{{mode==='novel'?'新语境测试完成':'本轮完成'}}</h3><p v-if="mode==='collocation-production'">词块命中 {{correctCount}} / {{results.length}} 条表达 · 命中率 {{results.length?Math.round(correctCount/results.length*100):0}}%</p><p v-else>答对 {{correctCount}} / {{results.length}} 题 · 正确率 {{results.length?Math.round(correctCount/results.length*100):0}}%</p><p v-if="mode==='novel'" class="sub">专项作答已保存；本轮语境此后只进入普通练习。正确率反映本轮已答题目，不能直接推断总体迁移能力。</p><p v-else-if="mode==='collocation-production'" class="sub">已保存原文及词面命中证据；未命中的搭配优先回练。</p><p v-else class="sub">错题记录已保存，可在下轮练习中再次出现。</p><button type="button" @click="finish">返回练习</button></template>
  </template>
  <p v-if="busy" class="sub" aria-live="polite">正在处理…</p><p v-if="error" role="alert">{{error}}</p>
  <button v-if="pending&&!busy&&!feedback" type="button" class="quiet" @click="submit(pending)">重试原答案</button>
 </section>
</template>
<style scoped>
.personal-quiz{margin-top:18px;min-width:0}.production-form{display:grid;gap:8px}.production-form textarea{box-sizing:border-box;width:100%;resize:vertical;color:inherit;background:var(--surface,#fff);border:1px solid #8886;border-radius:8px;padding:10px}.production-text{white-space:pre-wrap;overflow-wrap:anywhere}.model-feedback{border-top:1px solid #8884;margin:14px 0;padding-top:12px}.model-issue{border-left:2px solid #8885;padding-left:10px;margin:12px 0}.model-feedback select{max-width:100%}.quiz-fields,.options{display:grid;gap:10px;margin:12px 0}.quiz-fields{grid-template-columns:repeat(auto-fit,minmax(160px,1fr))}.quiz-fields label{display:grid;gap:5px}.quiz-fields select{width:100%;padding:8px;color:inherit;background:var(--surface,#fff);border:1px solid #8886;border-radius:8px}.options button{text-align:left;white-space:normal}.prompt{font-size:1.15rem;line-height:1.7}.row{flex-wrap:wrap}progress{width:100%;margin:10px 0}
</style>
