// Scheduling is editorial: a planned repeat is not evidence of learning or exposure.
export type TargetPoolItem={id:string;text:string;meaning:string;part:string;role:'new'|'review';level:string|null;score:number};
export type ScheduledTarget={id:string;text:string;meaning:string;part:string;role:'new'|'review'|'repeat';previousOrdinal:number|null};
export type TaskSlot={ordinal:number;level:string;prompt:string};
export type TargetAllocation={ordinal:number;targets:ScheduledTarget[];prompt:string};
export function allocateReadingTargets(tasks:readonly TaskSlot[],pools:Readonly<Record<string,readonly TargetPoolItem[]>>,count:number):TargetAllocation[]{
 if(!Number.isInteger(count)||count<4||count>10)throw Error('每篇目标词数量须为4–10');
 const byLevel=new Map<string,{index:number;seen:Map<string,{target:ScheduledTarget;ordinal:number;index:number;uses:number}>}>();
 const result:TargetAllocation[]=[];
 for(const task of tasks){
  const state=byLevel.get(task.level)||{index:0,seen:new Map<string,{target:ScheduledTarget;ordinal:number;index:number;uses:number}>()};
  byLevel.set(task.level,state);
  const pool=(pools[task.level]||[]).filter(w=>w.level!==null&&w.text.trim()&&w.text.length<=100&&w.meaning.trim()&&w.meaning.length<=180&&w.part.length<=50);
  const key=(w:{text:string})=>w.text.normalize('NFKC').trim().toLowerCase().replace(/\s+/gu,' ');
  const selected:ScheduledTarget[]=[];
  const used=new Set<string>();
  const add=(target:ScheduledTarget)=>{const k=key(target);if(selected.length>=count||used.has(k))return;used.add(k);selected.push(target)};
  const repeat=[...state.seen.values()].sort((a,b)=>Number(state.index-b.index>=2)-Number(state.index-a.index>=2)||a.uses-b.uses||a.index-b.index||a.target.text.localeCompare(b.target.text));
  for(const old of repeat){if(selected.length>=Math.max(1,Math.floor(count*.3)))break;add({...old.target,role:'repeat',previousOrdinal:old.ordinal})}
  const unused=pool.filter(w=>!state.seen.has(key(w)));
  // Reserve fresh vocabulary; recognized but not active terms are also useful.
  for(const w of unused.filter(w=>w.role==='new')){if(selected.length>=Math.ceil(count*.7))break;add({...w,previousOrdinal:null})}
  for(const w of unused.filter(w=>w.role==='review'))add({...w,previousOrdinal:null});
  for(const w of unused)add({...w,previousOrdinal:null});
  // If a small pool is exhausted, repeat older terms rather than inventing new ones.
  for(const old of repeat)add({...old.target,role:'repeat',previousOrdinal:old.ordinal});
  const instruction=(items:ScheduledTarget[])=>'\n指定阅读目标词（仅为人工选词参考，使用自然语境，保留确切词形并列入 vocabulary；跨篇复现为计划安排）：'+JSON.stringify(items.map(t=>({word:t.text,meaning:t.meaning,part:t.part,role:t.role})));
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
