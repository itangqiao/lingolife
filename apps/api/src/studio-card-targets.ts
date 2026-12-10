import type {TaskSlot,TargetPoolItem,TargetAllocation,ScheduledTarget} from './studio-reading-sequence';
import {curationSenseKey} from './sense-curation';
const field=(s:string)=>s.normalize('NFKC').trim().replace(/\s+/gu,' ').toLowerCase();
export function allocateCardTargets(tasks:readonly TaskSlot[],pools:Readonly<Record<string,readonly TargetPoolItem[]>>,count:number):TargetAllocation[]{
 if(!Number.isInteger(count)||count<4||count>10)throw Error('每批目标词上限须为4–10');
 const used=new Set<string>();
 return tasks.map(task=>{
  const selected:ScheduledTarget[]=[];
  const instruction=(rows:ScheduledTarget[])=>'\n指定建卡目标义项（词库资料仅供创作参考，保留词头、词性及具体释义，逐项提供自然英文例句，输出四列 TSV，不添加额外义项）：'+JSON.stringify(rows.map(w=>({word:w.text,part:w.part,meaning:w.meaning})));
  const pool=(pools[task.level]??[]).filter(w=>w.level!==null&&w.text.trim()&&w.text.length<=100&&w.part.trim()&&w.part.length<=50&&w.meaning.trim()&&w.meaning.length<=180&&![w.text,w.part,w.meaning].some(s=>/[\t\r\n]/u.test(s))).sort((a,b)=>Number(b.role==='new')-Number(a.role==='new')||b.score-a.score||a.id.localeCompare(b.id));
  for(const w of pool){
   const key=curationSenseKey(field(w.text),w.part,w.meaning);
   if(used.has(key))continue;
   const target:ScheduledTarget={id:w.id,text:w.text,part:w.part,meaning:w.meaning,role:w.role,previousOrdinal:null};
   if(task.prompt.length+instruction([...selected,target]).length>3000)continue;
   selected.push(target);used.add(key);
   if(selected.length>=count)break;
  }
  if(!selected.length)throw Error(task.level+' 缺少未安排且具有等级依据的完整目标义项，请缩小计划或更换词库');
  return {ordinal:task.ordinal,targets:selected,prompt:task.prompt+instruction(selected)};
 });
}
