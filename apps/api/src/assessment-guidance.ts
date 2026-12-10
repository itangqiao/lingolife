export const readingLevels=['A1','A2','B1','B2','C1','C2'] as const;
export type Level=typeof readingLevels[number];
export type Strategy='full'|'skim'|'scan';
export type AvailableText={level:string;body:string;locateQuestions:number};
export type AssessmentEvidence={id:string;body:string;level:string;strategy:string;finishedAt:Date;correct:number;total:number;gistCorrect:number;gistTotal:number;scanCorrect:number|null;scanTotal:number|null};
export function assessmentGuidance(level:Level,strategy:Strategy,history:readonly AssessmentEvidence[],available:readonly AvailableText[]){
 const counts=readingLevels.map(l=>({level:l,count:new Set(available.filter(p=>p.level===l&&(strategy!=='scan'||p.locateQuestions>0)).map(p=>p.body.trim())).size}));
 const countAt=(l:Level)=>counts.find(c=>c.level===l)!.count;
 const seen=new Set<string>();const sample:{correct:number;total:number}[]=[];
 for(const s of [...history].sort((a,b)=>b.finishedAt.getTime()-a.finishedAt.getTime()||a.id.localeCompare(b.id))){
  if(s.level!==level||s.strategy!==strategy||seen.has(s.body.trim()))continue;
  const correct=strategy==='skim'?s.gistCorrect:strategy==='scan'?s.scanCorrect:s.correct,total=strategy==='skim'?s.gistTotal:strategy==='scan'?s.scanTotal:s.total;
  if(correct===null||total===null||!Number.isSafeInteger(correct)||!Number.isSafeInteger(total)||total<1||correct<0||correct>total)continue;
  seen.add(s.body.trim());sample.push({correct,total});if(sample.length===5)break;
 }
 const correct=sample.reduce((n,s)=>n+s.correct,0),total=sample.reduce((n,s)=>n+s.total,0),required=strategy==='full'?10:5;
 const enough=sample.length>=3&&total>=required;
 const index=readingLevels.indexOf(level),rate=total?Math.round(1000*correct/total)/10:null;
 const desired=enough&&correct/total>=0.8&&index<readingLevels.length-1?readingLevels[index+1]:enough&&correct/total<0.5&&index>0?readingLevels[index-1]:level;
 const reason=!enough?'insufficient':desired!==level?(correct/total>=0.8?'advance':'reduce'):'maintain';
 // Never silently skip a level; availability is distinct from performance advice.
 const suggested=countAt(desired)>0?desired:null;
 return {level,strategy,desired,suggested,reason,samples:sample.length,correct,total,rate,required,counts};
}
