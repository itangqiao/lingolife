// Scheduling is editorial: a planned repeat is not evidence of learning or exposure.
import type {AllocationPolicy} from '../../production/model/studio-batch-adaptive';
import type {TopicHint} from '../../production/model/studio-topic-fit-rules';
export type TargetPoolItem={id:string;text:string;meaning:string;part:string;role:'new'|'review';level:string|null;score:number};
export type ScheduledTarget={id:string;text:string;meaning:string;part:string;role:'new'|'review'|'repeat';previousOrdinal:number|null;previousTaskId?:string;previousTaskTitle?:string;topicHint?:TopicHint|null};
export type TaskSlot={ordinal:number;level:string;prompt:string};
export type TargetAllocation={ordinal:number;targets:ScheduledTarget[];prompt:string};
export type HistoricalTarget={id:string;text:string;meaning:string;part:string};
export type HistoricalTask={id:string;title:string;level:string;completedAt:string;targets:unknown;coverage:unknown};
type SeenTarget={target:ScheduledTarget;ordinal:number|null;index:number;uses:number;taskId?:string;taskTitle?:string};
const key=(w:{text:string})=>w.text.normalize('NFKC').trim().toLowerCase().replace(/\s+/gu,' ');
const senseKey=(w:HistoricalTarget)=>JSON.stringify([w.id,key(w),w.meaning.normalize('NFKC').trim(),w.part.normalize('NFKC').trim()]);
const record=(v:unknown):v is Record<string,unknown>=>!!v&&typeof v==='object'&&!Array.isArray(v);
function historicalTarget(v:unknown):v is HistoricalTarget{return record(v)&&typeof v.id==='string'&&typeof v.text==='string'&&typeof v.meaning==='string'&&typeof v.part==='string'}
export function historyForLevel(history:readonly HistoricalTask[],level:string,pool:readonly TargetPoolItem[]){
 const eligible=new Map(pool.filter(w=>w.level!==null).map(w=>[senseKey(w),w]));
 const seen=new Map<string,SeenTarget>();
 const ordered=history.filter(t=>t.level===level).sort((a,b)=>a.completedAt.localeCompare(b.completedAt)||a.id.localeCompare(b.id));
 for(const [i,task] of ordered.entries()){
  if(!Array.isArray(task.targets)||!record(task.coverage)||task.coverage.valid!==true||!Array.isArray(task.coverage.rows))continue;
  const covered=new Set(task.coverage.rows.filter(r=>record(r)&&r.listed===true&&typeof r.count==='number'&&r.count>0&&typeof r.id==='string'&&typeof r.text==='string').map(r=>JSON.stringify([r.id,key({text:r.text as string})])));
  const inTask=new Set<string>();
  for(const target of task.targets){
   if(!historicalTarget(target)||!covered.has(JSON.stringify([target.id,key(target)])))continue;
   const w=eligible.get(senseKey(target));if(!w||inTask.has(key(w)))continue;
   inTask.add(key(w));const prior=seen.get(key(w));
   seen.set(key(w),{target:{id:w.id,text:w.text,meaning:w.meaning,part:w.part,role:'repeat',previousOrdinal:null},ordinal:null,index:i-ordered.length,uses:(prior?.uses??0)+1,taskId:task.id,taskTitle:task.title});
  }
 }
 return seen;
}
export function allocateReadingTargets(tasks:readonly TaskSlot[],pools:Readonly<Record<string,readonly TargetPoolItem[]>>,count:number,history:readonly HistoricalTask[]=[],policies:Readonly<Record<string,AllocationPolicy>>={},topicHints?:ReadonlyMap<number,ReadonlyMap<string,TopicHint>>,gapTiers:ReadonlyMap<string,number>=new Map()):TargetAllocation[]{
 if(!Number.isInteger(count)||count<4||count>10)throw Error('每篇目标词数量须为4–10');
 const byLevel=new Map<string,{index:number;seen:Map<string,SeenTarget>}>();
 const result:TargetAllocation[]=[];
 for(const task of tasks){
  const policy=policies[task.level],limit=policy?.count??count;
  if(!Number.isInteger(limit)||limit<4||limit>count||policy&&(!Number.isFinite(policy.reviewRatio)||policy.reviewRatio<0||policy.reviewRatio>1))throw Error('无效的分级目标词策略');
  const quota=Math.max(1,Math.floor(limit*(policy?.reviewRatio??.3)));
  const hints=topicHints?.get(task.ordinal);
  const pool=(pools[task.level]||[]).filter(w=>w.level!==null&&w.text.trim()&&w.text.length<=100&&w.meaning.trim()&&w.meaning.length<=180&&w.part.length<=50);
  if(hints)pool.sort((a,b)=>(gapTiers.get(a.id)??0)-(gapTiers.get(b.id)??0)||(hints.get(b.id)?.score??0)-(hints.get(a.id)?.score??0));
  const state=byLevel.get(task.level)||{index:0,seen:historyForLevel(history,task.level,pool)};
  byLevel.set(task.level,state);
  const selected:ScheduledTarget[]=[];
  const used=new Set<string>();
  const add=(target:ScheduledTarget)=>{const k=key(target);if(selected.length>=limit||used.has(k))return;used.add(k);selected.push(hints?{...target,topicHint:hints.get(target.id)??null}:target)};
  const repeat=[...state.seen.values()].sort((a,b)=>Number(state.index-b.index>=2)-Number(state.index-a.index>=2)||a.uses-b.uses||(hints?.get(b.target.id)?.score??0)-(hints?.get(a.target.id)?.score??0)||a.index-b.index||a.target.text.localeCompare(b.target.text));
  const repeatTarget=(old:SeenTarget):ScheduledTarget=>({id:old.target.id,text:old.target.text,meaning:old.target.meaning,part:old.target.part,role:'repeat',previousOrdinal:old.ordinal,...(old.taskId?{previousTaskId:old.taskId,previousTaskTitle:old.taskTitle}: {})});
  for(const old of repeat){if(selected.length>=quota)break;add(repeatTarget(old))}
  const unused=pool.filter(w=>!state.seen.has(key(w)));
  // Adaptive quota covers both prior planned repeats and currently eligible review words.
  if(policy)for(const w of unused.filter(w=>w.role==='review')){if(selected.length>=quota)break;add({...w,previousOrdinal:null})}
  // Preserve the original selection behavior for plans without a policy.
  for(const w of unused.filter(w=>w.role==='new')){if(selected.length>=(policy?limit:Math.ceil(limit*.7)))break;add({...w,previousOrdinal:null})}
  for(const w of unused.filter(w=>w.role==='review'))add({...w,previousOrdinal:null});
  for(const w of unused)add({...w,previousOrdinal:null});
  // If a small pool is exhausted, repeat older terms rather than inventing new ones.
  for(const old of repeat)add(repeatTarget(old));
  const instruction=(items:ScheduledTarget[])=>'\n指定阅读目标词（仅为人工选词参考，使用自然语境，保留确切词形并列入 vocabulary；跨篇及跨计划复现为编辑安排）：'+JSON.stringify(items.map(t=>({word:t.text,meaning:t.meaning,part:t.part,role:t.role})));
  while(selected.length&&task.prompt.length+instruction(selected).length>3000)selected.pop();
  if(!selected.length)throw Error(task.level+' 缺少可用于此任务的有等级依据目标词，或共同创作要求过长');
  for(const target of selected){const k=key(target),old=state.seen.get(k);state.seen.set(k,{target,ordinal:task.ordinal,index:state.index,uses:(old?.uses??0)+1})}
  state.index++;
  result.push({ordinal:task.ordinal,targets:selected,prompt:task.prompt+instruction(selected)});
 }
 return result;
}
const normalize=(s:string)=>s.normalize('NFKC').toLowerCase().replace(/[’‘]/g,"'");
export function countTargetOccurrences(paragraphs:readonly string[],term:string){
 const parts=normalize(term).trim().split(/\s+/u);
 if(!parts.length||!parts.every(p=>/^[a-z]+(?:['-][a-z]+)*$/.test(p)))return 0;
 const pattern="(^|[^a-z'\\x2d])"+parts.join('\\s+')+"(?=$|[^a-z'\\x2d])";
 return paragraphs.reduce((sum,p)=>sum+Array.from(normalize(p).matchAll(new RegExp(pattern,'g'))).length,0);
}
export function coverageReport(paragraphs:readonly string[],vocabulary:readonly {text:string}[],targets:readonly ScheduledTarget[]){
 const listed=new Set(vocabulary.map(v=>normalize(v.text).trim().replace(/\s+/gu,' ')));
 const rows=targets.map(t=>({id:t.id,text:t.text,role:t.role,count:countTargetOccurrences(paragraphs,t.text),listed:listed.has(normalize(t.text).trim().replace(/\s+/gu,' '))}));
 return {total:rows.length,present:rows.filter(r=>r.count>0).length,listed:rows.filter(r=>r.listed&&r.count>0).length,rows};
}
export type Coverage=ReturnType<typeof coverageReport>;
