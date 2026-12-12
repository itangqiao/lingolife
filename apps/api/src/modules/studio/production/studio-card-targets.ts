import type {TaskSlot,TargetPoolItem,TargetAllocation,ScheduledTarget} from '../reading/studio-reading-sequence';
import {curationSenseKey} from '../../vocabulary/senses/sense-curation';
const field=(s:string)=>s.normalize('NFKC').trim().replace(/\s+/gu,' ').toLowerCase();
export const cardSenseKey=(w:{text:string;part:string;meaning:string})=>curationSenseKey(field(w.text),w.part,w.meaning);
export function allocateCardTargets(tasks:readonly TaskSlot[],pools:Readonly<Record<string,readonly TargetPoolItem[]>>,count:number,blocked:ReadonlySet<string>=new Set()):TargetAllocation[]{
 if(!Number.isInteger(count)||count<4||count>10)throw Error('每批目标词上限须为4–10');
 const used=new Set(blocked);
 return tasks.map(task=>{
  const selected:ScheduledTarget[]=[];
  const instruction=(rows:ScheduledTarget[])=>'\n指定建卡目标义项（词库资料仅供创作参考，保留词头、词性及具体释义，逐项提供自然英文例句，输出四列 TSV，不添加额外义项）：'+JSON.stringify(rows.map(w=>({word:w.text,part:w.part,meaning:w.meaning})));
  const pool=(pools[task.level]??[]).filter(w=>w.level!==null&&w.text.trim()&&w.text.length<=100&&w.part.trim()&&w.part.length<=50&&w.meaning.trim()&&w.meaning.length<=180&&![w.text,w.part,w.meaning].some(s=>/[\t\r\n]/u.test(s))).sort((a,b)=>Number(b.role==='new')-Number(a.role==='new')||b.score-a.score||a.id.localeCompare(b.id));
  for(const w of pool){
   const key=cardSenseKey(w);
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

export function cardTargetCoverage(raw:string,targets:readonly ScheduledTarget[]){
 const key=cardSenseKey;
 const expected=new Set(targets.map(key)),counts=new Map<string,number>(),issues:string[]=[];
 let invalid=0,extra=0,duplicates=0;
 const lines=raw.replace(/^\uFEFF/u,'').split(/\r\n|\n|\r/u).filter(l=>l.trim());
 for(const [i,line] of lines.entries()){
  const fields=line.split('\t').map(s=>s.trim()),[text='',part='',meaning='',example='']=fields;
  if(fields.length!==4||!text||!part||!meaning||!example||text.length>200||part.length>100||meaning.length>2000||example.length>4000){invalid++;issues.push('第 '+(i+1)+' 条候选格式或字段无效');continue}
  const k=key({text,part,meaning}),prior=counts.get(k)??0;
  counts.set(k,prior+1);if(prior)duplicates++;if(!expected.has(k))extra++;
 }
 const rows=targets.map(t=>({id:t.id,text:t.text,role:t.role,count:counts.get(key(t))??0,listed:counts.has(key(t))}));
 const present=rows.filter(r=>r.listed).length;
 if(present<rows.length)issues.push('遗漏 '+(rows.length-present)+' 项目标义项');
 if(extra)issues.push('存在 '+extra+' 条额外义项');
 if(duplicates)issues.push('存在 '+duplicates+' 条重复义项');
 return {kind:'cards' as const,total:rows.length,present,listed:present,rows,extra,duplicates,invalid,valid:!invalid&&!extra&&!duplicates&&present===rows.length,issues};
}

/** Only structurally valid, exactly matched historical candidates count as generated evidence. */
export function historicalCardKeys(tasks:readonly {targets:unknown;result:string|null}[]){
 const keys=new Set<string>();
 for(const task of tasks){
  if(!task.result||!Array.isArray(task.targets))continue;
  const targets=task.targets.filter((v):v is ScheduledTarget=>!!v&&typeof v==='object'&&['id','text','part','meaning'].every(k=>typeof (v as Record<string,unknown>)[k]==='string'));
  if(!targets.length)continue;
  const report=cardTargetCoverage(task.result,targets);
  // Partial batches may still contain usable exact matches. Ambiguous repeated lines need review.
  for(const [i,row] of report.rows.entries())if(row.count===1)keys.add(cardSenseKey(targets[i]));
 }
 return keys;
}
