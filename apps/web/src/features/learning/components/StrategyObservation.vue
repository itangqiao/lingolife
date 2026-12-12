<script setup lang="ts">
import {computed,ref,watch,onMounted,onBeforeUnmount,nextTick,useId} from 'vue';
import {moveTabFocus} from '../../../utils/tab-navigation';
import {latestStrategyDay,strategyWindowComplete} from '../model/strategy-calendar';
import {STRATEGY_OBSERVATION_KEY,decodeObservation,compareObservation,type ObservationMarker,type ObservationDay} from '../model/learning-strategy-observation';
import {assessStrategy,evidenceKinds,indexStrategyEvidence,repeatedStrategyEvidence,strategyRetestAdvice,summarizeExecution,type EvidenceKind,type FrozenSnapshot} from '../model/strategy-benefit';
type ExecutionStatus='done'|'partial'|'skipped';
const executionLabels:Record<ExecutionStatus,string>={done:'已执行',partial:'部分执行',skipped:'未执行'};
type Entry=ObservationMarker&{executionDays?:{date:string;status:ExecutionStatus}[];id:string;createdAt:string;frozenAt?:string|null;snapshot?:FrozenSnapshot|null};
type Archive={today:string;items:Entry[];total:number;matched:number;limit:number;nextCursor:string|null;overlapCounts:Record<string,number>};
type Filter='all'|'pending'|'frozen';
const filter=ref<Filter>('all'),keyword=ref(''),applied=ref<{status:Filter;q:string}>({status:'all',q:''});
const pinned=ref<Entry|null>(null);
const props=defineProps<{rows:readonly ObservationDay[];asOf:string;stale:boolean}>();
const archive=ref<Archive|null>(null),selected=ref(''),legacy=ref<ObservationMarker|null>(null),date=ref(''),label=ref(''),error=ref(''),localError=ref(''),busy=ref(false),saving=ref(false);
const views=['result','execution','retest'] as const;
type View=typeof views[number];
const view=ref<View>('result'),viewId=useId();
const viewLabels:Record<View,string>={result:'观察结果',execution:'执行反馈',retest:'复测建议'};
const formOpen=ref(false),labelInput=ref<HTMLInputElement|null>(null);
function viewKey(event:KeyboardEvent){const next=moveTabFocus(event,views,view.value,viewId);if(next)view.value=next}
async function openForm(){formOpen.value=true;await nextTick();labelInput.value?.focus()}
let epoch=0;
const today=computed(()=>latestStrategyDay(props.asOf,archive.value?.today));
const evidenceDate=ref('');
const formToday=computed(()=>evidenceDate.value>today.value?evidenceDate.value:today.value);
const first=computed(()=>{const serverFirst=new Date(Date.parse(formToday.value+'T00:00:00Z')-358*86400000).toISOString().slice(0,10);const trendFirst=props.rows[7]?.date??serverFirst;return trendFirst>serverFirst?trendFirst:serverFirst});
const options=computed(()=>{const items=archive.value?.items??[];if(!pinned.value)return items;const row=pinned.value;return items.some(r=>r.id===row.id)?items.map(r=>r.id===row.id?row:r):[row,...items]});
const evidenceFilter=ref<'all'|EvidenceKind>('all');
const evidenceIndex=computed(()=>indexStrategyEvidence(options.value,archive.value?.overlapCounts??{}));
const evidenceLabels:Record<EvidenceKind,string>={retest:'值得复测',tradeoff:'指标取舍',caution:'部分下降',stable:'变化较小',insufficient:'证据不足',overlap:'窗口重叠',unchecked:'重叠待核对',pending:'未归档',unsupported:'快照版本未知'};
const visibleOptions=computed(()=>evidenceFilter.value==='all'?options.value:evidenceIndex.value[evidenceFilter.value]);
watch(visibleOptions,rows=>{
 if(selected.value==='local'&&legacy.value&&evidenceFilter.value==='all')return;
 if(!rows.some(r=>r.id===selected.value))selected.value=rows[0]?.id??(evidenceFilter.value==='all'&&legacy.value?'local':'');
});
const serverMarker=computed(()=>options.value.find(r=>r.id===selected.value));
const executionRows=computed(()=>{
 const entry=serverMarker.value;if(!entry)return [];
 const at=Date.parse(entry.date+'T00:00:00Z');
 return Array.from({length:7},(_,i)=>{const date=new Date(at+(i+1)*86400000).toISOString().slice(0,10);const status=entry.executionDays?.find(row=>row.date===date)?.status;return {date,label:status?executionLabels[status]:date>formToday.value?'待观察':'未记录'}});
});
const executionSummary=computed(()=>serverMarker.value?summarizeExecution(serverMarker.value.date,serverMarker.value.executionDays):null);
const canReportExecution=computed(()=>!!serverMarker.value&&!serverMarker.value.frozenAt&&serverMarker.value.date<formToday.value&&executionRows.value.some(row=>row.date===formToday.value)&&!serverMarker.value.executionDays?.some(row=>row.date===formToday.value));
async function reportExecution(status:ExecutionStatus){
 const entry=serverMarker.value;
 if(!entry||!canReportExecution.value||props.stale||busy.value||saving.value)return;
 const day=formToday.value;
 if(!window.confirm('确认记录 '+day+'：'+executionLabels[status]+'？本次反馈将保留。'))return;
 invalidateRepeat();saving.value=true;error.value='';const token=epoch;
 try{
  const r=await fetch('/api/vocabulary/reading/strategy-observations/'+encodeURIComponent(entry.id)+'/execution',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({date:day,status})});
  if(!r.ok)throw Error('反馈未确认，请刷新档案后重试。');
  const saved=await r.json() as {date:string;status:ExecutionStatus};if(token!==epoch)return;
  const updated={...entry,executionDays:[...(entry.executionDays??[]).filter(row=>row.date!==saved.date),saved]};
  if(archive.value)archive.value={...archive.value,items:archive.value.items.map(row=>row.id===entry.id?updated:row)};
  if(pinned.value?.id===entry.id)pinned.value=updated;
 }catch(e){if(token===epoch)error.value=e instanceof Error?e.message:'反馈保存失败'}finally{saving.value=false}
}
const repeated=computed(()=>serverMarker.value?repeatedStrategyEvidence(serverMarker.value,options.value,archive.value?.overlapCounts??{}):null);
type RepeatData={label:string;items:Entry[];total:number;limit:number;overlapCounts:Record<string,number>;today:string;earliest:string;asOf:string};
const repeatData=ref<RepeatData|null>(null),repeatBusy=ref(false),repeatError=ref('');
let repeatEpoch=0;
function invalidateRepeat(){repeatEpoch++;repeatData.value=null;repeatBusy.value=false;repeatError.value=''}
watch(selected,invalidateRepeat);
watch(()=>props.asOf,invalidateRepeat);
const advice=computed(()=>serverMarker.value&&repeatData.value?.label===serverMarker.value.label?strategyRetestAdvice(serverMarker.value,repeatData.value.items,repeatData.value.overlapCounts,repeatData.value.total,repeatData.value.today,repeatData.value.earliest):null);
const adviceLabels={implementation:'重复改善已观察到，实施证据仍需补充',partial:'证据超出单次查询范围，暂缓推荐',pending:'同策略还有未归档观察，先完成已有实验',excluded:'存在不可比较的实验，先核对证据',candidate:'值得安排一次独立复测',observe:'继续观察，暂维持现有策略'};
async function loadRepeat(){
 const entry=serverMarker.value;if(!entry||repeatBusy.value||busy.value||saving.value)return;
 const token=++repeatEpoch;repeatBusy.value=true;repeatData.value=null;repeatError.value='';
 try{const r=await fetch('/api/vocabulary/reading/strategy-observations/'+encodeURIComponent(entry.id)+'/repeat-evidence',{cache:'no-store'});if(!r.ok)throw Error('完整证据读取失败，请重试');const next=await r.json() as RepeatData;if(token===repeatEpoch){repeatData.value=next;if(next.today>evidenceDate.value)evidenceDate.value=next.today}}
 catch(e){if(token===repeatEpoch)repeatError.value=e instanceof Error?e.message:'读取失败'}finally{if(token===repeatEpoch)repeatBusy.value=false}
}
function prepareRetest(){
 if(!advice.value?.ready||!repeatData.value||props.stale||busy.value||saving.value||repeatBusy.value)return;
 date.value=repeatData.value.today;label.value=repeatData.value.label;void openForm();
}
const repeatedLabels={insufficient:'可比较实验不足',mixed:'存在改善与下降',decline:'观察到下降',repeated:'重复观察到同项改善',single:'改善尚未重复出现',stable:'变化较小'};
const excludedLabels={pending:'未归档',unsupported:'快照版本未知',unchecked:'重叠待核对',overlap:'窗口重叠',insufficient:'指标证据不足'};
function searchSameLabel(){
 const entry=serverMarker.value;if(!entry||busy.value||saving.value)return;
 pinned.value=entry;filter.value='all';keyword.value=entry.label;evidenceFilter.value='all';void load(entry.id);
}
const marker=computed(()=>serverMarker.value??(selected.value==='local'?legacy.value:null));
const frozen=computed(()=>serverMarker.value?.snapshot?.version===1&&serverMarker.value.frozenAt?serverMarker.value.snapshot:null);
const overlaps=computed(()=>serverMarker.value?archive.value?.overlapCounts?.[serverMarker.value.id]??null:null);
const benefit=computed(()=>frozen.value?assessStrategy(frozen.value,overlaps.value??0):null);
const benefitLabels={overlap:'存在重叠实验，单独复测',tradeoff:'指标出现取舍',caution:'观察到部分指标下降',insufficient:'可比证据不足',retest:'值得再次验证',stable:'指标变化较小'};
const directionLabels={up:'上升',down:'下降',stable:'变化较小',unknown:'样本不足或基线为零'};
const canFreeze=computed(()=>!!serverMarker.value&&!serverMarker.value.frozenAt&&strategyWindowComplete(serverMarker.value.date,formToday.value));
const result=computed(()=>marker.value?compareObservation(props.rows,marker.value):null);
const legacySaved=computed(()=>!!legacy.value&&!!options.value.some(r=>r.date===legacy.value?.date&&r.label===legacy.value?.label));
function readLegacy(){try{const raw=localStorage.getItem(STRATEGY_OBSERVATION_KEY);legacy.value=decodeObservation(raw);localError.value=raw&&!legacy.value?'本机旧记录无法解析。':'';if(!selected.value&&legacy.value)selected.value='local'}catch{localError.value='本机旧观察记录不可读取。'}}
function onStorage(e:StorageEvent){if(e.key===null||e.key===STRATEGY_OBSERVATION_KEY)readLegacy()}
async function load(prefer?:string,more=false){
 if(busy.value)return;
 const old=archive.value,cursor=more?old?.nextCursor:null;if(more&&!cursor)return;
 const target=more?applied.value:{status:filter.value,q:keyword.value.trim()};
 invalidateRepeat();const token=++epoch;busy.value=true;error.value='';
 try{const q=new URLSearchParams(target);if(cursor)q.set('cursor',cursor);
 const r=await fetch('/api/vocabulary/reading/strategy-observations?'+q,{cache:'no-store'});if(!r.ok)throw Error('服务器策略档案读取失败，请刷新重试');const next=await r.json() as Archive;if(token!==epoch)return;
 if(more&&old){const merged=new Map(old.items.map(row=>[row.id,row]));for(const row of next.items)merged.set(row.id,row);archive.value={...next,items:[...merged.values()],overlapCounts:{...old.overlapCounts,...next.overlapCounts}};if(pinned.value&&next.items.some(row=>row.id===pinned.value?.id))pinned.value=null;}
 else{archive.value=next;applied.value=target;if(!prefer||next.items.some(r=>r.id===prefer))pinned.value=null;}
 const id=prefer??selected.value;selected.value=visibleOptions.value.some(row=>row.id===id)?id:id==='local'&&legacy.value&&evidenceFilter.value==='all'?'local':visibleOptions.value[0]?.id??(evidenceFilter.value==='all'&&legacy.value?'local':'');
 }catch(e){if(token===epoch)error.value=e instanceof Error?e.message:'读取失败'}finally{if(token===epoch)busy.value=false}
}
function toggle(e:Event){if((e.currentTarget as HTMLDetailsElement).open&&!archive.value)void load()}
async function save(input:ObservationMarker={date:date.value,label:label.value.trim()}){
 if(props.stale||busy.value||saving.value)return;
 const next=decodeObservation(JSON.stringify({version:1,...input}));
 if(!next||next.date<first.value||next.date>formToday.value){error.value='请输入有效的调整日期及80字以内的策略说明。';return}
 invalidateRepeat();saving.value=true;error.value='';const token=epoch;
 try{const r=await fetch('/api/vocabulary/reading/strategy-observations',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify(next)});
 if(!r.ok)throw Error('服务器策略记录保存失败，可安全重试。');const item=await r.json() as Entry;if(token!==epoch)return;label.value='';formOpen.value=false;view.value='result';filter.value='all';keyword.value='';evidenceFilter.value='all';pinned.value=item;selected.value=item.id;if(archive.value)archive.value={...archive.value,overlapCounts:{}};await load(item.id)
 }catch(e){if(token===epoch)error.value=e instanceof Error?e.message:'保存失败'}finally{saving.value=false}
}
async function freeze(){
 const entry=serverMarker.value;if(!entry||!canFreeze.value||busy.value||saving.value||props.stale)return;
 if(!window.confirm('将当前服务器观察结果永久归档？归档后的计时与统计将保留当时的数据，不再自动更新。'))return;
 invalidateRepeat();saving.value=true;error.value='';const token=epoch;
 try{const r=await fetch('/api/vocabulary/reading/strategy-observations/'+encodeURIComponent(entry.id)+'/freeze',{method:'POST'});
 if(!r.ok)throw Error('归档失败，请刷新后重试。');const saved=await r.json() as Entry;
 if(token!==epoch)return;pinned.value=saved;filter.value='all';keyword.value='';evidenceFilter.value='all';if(archive.value)archive.value={...archive.value,overlapCounts:{}};await load(saved.id);
 }catch(e){if(token===epoch)error.value=e instanceof Error?e.message:'归档失败'}finally{saving.value=false}
}
onMounted(()=>{date.value=today.value;readLegacy();window.addEventListener('storage',onStorage)});
onBeforeUnmount(()=>{epoch++;invalidateRepeat();window.removeEventListener('storage',onStorage)});
const fmt=(n:number|null)=>n===null?'—':n+'%';
</script>
<template>
 <details class="observation" @toggle="toggle"><summary>策略实验档案</summary>
  <p class="sub">保存每次策略调整，比较调整日前后各7个完整北京时间学习日。调整当天单独排除。</p>
  <div class="row observation-heading"><button type="button" class="quiet" :disabled="busy||saving" @click="formOpen?formOpen=false:openForm()">{{formOpen?'收起新增表单':'新增观察'}}</button></div>
  <form v-if="formOpen" class="observe-form" @submit.prevent="save()"><label>调整日期 <input type="date" v-model="date" :min="first" :max="formToday" required></label><label>策略说明 <input ref="labelInput" v-model="label" maxlength="80" required placeholder="例如：每天先复习10词"></label><button class="quiet" type="submit" :disabled="stale||busy||saving">保存观察</button><button class="quiet" type="button" :disabled="saving" @click="formOpen=false">取消</button></form>
  <form class="row" @submit.prevent="load()"><label>档案 <select v-model="filter" :disabled="busy||saving"><option value="all">全部</option><option value="pending">未归档</option><option value="frozen">已归档</option></select></label><input v-model="keyword" :disabled="busy||saving" maxlength="80" placeholder="搜索日期或策略说明" aria-label="搜索策略档案"><button class="quiet" type="submit" :disabled="busy||saving">筛选 / 刷新</button></form>
  <div v-if="archive" class="row"><span class="sub">已加载 {{archive.items.length}} / {{archive.matched}} 份 · 全部 {{archive.total}} 份 · {{applied.status==='all'?'全部':applied.status==='frozen'?'已归档':'未归档'}}<template v-if="applied.q"> · {{applied.q}}</template></span><button v-if="archive.nextCursor" class="quiet" type="button" :disabled="busy||saving" @click="load(undefined,true)">加载更多</button></div>
  <p v-if="archive&&!archive.items.length" class="sub">当前已应用筛选暂无服务器档案。</p>
  <div v-if="busy&&!archive" class="observation-skeleton" role="status" aria-label="读取策略档案"></div>
  <p v-if="error" class="sub" role="alert">{{error}}</p><p v-if="localError" class="sub">{{localError}}</p>
  <div v-if="legacy" class="row"><span class="sub">本机旧记录：{{legacy.date}} · {{legacy.label}}</span><button class="quiet" type="button" :disabled="stale||busy||saving||legacySaved||legacy.date<first||legacy.date>today" @click="save(legacy)">{{legacySaved?'已收录':'迁入服务器'}}</button></div>
  <div v-if="archive" class="evidence-index">
   <label>证据分类 <select v-model="evidenceFilter" :disabled="busy||saving"><option value="all">全部已加载（{{options.length}}）</option><option v-for="kind in evidenceKinds" :key="kind" :value="kind">{{evidenceLabels[kind]}}（{{evidenceIndex[kind].length}}）</option></select></label>
   <p class="sub">分类仅针对当前加载的档案（含刚保存的记录），与服务器日期及关键词筛选叠加。<template v-if="archive.nextCursor">加载更多以扩大检索范围。</template></p>
  </div>
  <label v-if="visibleOptions.length||(legacy&&evidenceFilter==='all')">查看观察 <select v-model="selected" :disabled="busy||saving"><option v-for="item in visibleOptions" :key="item.id" :value="item.id">{{item.date}} · {{item.label}} · {{item.frozenAt?'已归档':'未归档'}}</option><option v-if="legacy&&evidenceFilter==='all'" value="local">本机旧记录</option></select></label>
  <p v-else-if="archive&&evidenceFilter!=='all'" class="sub">当前已加载档案中暂无该类证据。</p>
  <template v-if="marker">
   <div class="observation-tabs" role="tablist" aria-label="策略实验详情" @keydown="viewKey">
    <button v-for="tab in views" :id="viewId+'-tab-'+tab" :key="tab" type="button" role="tab" :aria-selected="view===tab" :aria-controls="viewId+'-panel-'+tab" :tabindex="view===tab?0:-1" @click="view=tab">{{viewLabels[tab]}}</button>
   </div>
   <section v-show="view==='result'" :id="viewId+'-panel-result'" role="tabpanel" tabindex="0" :aria-labelledby="viewId+'-tab-result'" class="observation-panel">
  <div v-if="canFreeze" class="row"><button type="button" class="quiet" :disabled="busy||saving||stale" @click="freeze">永久归档观察结果</button><span class="sub">建议先同步本机计时，再归档。</span></div>
  <template v-if="frozen&&serverMarker">
   <p class="sub">已归档：{{serverMarker.date}} · {{serverMarker.label}} · {{new Date(serverMarker.frozenAt!).toLocaleString()}}</p>
   <p class="sub">调整前 {{frozen.baseline.start}} 至 {{frozen.baseline.end}} · 调整后 {{frozen.followup.start}} 至 {{frozen.followup.end}}</p>
   <table><thead><tr><th>指标</th><th>调整前</th><th>调整后</th></tr></thead><tbody>
    <tr><td>活跃日</td><td>{{frozen.baseline.activeDays}}</td><td>{{frozen.followup.activeDays}}</td></tr>
    <tr><td>认识确认词次</td><td>{{frozen.baseline.promoted}}</td><td>{{frozen.followup.promoted}}</td></tr>
    <tr><td>复习词次</td><td>{{frozen.baseline.reviewed}}</td><td>{{frozen.followup.reviewed}}</td></tr>
    <tr><td>首次自评成功率</td><td>{{fmt(frozen.baseline.recallRate)}}</td><td>{{fmt(frozen.followup.recallRate)}}</td></tr>
    <template v-for="kind in (['breadth','review'] as const)" :key="kind">
     <tr><td>{{kind==='breadth'?'速览':'复习'}}有效分钟</td><td>{{frozen.baseline.timing[kind].activeMinutes??'—'}}</td><td>{{frozen.followup.timing[kind].activeMinutes??'—'}}</td></tr>
     <tr><td>计时覆盖</td><td>{{frozen.baseline.timing[kind].timed}}/{{frozen.baseline.timing[kind].events}} · {{fmt(frozen.baseline.timing[kind].coverage)}}</td><td>{{frozen.followup.timing[kind].timed}}/{{frozen.followup.timing[kind].events}} · {{fmt(frozen.followup.timing[kind].coverage)}}</td></tr>
     <tr><td>{{kind==='breadth'?'认识确认':'自评成功'}}/小时</td><td>{{frozen.baseline.timing[kind].successesPerHour??'—'}}</td><td>{{frozen.followup.timing[kind].successesPerHour??'—'}}</td></tr>
    </template>
   </tbody></table>
   <p v-if="frozen.baseline.activeDays<3||frozen.followup.activeDays<3||frozen.baseline.reviewed<20||frozen.followup.reviewed<20" class="sub">两侧各至少3个活跃日、20次首次复习后才具备初步参考价值。</p>
   <p class="sub">每小时结果仅基于已计时事件，至少5条且累计60秒；覆盖偏低时谨慎比较。后续补录及修改不会覆盖归档。</p>
   <details v-if="benefit" class="benefit"><summary>策略收益观察 · {{overlaps===null?'重叠证据待核对':benefitLabels[benefit.status]}}</summary>
    <p v-for="m in benefit.metrics" :key="m.label" class="sub">{{m.label}}：{{m.delta===null?'—':(m.delta>0?'+':'')+m.delta+m.unit}} · {{directionLabels[m.direction]}}</p>
    <p v-if="overlaps!==null&&overlaps>0" class="sub">完整服务器档案中有 {{overlaps}} 份其他调整与本观察窗口重叠（间隔不超过14日），建议分开验证。</p>
    <p v-else-if="overlaps===null" class="sub">当前档案尚无完整重叠检查，请按日期或说明筛选后重新核对。</p>
    <p v-else class="sub">服务器档案中暂无其他重叠调整记录。</p>
    <p class="sub">初始阈值：两侧各3个活跃日及20次速览处理，认识确认变化至少20%且5词次；各20次首次复习，回忆成功率变化至少5个百分点；两侧各10条计时、2分钟、70%覆盖且覆盖差不超过20个百分点，单位小时变化至少15%。零基线不计算相对变化。结果仅表示同期变化，保留人工选择与原配额。</p>
   </details>
  </template>
  <template v-else-if="marker&&result">
   <p class="sub">已保存：{{marker.date}} · {{marker.label}}</p>
   <p v-if="result.state==='unavailable'" class="sub">前置7日已超出可用趋势范围，请选择较近期的调整日期。</p>
   <template v-else>
    <p class="sub">调整前 {{result.beforeStart}} 至 {{result.beforeEnd}} · 调整后 {{result.afterStart}} 至 {{result.afterEnd}}</p>
    <p v-if="result.state==='waiting'" class="sub">趋势快照已覆盖 {{result.observedDays}} / 7 个后续完整日。{{canFreeze?'观察窗口已结束，可直接从服务器永久归档。':'刷新长期趋势以核对最新学习记录。'}}</p>
    <template v-else>
     <table><thead><tr><th>指标</th><th>调整前</th><th>调整后</th></tr></thead><tbody>
      <tr><td>活跃日</td><td>{{result.baseline.activeDays}}</td><td>{{result.followup.activeDays}}</td></tr>
      <tr><td>认识确认词次</td><td>{{result.baseline.promoted}}</td><td>{{result.followup.promoted}}</td></tr>
      <tr><td>复习词次</td><td>{{result.baseline.reviewed}}</td><td>{{result.followup.reviewed}}</td></tr>
      <tr><td>首次自评成功率</td><td>{{fmt(result.baseline.recallRate)}}</td><td>{{fmt(result.followup.recallRate)}}</td></tr>
     </tbody></table>
     <p v-if="!result.activityComparable||!result.recallComparable" class="sub">样本提示：两侧各至少3个活跃日、20次首次复习后才具备初步参考价值。</p>
    </template>
   </template>
  </template>
   </section>
   <section v-show="view==='execution'" :id="viewId+'-panel-execution'" role="tabpanel" tabindex="0" :aria-labelledby="viewId+'-tab-execution'" class="observation-panel">
  <div v-if="serverMarker" class="repeat-evidence">
   <p class="sub">自评反馈与实际学习成果分开；缺少反馈的日期显示未记录。仅当日可提交一次。</p>
   <p v-if="executionSummary" class="sub">七日反馈 {{executionSummary.recorded}}/7（{{executionSummary.coverage}}%） · 完整执行 {{executionSummary.done}} 日 · 部分 {{executionSummary.partial}} 日 · 未执行 {{executionSummary.skipped}} 日 · 其余 {{executionSummary.missing}} 日暂无反馈。<template v-if="executionSummary.fullRate!==null"> 已反馈日期中完整执行占 {{executionSummary.fullRate}}%。</template></p>
   <div v-if="canReportExecution" class="row"><button v-for="status in (['done','partial','skipped'] as const)" :key="status" type="button" class="quiet" :disabled="stale||busy||saving" @click="reportExecution(status)">{{executionLabels[status]}}</button></div>
   <table><thead><tr><th>日期</th><th>执行反馈</th></tr></thead><tbody><tr v-for="row in executionRows" :key="row.date"><td>{{row.date}}</td><td>{{row.label}}</td></tr></tbody></table>
  </div>
    <p v-if="!serverMarker" class="sub">迁入服务器后可查看或记录执行反馈。</p>
   </section>
   <section v-show="view==='retest'" :id="viewId+'-panel-retest'" role="tabpanel" tabindex="0" :aria-labelledby="viewId+'-tab-retest'" class="observation-panel">
  <div v-if="repeated&&serverMarker" class="repeat-evidence"><h4>同策略复测 · {{repeatedLabels[repeated.status]}}</h4>
   <div class="row"><span class="sub">同说明 {{repeated.matched}} 份 · 可比较 {{repeated.comparable}} 份</span><button class="quiet" type="button" :disabled="busy||saving" @click="searchSameLabel">检索同说明</button></div>
   <p v-for="(count,kind) in repeated.excluded" :key="kind" v-show="count>0" class="sub">{{excludedLabels[kind]}}：{{count}} 份</p>
   <table v-if="repeated.metrics.length"><thead><tr><th>指标</th><th>上升</th><th>下降</th><th>变化较小</th></tr></thead><tbody><tr v-for="m in repeated.metrics" :key="m.label"><td>{{m.label}}</td><td>{{m.up}}</td><td>{{m.down}}</td><td>{{m.stable}}</td></tr></tbody></table>
   <p class="sub">按完全相同的策略说明归组，仅分析已加载的服务器档案。至少两次可比较、无重叠且四项指标均可用的实验，同一指标至少两次上升且各项均未触发下降规则时提示重复改善。不同说明暂独立分析；结果仅为描述性观察，不能确认策略因果收益。<template v-if="archive?.nextCursor">仍有更多匹配档案可加载。</template></p>
  </div>
  <div v-if="serverMarker" class="repeat-evidence"><h4>完整证据与复测建议</h4>
   <button type="button" class="quiet" :disabled="repeatBusy||busy||saving" @click="loadRepeat">{{repeatBusy?'核对中':'核对服务器证据'}}</button>
   <p v-if="repeatError" class="sub" role="alert">{{repeatError}}</p>
   <template v-if="advice&&repeatData">
    <p><strong>{{adviceLabels[advice.reason]}}</strong></p>
    <p class="sub">服务器同说明 {{repeatData.items.length}} / {{repeatData.total}} 份 · 可比较 {{advice.report.comparable}} 份 · 核对时间 {{new Date(repeatData.asOf).toLocaleString()}}</p>
    <p class="sub">实施证据充分 {{advice.implementationCount}} 份 · 其中可比较 {{advice.implementationReport.comparable}} 份。至少5个完整执行自评日才进入实施证据组；旧记录与低反馈记录仍保留在全部收益观察中。</p>
    <table v-if="advice.implementationReport.metrics.length"><thead><tr><th>指标</th><th>全部实验上升/下降</th><th>实施充分组上升/下降</th></tr></thead><tbody><tr v-for="(m,i) in advice.implementationReport.metrics" :key="m.label"><td>{{m.label}}</td><td>{{advice.report.metrics[i]?.up??0}} / {{advice.report.metrics[i]?.down??0}}</td><td>{{m.up}} / {{m.down}}</td></tr></tbody></table>
    <p class="sub">复测建议还需实施充分组内至少两次同项改善；全部可比较实验中的下降仍保留警示。自评覆盖与同期收益为描述性证据，不能确认因果关系。</p>
    <p v-if="advice.reason==='candidate'" class="sub">最早建议调整日：{{advice.earliest}}（北京时间；与最近一次全局调整相隔至少15日）。</p>
    <button v-if="advice.ready" type="button" class="quiet" :disabled="stale||busy||saving" @click="prepareRetest">填入新增观察表单</button>
    <p class="sub">建议仅依据本次服务器快照；其他设备可能新增记录，请在实际实施前重新核对。填入表单后由你确认保存，原学习任务和配额保持不变。</p>
   </template>
  </div>
    <p v-if="!serverMarker" class="sub">迁入服务器后可核对同策略证据。</p>
   </section>
  </template>
  <details class="observation-help"><summary>统计与归档说明</summary><p class="sub">服务器追加保存日期及说明，重复提交同一日期与说明复用已有记录；本机旧记录保留。未归档结果按当前365日趋势动态计算；观察期结束后可永久归档固定窗口，包括超出年度趋势范围的旧服务器档案。统计反映同期学习变化，可能受词汇难度、投入时间、库存和其他学习影响；不自动改变配额。</p></details>
 </details>
</template><style scoped>.observation{border-top:1px solid #8883;padding:8px 0}.observation summary{cursor:pointer;margin-bottom:8px}.observe-form{display:flex;flex-wrap:wrap;gap:8px;align-items:end}.observe-form label{display:grid;gap:3px}.observe-form input{max-width:100%}.observation table{width:100%;font-size:.85rem;text-align:left}.observation td,.observation th{padding:5px;border-bottom:1px solid #8883}.observation-skeleton{height:64px;border-radius:6px;background:#8882}.observation select{max-width:100%}.evidence-index{margin:8px 0}.evidence-index p{margin:4px 0}.repeat-evidence{margin:8px 0;padding:8px 0;border-top:1px solid #8883}.repeat-evidence p{margin:4px 0}.observation-heading{margin:8px 0}.observation-tabs{display:flex;gap:4px;flex-wrap:wrap;border-bottom:1px solid #8883;margin-top:12px}.observation-tabs button{background:transparent;color:inherit;border:0;border-bottom:2px solid transparent;border-radius:0;padding:8px 12px;font:inherit;cursor:pointer}.observation-tabs button[aria-selected=true]{border-bottom-color:currentColor;font-weight:600}.observation-panel{padding-top:8px;min-width:0;overflow-x:auto}.observation-panel h4{font-size:.9rem;margin:8px 0}.observation-help{margin-top:10px;font-size:.85rem}.observation-panel .repeat-evidence:first-child{border-top:0;padding-top:0}</style>
