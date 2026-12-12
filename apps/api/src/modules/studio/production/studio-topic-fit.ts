import type {PrismaClient} from '@prisma/client';
import {matchTopic,topicCues,type ContextWord,type TopicHint} from './studio-topic-fit-rules';
import type {TaskSlot,TargetPoolItem} from '../reading/studio-reading-sequence';
const normalize=(s:string)=>s.normalize('NFKC').trim().replace(/\s+/gu,' ');
export async function readTopicHints(db:PrismaClient,tasks:readonly TaskSlot[],topics:readonly string[],pools:Readonly<Record<string,readonly TargetPoolItem[]>>){
 const ids=new Map<string,ContextWord>();
 // Interleave level pools for bounded contextual evidence; all eligible words retain headword/meaning evidence.
 const levels=Object.keys(pools),max=Math.max(0,...levels.map(l=>pools[l].length));
 for(let i=0;i<max;i++)for(const l of levels){const w=pools[l][i];if(w&&!ids.has(w.id))ids.set(w.id,{id:w.id,text:w.text,meaning:w.meaning,part:w.part})}
 const sample=[...ids.keys()].slice(0,2000);
 for(let i=0;i<sample.length;i+=250){
  const rows=await db.word.findMany({where:{id:{in:sample.slice(i,i+250)}},select:{id:true,text:true,meaning:true,part:true,example:true,personalSenses:{where:{archivedAt:null},orderBy:{id:'asc'},take:20,select:{meaning:true,part:true,example:true,fingerprint:true,collocations:{where:{archivedAt:null},orderBy:{id:'asc'},take:6,select:{phrase:true,meaning:true,senseFingerprint:true}},examples:{where:{archivedAt:null},orderBy:{id:'asc'},take:4,select:{text:true,senseFingerprint:true}}}}}});
  for(const row of rows){
   const w=ids.get(row.id);if(!w||normalize(w.text)!==normalize(row.text)||normalize(w.meaning)!==normalize(row.meaning)||normalize(w.part)!==normalize(row.part))continue;
   w.example=row.example.slice(0,1000);w.contexts=[];
   for(const sense of row.personalSenses){
    if(normalize(sense.meaning)!==normalize(w.meaning)||normalize(sense.part)!==normalize(w.part))continue;
    if(sense.example)w.contexts.push({source:'example',text:sense.example.slice(0,1000)});
    for(const c of sense.collocations)if(c.senseFingerprint===sense.fingerprint)w.contexts.push({source:'collocation',text:(c.phrase+' '+c.meaning).slice(0,1000)});
    for(const e of sense.examples)if(e.senseFingerprint===sense.fingerprint)w.contexts.push({source:'example',text:e.text.slice(0,1000)});
   }
  }
 }
 const hints=new Map<number,Map<string,TopicHint>>();
 for(const task of tasks){const cues=topicCues(topics[task.ordinal%topics.length]??''),map=new Map<string,TopicHint>();for(const w of pools[task.level]??[]){const hint=matchTopic(ids.get(w.id)??w,cues);if(hint)map.set(w.id,hint)}hints.set(task.ordinal,map)}
 return hints;
}
