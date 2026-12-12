import type { SenseProgress } from '../../../vocabulary/model/sense-progress';
export type Dictionary={normalized:string;text:string;forms:string[];profiles:{headword:string;pos:string;cefr:string;sourceId:string;rowNumber:number}[];senses:{id:string;meaning:string;cefr:string|null;evidence:string|null;source:string|null;reviewedAt:string|null;status:'reviewed'|'source-provided'|'ungraded';learning:SenseProgress;_count:{targets:number}}[];words:{id:string;text:string;meaning:string;part:string;mastery:string;banks:{bank:{id:string;name:string}}[]}[]};
export function dictionaryRowSummary(row:Dictionary){
 const unique=(values:string[])=>[...new Set(values.filter(Boolean))];
 return {parts:unique([...row.profiles.map(p=>p.pos),...row.words.map(w=>w.part)]),levels:unique(row.profiles.map(p=>p.cefr)),banks:unique(row.words.flatMap(w=>w.banks.map(b=>b.bank.name))),reviewed:row.senses.filter(s=>s.status==='reviewed').length,pending:row.senses.filter(s=>s.status!=='reviewed').length};
}
export function resolveDictionarySelection(rows:readonly Dictionary[],selected:string|null,preferred:string|null){
 if(preferred&&rows.some(row=>row.normalized===preferred))return preferred;
 if(selected&&rows.some(row=>row.normalized===selected))return selected;
 return rows[0]?.normalized??null;
}
