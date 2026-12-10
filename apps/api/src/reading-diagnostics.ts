export type DiagnosticAttempt={id:string;passageId:string;title:string;level:string;finishedAt:Date;lookups:string[];questions:{focus:string;ok:boolean}[]};
export type DiagnosticWord={normalized:string;mastery:string;meaning:string};
const known=(mastery:string)=>['PASSIVE','LEARNING','ACTIVE'].includes(mastery);
export function readingDiagnostics(attempts:readonly DiagnosticAttempt[],words:readonly DiagnosticWord[],aliases:ReadonlyMap<string,string>){
 const rows=[...new Map(attempts.map(a=>[a.id,a])).values()].sort((a,b)=>b.finishedAt.getTime()-a.finishedAt.getTime()||a.id.localeCompare(b.id));
 const latest=new Map<string,DiagnosticAttempt>(),lookup=new Map<string,{token:string;sessions:number;passages:Set<string>;last:DiagnosticAttempt}>();
 for(const row of rows){
  if(!latest.has(row.passageId))latest.set(row.passageId,row);
  for(const token of new Set(row.lookups)){
   const old=lookup.get(token);
   if(old){old.sessions++;old.passages.add(row.passageId)}
   else lookup.set(token,{token,sessions:1,passages:new Set([row.passageId]),last:row});
  }
 }
 const personal=new Map(words.map(w=>[w.normalized,w]));
 const vocabulary=[...lookup.values()].map(({token,sessions,passages,last})=>{
  const word=personal.get(token),lemma=aliases.get(token),mapped=lemma?personal.get(lemma):undefined;
  const state=word?(known(word.mastery)?'known':word.mastery==='NEW'?(word.meaning.trim()?'new':'missing'):'unassessed'):mapped&&known(mapped.mastery)?'mapped':'uncollected';
  return {token,sessions,passages:passages.size,state,meaning:word?.meaning??'',lemma:state==='mapped'?lemma:null,passageId:last.passageId,title:last.title,level:last.level};
 }).sort((a,b)=>b.passages-a.passages||b.sessions-a.sessions||a.token.localeCompare(b.token));
 const skills=new Map<string,{focus:string;total:number;missed:number;passages:Set<string>;last:DiagnosticAttempt|null}>();
 for(const row of latest.values())for(const q of row.questions){
  const s=skills.get(q.focus)??{focus:q.focus,total:0,missed:0,passages:new Set<string>(),last:null};
  s.total++;
  if(!q.ok){s.missed++;s.passages.add(row.passageId);s.last??=row}
  skills.set(q.focus,s);
 }
 return {attempts:rows.length,passages:latest.size,lookupTerms:vocabulary.length,vocabulary:vocabulary.slice(0,100),skills:[...skills.values()].map(s=>({focus:s.focus,total:s.total,missed:s.missed,passages:s.passages.size,passageId:s.last?.passageId??null,title:s.last?.title??null,level:s.last?.level??null})).sort((a,b)=>b.missed-a.missed||b.passages-a.passages||a.focus.localeCompare(b.focus))};
}
