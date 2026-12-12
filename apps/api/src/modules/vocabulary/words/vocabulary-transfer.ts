export const transferKinds=['reading_lookup','reading_understood','story_lookup','story_understood','story_recall_known','story_recall_missed','chat_seen','chat_used','life_used','story_used','promotion','recall_success','recall_miss'] as const;
export type TransferKind=typeof transferKinds[number];
export type TransferObservation={wordId:string;kind:string;count:number;last:Date|null};
export type TransferWord={id:string;text:string;meaning:string;mastery:string};
export function vocabularyTransfer(words:readonly TransferWord[],observations:readonly TransferObservation[],now:Date){
 const cutoff=now.getTime()-90*86400000,byWord=new Map<string,Map<string,{count:number;last:number}>>();
 for(const o of observations){
  const last=o.last?.getTime()??NaN;
  if(!transferKinds.includes(o.kind as TransferKind)||!Number.isSafeInteger(o.count)||o.count<=0||!Number.isFinite(last)||last<cutoff||last>now.getTime())continue;
  const kinds=byWord.get(o.wordId)??new Map<string,{count:number;last:number}>();
  const prior=kinds.get(o.kind);kinds.set(o.kind,{count:(prior?.count??0)+o.count,last:Math.max(last,prior?.last??0)});byWord.set(o.wordId,kinds);
 }
 const rows=[...new Map(words.map(w=>[w.id,w])).values()].flatMap(w=>{
  const kinds=byWord.get(w.id);if(!kinds)return [];
  const count=(...keys:TransferKind[])=>keys.reduce((n,k)=>n+(kinds.get(k)?.count??0),0);
  const latest=(...keys:TransferKind[])=>Math.max(0,...keys.map(k=>kinds.get(k)?.last??0));
  const promotion=latest('promotion'),understood=latest('reading_understood','story_understood','story_recall_known','recall_success'),output=latest('chat_used','life_used','story_used');
  const scenes=[count('reading_lookup','reading_understood')>0?'reading':null,count('story_lookup','story_understood','story_recall_known','story_recall_missed','story_used')>0?'story':null,count('chat_used')>0?'chat':null,count('life_used')>0?'life':null].filter((s):s is string=>s!==null);
  const stage=promotion===0?'noPromotion':understood<=promotion?'needsContext':output<=understood?'needsOutput':'ordered';
  const recallMiss=latest('recall_miss','story_recall_missed'),recallSuccess=latest('recall_success','story_recall_known');
  const counts=Object.fromEntries(transferKinds.map(k=>[k,count(k)])) as Record<TransferKind,number>;
  const date=(n:number)=>n?new Date(n).toISOString():null;
  return [{...w,counts,scenes,stage,recallRisk:recallMiss>0&&recallMiss>=recallSuccess,promotionAt:date(promotion),understoodAt:date(understood),outputAt:date(output),lastAt:date(latest(...transferKinds))!}];
 });
 return rows.sort((a,b)=>Number(b.recallRisk)-Number(a.recallRisk)||Number(b.stage==='needsContext')-Number(a.stage==='needsContext')||Number(b.stage==='needsOutput')-Number(a.stage==='needsOutput')||b.lastAt.localeCompare(a.lastAt)||a.id.localeCompare(b.id));
}
