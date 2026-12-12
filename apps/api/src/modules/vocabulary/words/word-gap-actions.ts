export type GapSense={id:string;fingerprint:string;meaning:string;example:string;reviewDueAt:Date|null;collocations:readonly {senseFingerprint:string;phrase:string;meaning:string;reviewDueAt:Date|null}[]};
export type GapInput={meaning:string;mastery:string;reviewDueAt:Date|null;recallFlagged:boolean;recallDays:number;transferStage:string|null;senses:readonly GapSense[]};
export type GapAction={kind:'meaning'|'recall'|'senseReview'|'example'|'collocation'|'context'|'output'|'senses';senseId?:string;count?:number;reason?:'due'|'fresh'|'risk'|'unobserved'};
export function wordGapActions(input:GapInput,now:Date):GapAction[]{
 const out:GapAction[]=[];
 const due=(date:Date|null)=>date!==null&&Number.isFinite(date.getTime())&&date<=now;
 const eligible=(date:Date|null)=>date===null||due(date);
 const sorted=[...input.senses].sort((a,b)=>a.id.localeCompare(b.id));
 if(!input.meaning.trim())out.push({kind:'meaning'});
 else if(input.recallFlagged||due(input.reviewDueAt))out.push({kind:'recall',reason:input.recallFlagged?'risk':'due'});
 const senseRows=sorted.filter(s=>s.meaning.trim()&&s.example.trim()&&eligible(s.reviewDueAt)).sort((a,b)=>Number(due(b.reviewDueAt))-Number(due(a.reviewDueAt))||(a.reviewDueAt?.getTime()??Infinity)-(b.reviewDueAt?.getTime()??Infinity)||a.id.localeCompare(b.id));
 const s=senseRows[0];if(s)out.push({kind:'senseReview',senseId:s.id,count:senseRows.length,reason:due(s.reviewDueAt)?'due':'fresh'});
 const chunks=sorted.map(s=>({s,rows:s.collocations.filter(c=>c.senseFingerprint===s.fingerprint&&c.phrase.trim()&&c.meaning.trim()&&eligible(c.reviewDueAt))})).filter(x=>x.rows.length).sort((a,b)=>Number(b.rows.some(c=>due(c.reviewDueAt)))-Number(a.rows.some(c=>due(c.reviewDueAt)))||a.s.id.localeCompare(b.s.id));
 if(chunks.length)out.push({kind:'collocation',senseId:chunks[0].s.id,count:chunks[0].rows.length,reason:chunks[0].rows.some(c=>due(c.reviewDueAt))?'due':'fresh'});
 const missing=sorted.filter(s=>s.meaning.trim()&&!s.example.trim());
 if(missing.length)out.push({kind:'example',senseId:missing[0].id,count:missing.length});
 if(!sorted.length)out.push({kind:'senses'});
 if(input.meaning.trim()&&!out.some(x=>x.kind==='recall')&&!input.recallDays)out.push({kind:'recall',reason:'unobserved'});
 if(input.meaning.trim()&&input.transferStage==='needsContext')out.push({kind:'context'});
 if(input.meaning.trim()&&input.transferStage==='needsOutput')out.push({kind:'output'});
 return out;
}
