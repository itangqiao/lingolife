export const planLookupLimit=200;
export type LookupSession={id:string;lookups:string[];startedAt:Date;finishedAt:Date|null};
export type WordLink={wordId:string;text:string;at:Date};
export type WordEvent={wordId:string;at:Date};
export function lookupScope(sessions:readonly LookupSession[]){
 const forms=[...new Set(sessions.flatMap(s=>s.lookups))].sort();
 return {total:forms.length,forms:forms.slice(0,planLookupLimit)};
}
export function linkPlanLookups(sessions:readonly LookupSession[],words:readonly {id:string;normalized:string;text:string}[],encounters:readonly {id:string;wordId:string;kind:string;createdAt:Date}[],key:(sessionId:string,wordId:string)=>string,since:Date,now:Date){
 const byForm=new Map(words.map(w=>[w.normalized,w])),byId=new Map(encounters.map(e=>[e.id,e])),links=new Map<string,WordLink>();
 for(const s of sessions){
  if(!s.finishedAt||s.startedAt<since||s.finishedAt<=since||s.finishedAt>now||s.finishedAt<s.startedAt)continue;
  for(const form of new Set(s.lookups)){
   const word=byForm.get(form);if(!word)continue;
   const e=byId.get(key(s.id,word.id));
   if(!e||e.wordId!==word.id||e.kind!=='reading_lookup'||e.createdAt<s.startedAt||e.createdAt>s.finishedAt||e.createdAt<since||e.createdAt>now)continue;
   const previous=links.get(word.id);
   if(!previous||e.createdAt<previous.at)links.set(word.id,{wordId:word.id,text:word.text,at:e.createdAt});
  }
 }
 return [...links.values()].sort((a,b)=>a.at.getTime()-b.at.getTime()||a.wordId.localeCompare(b.wordId));
}
export function nextWordEvents(after:readonly WordEvent[],events:readonly WordEvent[],now:Date){
 const previous=new Map(after.map(w=>[w.wordId,w.at])),first=new Map<string,WordEvent>();
 for(const e of events){
  const boundary=previous.get(e.wordId);
  if(!boundary||!Number.isFinite(e.at.getTime())||e.at<=boundary||e.at>now)continue;
  const old=first.get(e.wordId);if(!old||e.at<old.at)first.set(e.wordId,e);
 }
 return [...first.values()].sort((a,b)=>a.wordId.localeCompare(b.wordId));
}
export function summarizePlanVocabulary(scope:{total:number;checked:number;sessions:number},links:readonly WordLink[],promotions:readonly WordEvent[],recalls:readonly WordEvent[],outputs:readonly WordEvent[],now:Date){
 const promoted=nextWordEvents(links,promotions,now),recalled=nextWordEvents(promoted,recalls,now),expressed=nextWordEvents(recalled,outputs,now);
 const byPromotion=new Map(promoted.map(e=>[e.wordId,e.at])),byRecall=new Map(recalled.map(e=>[e.wordId,e.at])),byOutput=new Map(expressed.map(e=>[e.wordId,e.at]));
 const cohort=links.filter(w=>byPromotion.has(w.wordId)).map(w=>({id:w.wordId,text:w.text,promotionAt:byPromotion.get(w.wordId)!.toISOString()}));
 return {...scope,cohort,linked:links.length,promoted:promoted.length,recalled:recalled.length,expressed:expressed.length,items:links.filter(w=>byPromotion.has(w.wordId)).map(w=>({id:w.wordId,text:w.text,lookupAt:w.at.toISOString(),promotionAt:byPromotion.get(w.wordId)!.toISOString(),recallAt:byRecall.get(w.wordId)?.toISOString()??null,outputAt:byOutput.get(w.wordId)?.toISOString()??null})).sort((a,b)=>Number(!!b.outputAt)-Number(!!a.outputAt)||Number(!!b.recallAt)-Number(!!a.recallAt)||b.promotionAt.localeCompare(a.promotionAt)||a.id.localeCompare(b.id)).slice(0,20)};
}
