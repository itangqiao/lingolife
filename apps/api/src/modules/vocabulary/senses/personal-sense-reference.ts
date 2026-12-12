import { normalizeWord } from '../../../shared/normalize';

type Profile = {headword:string;pos:string;cefr:string;sourceId:string};
type ReferenceSense = {id:string;meaning:string;cefr:string|null;source:string|null;evidence:string|null;reviewedAt:Date|null};

// Preserve source-specific POS/level pairs; never infer the POS of a particular sense.
export function senseReference(word:{normalized:string;part:string;meaning:string;example:string},profiles:Profile[],senses:ReferenceSense[]){
  const exact=profiles.filter(p=>normalizeWord(p.headword)===word.normalized&&p.pos.trim());
  const rows=new Map<string,Profile>();
  for(const p of exact)rows.set(JSON.stringify([p.sourceId,p.pos,p.cefr]),p);
  return {
    summary:{part:word.part,meaning:word.meaning,example:word.example},
    profiles:[...rows.values()].sort((a,b)=>a.pos.localeCompare(b.pos)||a.cefr.localeCompare(b.cefr)||a.sourceId.localeCompare(b.sourceId)),
    senses:senses.filter(s=>s.meaning.trim()).map(s=>({...s,reviewed:!!(s.cefr&&s.source&&s.evidence&&s.reviewedAt)}))
  };
}
